#!/usr/bin/env bash
# Stop whatever run-demo.sh (or a stray dev server) left on :3460, plus its tunnel.
lsof -tiTCP:3460 -sTCP:LISTEN | xargs -r kill 2>/dev/null || true
pkill -f "cloudflared tunnel .*localhost:3460" 2>/dev/null || true
pkill -f "cloudflared tunnel --no-autoupdate --protocol http2 run" 2>/dev/null || true
echo "Stopped."
