# CopilotKit app inside Microsoft Teams

A complete [CopilotKit](https://copilotkit.ai) web app, with the app UI **and**
the chat, running inside Microsoft Teams as a **tab app**: as a personal app,
as a tab in a chat or channel (shared channels included), and in a meeting
side panel. The same build still runs in a normal browser.

The example is **Dealer Desk**, a small dealer-stock app: KPIs, filters and a
stock table, with a CopilotKit assistant next to it. The assistant filters the
table, renders charts and vehicle cards in the chat, and reserves a vehicle
only after the user clicks **Reserve** in a confirmation card
(human-in-the-loop).

> **Want this in your own app?** [`AGENTS.md`](./AGENTS.md) is a step-by-step guide for a
> coding agent (Claude Code, Codex, Cursor, ...) to take an existing CopilotKit
> app into Teams, with a check after each step. Clone this repo next to your app
> and give your agent this prompt:
>
> ```
> Read ../copilotkit-teams-tab/AGENTS.md and follow it to make this CopilotKit app
> run inside Microsoft Teams as a tab app. Use that repo as the reference
> implementation. Start with Step 0 and tell me what you found before changing code.
> ```

## What a Teams "tab app" is

Teams loads a web page of yours in an iframe and packages it as an installable
Teams app (a zip with a manifest and two icons). Your CopilotKit app runs
unchanged inside it.

That is different from:

- **A Teams bot** (for example the CopilotKit Channels SDK): the agent posts
  native Adaptive Cards into the conversation instead of showing your web UI.
- **MCP Apps**: UI resources returned by MCP tools for an MCP host to render.

A tab app needs **no bot and no Entra (Azure AD) app registration**.

## Run it

Needs Node 22+, pnpm, [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
(`brew install cloudflared`) and an OpenAI API key.

```bash
cp .env.example .env      # set OPENAI_API_KEY
pnpm install
./run-demo.sh             # build, start on :3460, open a public HTTPS tunnel, build the Teams zip
```

Then in Teams: **Apps → Manage your apps → Upload an app → Upload a custom
app**, pick `appPackage/build/dealer-desk.zip`, and **Add** it (personal app)
or **Add to a chat / team**. If **Apps** isn't in the left rail, look under
**⋯ (View more apps)**.

The badge at the top right confirms where the page is running:
`In Teams · chat tab · <your name>` inside Teams, `Browser (not in Teams)`
outside it.

Try: *"Show available vehicles over 90 days in stock"*, *"Chart the available
stock value by site"*, *"Reserve VH-1017 for Garage Leroy"*.

### About the public URL

Teams only loads tabs from **public HTTPS** origins. With no configuration,
`run-demo.sh` opens a Cloudflare *quick tunnel*, whose `*.trycloudflare.com`
URL changes on every run and dies when the laptop sleeps. When the URL changes,
the zip has to be uploaded again (the app id stays the same, so Teams replaces
the old version). For a stable URL, set `CLOUDFLARE_TUNNEL_TOKEN` and
`PUBLIC_URL` (a named Cloudflare tunnel), or deploy the app anywhere with HTTPS
and build the package with `PUBLIC_URL=https://your-host pnpm package:teams`.

`pnpm dev` (port 3460) is enough for working on the app in a browser.

## How it works

| Piece | File |
| --- | --- |
| Lets Teams frame the page: `Content-Security-Policy: frame-ancestors …` (and no `X-Frame-Options`) | `next.config.ts` |
| Calls `app.initialize()` from `@microsoft/teams-js`, with a timeout so it still works outside Teams; reads the host context; follows the Teams theme | `src/lib/teams.ts` |
| The app: KPIs, filters, table, chat, "where am I" badge, narrow layout for the meeting side panel | `src/app/page.tsx` |
| Configuration page Teams shows when the tab is added to a chat, channel or meeting | `src/app/config/page.tsx` |
| What the agent sees (`useAgentContext`) and does (`useFrontendTool`, `useHumanInTheLoop`) | `src/components/dealer-tools.tsx` |
| CopilotKit runtime and agent | `src/app/api/copilotkit/[[...slug]]/route.ts` |
| Teams manifest (`{{PUBLIC_URL}}` is filled in at package time) | `appPackage/manifest.template.json` |
| Builds `appPackage/build/dealer-desk.zip`, icons included | `scripts/package-teams.mjs` |

The CopilotKit side has nothing Teams-specific: provider, chat, frontend tools
and human-in-the-loop all behave the same inside the iframe.

### Bring your own agent

The agent is a CopilotKit `BuiltInAgent` (OpenAI). Every tool is a frontend
tool registered by the page, so you can replace it with an `HttpAgent` pointed
at any [AG-UI](https://docs.ag-ui.com) endpoint (LangGraph, CrewAI, watsonx
Orchestrate through an AG-UI adapter, …) without touching the UI.

## Tenant requirement

Uploading a custom app needs **"Upload custom apps"** to be allowed for your
user in the Teams admin center (*Teams apps → Setup policies*), and custom apps
allowed org-wide (*Teams apps → Manage apps → Org-wide app settings*). An admin
can also publish the zip to the org's app catalog instead. Policy changes can
take a few hours to apply.

## Checks

```bash
pnpm typecheck && pnpm test && pnpm build
```

## License

MIT
