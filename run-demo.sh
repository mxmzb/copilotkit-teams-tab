#!/usr/bin/env bash
# Dealer Desk as a Teams tab, in one command:
#   1. production build + start on :3460
#   2. public HTTPS via Cloudflare
#        - CLOUDFLARE_TUNNEL_TOKEN set in .env -> named tunnel, stable PUBLIC_URL
#        - otherwise                           -> quick tunnel, new *.trycloudflare.com URL each run
#   3. build appPackage/build/dealer-desk.zip pointed at that URL
#
# A quick-tunnel URL changes every run, so its zip must be re-uploaded to Teams
# each time (same app id: Teams replaces the old version).
set -euo pipefail
cd "$(dirname "$0")"

PORT=3460
LOG_DIR="${TMPDIR:-/tmp}/copilotkit-teams-tab"
mkdir -p "$LOG_DIR"

[ -f .env ] || { echo "Missing .env: cp .env.example .env and add OPENAI_API_KEY"; exit 1; }
set -a; . ./.env; set +a
[ -n "${OPENAI_API_KEY:-}" ] || { echo "OPENAI_API_KEY is empty in .env"; exit 1; }
command -v cloudflared >/dev/null || { echo "Install cloudflared: brew install cloudflared"; exit 1; }
if lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is busy. Run ./stop-demo.sh (or free the port) first."; exit 1
fi

pids=()
cleanup() { for p in "${pids[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM

[ -d node_modules ] || pnpm install
echo "Building…"
pnpm build >"$LOG_DIR/build.log" 2>&1 || { tail -30 "$LOG_DIR/build.log"; exit 1; }
pnpm start >"$LOG_DIR/app.log" 2>&1 &
pids+=($!)

if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
  cloudflared tunnel --no-autoupdate --protocol http2 run --token "$CLOUDFLARE_TUNNEL_TOKEN" >"$LOG_DIR/tunnel.log" 2>&1 &
  pids+=($!)
  URL="${PUBLIC_URL:?PUBLIC_URL must be set with a named tunnel}"
else
  cloudflared tunnel --no-autoupdate --protocol http2 --url "http://localhost:$PORT" >"$LOG_DIR/tunnel.log" 2>&1 &
  pids+=($!)
  URL=""
  for _ in $(seq 1 60); do
    URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG_DIR/tunnel.log" | head -1 || true)
    [ -n "$URL" ] && break; sleep 0.5
  done
  [ -n "$URL" ] || { echo "Quick tunnel did not come up:"; tail -20 "$LOG_DIR/tunnel.log"; exit 1; }
fi

# Wait until the page answers through the tunnel (resolve via 1.1.1.1: a fresh
# hostname is often negatively cached by the local resolver for a minute).
HOST=${URL#https://}
for _ in $(seq 1 60); do
  IP=$(dig +short "$HOST" @1.1.1.1 | head -1)
  if [ -n "$IP" ] && [ "$(curl -s -o /dev/null -w '%{http_code}' --resolve "$HOST:443:$IP" "$URL/")" = 200 ]; then
    break
  fi
  sleep 1
done

PUBLIC_URL="$URL" node scripts/package-teams.mjs

cat <<EOF

  Dealer Desk is live
    local:  http://localhost:$PORT
    public: $URL
    Teams package: $(pwd)/appPackage/build/dealer-desk.zip

  In Teams: Apps > Manage your apps > Upload an app > Upload a custom app,
  pick the zip, then "Add" (personal app) or "Add to a chat / team".
  Logs: $LOG_DIR   ·   Ctrl-C stops everything.

EOF
wait
