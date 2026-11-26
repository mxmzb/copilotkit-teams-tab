# Agent guide: put an existing CopilotKit app into Microsoft Teams

You are a coding agent. Your task is to make the user's **existing CopilotKit
web app** (app UI + chat) run inside Microsoft Teams as a **tab app**, the same
way this repository does. This file is the procedure. The repository is the
working reference implementation: when in doubt, read the file named in each
step.

The end result:

- The user's web app is served over public HTTPS and Teams is allowed to frame it.
- The page initializes the Teams JavaScript SDK, follows the Teams theme and
  still works in a normal browser.
- A Teams app package (zip) installs it as a personal app and lets users add it
  as a tab to chats, channels (including shared channels) and meetings.
- The user has uploaded the package and seen the app working inside Teams.

## Ground rules

- **Do not rebuild the app for Teams.** A tab app is the existing web app in an
  iframe. No bot, no Adaptive Cards, no Entra app registration are needed for
  this goal. Do not add them unless the user asks for SSO (see the end).
- **Do not change CopilotKit wiring.** `CopilotKitProvider`, the chat
  component, `useFrontendTool`, `useHumanInTheLoop`, `useAgentContext` and the
  runtime endpoint work unchanged in the iframe. The runtime must stay on the
  same origin as the page (or be CORS-enabled for it).
- **Check the installed package versions** of `@microsoft/teams-js` and
  CopilotKit before writing code; read their type definitions in
  `node_modules` rather than relying on memory.
- **Never put secrets in the manifest or the zip.** The zip is shared with
  Teams admins and users.
- After each step, run the check that step lists. Report checks you actually
  ran; do not claim a check you did not run.

## Step 0: Find out what you are working with

Before changing anything, establish and tell the user:

1. The framework and how HTTP response headers are set (Next.js
   `next.config.*` headers, Express/Fastify middleware, nginx/Caddy config, a
   CDN, ...).
2. Where the CopilotKit provider and chat are mounted, and the runtime URL.
3. Where the app will be reachable over **public HTTPS** for Teams users. A
   tunnel (Cloudflare `cloudflared`, ngrok, VS Code dev tunnels) is fine for a
   demo; a real deployment is better. `http://` and `localhost` do not work for
   anyone else.
4. Whether the user can upload custom apps to their Teams tenant (Step 6). If
   they don't know, tell them to check now: it is often the slowest part.

## Step 1: Allow Teams to frame the page

Every HTML response must send:

```
Content-Security-Policy: frame-ancestors 'self' https://teams.microsoft.com https://*.teams.microsoft.com https://teams.cloud.microsoft https://*.cloud.microsoft https://*.office.com https://*.office365.com https://*.microsoft365.com https://outlook.office.com https://outlook.office365.com https://*.skype.com https://local.teams.office.com
```

and must **not** send `X-Frame-Options` (browsers apply the stricter of the
two, and the tab goes blank). If the app already has a CSP, add
`frame-ancestors` to it instead of sending a second header.

Reference: `next.config.ts`.

**Check:** `curl -sI https://<public-host>/ | grep -iE "content-security|x-frame"`
shows the `frame-ancestors` list and no `X-Frame-Options`.

## Step 2: Initialize the Teams SDK on load

Install `@microsoft/teams-js` (v2). On page load, call `app.initialize()`. If
the page never calls it, Teams shows "There was a problem reaching this app"
after a few seconds even though the page rendered.

Outside Teams, `initialize()` never settles. So:

- If `window.parent === window`, the page is top-level: skip Teams entirely.
- Otherwise race `app.initialize()` against a timeout (about 4 s) and fall back
  to browser mode.
- Initialize once per page load and share the promise.

Then read `app.getContext()` for the theme, locale, user display name, and the
surface (personal / chat / channel / meeting; `page.frameContext` is
`sidePanel` in a meeting side panel). Subscribe to
`app.registerOnThemeChangeHandler`.

Reference: `src/lib/teams.ts` (`initTeamsOnce`, `useTeamsHost`).

**Check:** the app still loads in a normal browser tab with no delay and no
errors. Add a small visible indicator of the detected host (this repo shows a
badge such as `In Teams · chat tab · <name>`); it is the fastest way to prove
Step 6 worked.

## Step 3: Follow the Teams theme

Teams themes are `default`, `dark` and `contrast`. Map them onto the app's
light/dark styles, and set the `dark` class on `<html>` for CopilotKit's own
dark styles.

**Watch for CSS variable collisions:** CopilotKit's stylesheet defines generic
custom properties such as `--accent`, `--muted` and `--border`. If the app uses
the same names, CopilotKit's values win inside the chat and the app's own cards
rendered there (generative UI) look washed out. Prefix the app's variables
(this repo uses `--dd-*`).

Reference: `src/app/page.tsx` (theme effect), `src/app/globals.css`.

**Check:** switch the browser between light and dark mode. The app and the
cards rendered inside the chat both stay readable.

## Step 4: Make the layout survive narrow widths

A meeting side panel is about 320 px wide, and mobile is narrow too. Below
roughly 760 px, show either the app or the chat with a switch between them,
instead of side by side. In a meeting side panel, show the chat first.

Reference: `src/app/page.tsx` (`pane` state), `src/app/globals.css` (media query
and `.side-panel` rules).

**Check:** resize the browser to 360 px wide; both panes are reachable and
usable.

## Step 5: Add the configuration page and the app package

1. **Configuration page** (needed for adding the tab to chats, channels and
   meetings): a route such as `/config` that initializes the SDK, registers
   `pages.config.registerOnSaveHandler` to call `pages.config.setConfig({
   entityId, suggestedDisplayName, contentUrl, websiteUrl })` and then
   `saveEvent.notifySuccess()`, and calls `pages.config.setValidityState(true)`.
   Reference: `src/app/config/page.tsx`.
2. **Manifest** (schema v1.25): a fresh GUID as `id`; `staticTabs` for the
   personal app (`contentUrl` = the app's public URL); `configurableTabs` with
   `configurationUrl`, scopes `team` and `groupChat`, and contexts
   `channelTab`, `privateChatTab`, `meetingChatTab`, `meetingDetailsTab`,
   `meetingSidePanel`; `"supportsChannelFeatures": "tier1"` (without it the
   tab does not work in shared or private channels and Teams warns on upload);
   the public host in `validDomains`. Reference:
   `appPackage/manifest.template.json`.
3. **Icons:** `color.png` 192×192 and `outline.png` 32×32 (white on
   transparent).
4. **Zip** `manifest.json` + both icons at the zip root (no folder). Reference:
   `scripts/package-teams.mjs`, which fills in the public URL and draws
   placeholder icons.
5. Bump `version` in the manifest whenever the package changes. Keep the same
   `id` so Teams updates the installed app instead of adding a second one.

**Check:** `unzip -l <zip>` lists exactly `manifest.json`, `color.png` and
`outline.png`. `https://<public-host>/config` returns 200.

## Step 6: Install it in Teams and verify (the user does this part)

You cannot sign in to the user's Teams. Hand them these steps and ask what
they see:

1. Teams → **Apps** (under **⋯** in the left rail if not pinned) → **Manage
   your apps** → **Upload an app** → **Upload a custom app** → choose the zip.
2. **Add** for the personal app, or **Add to a chat / team**; or, in a chat,
   **+** in the tab bar → the app → **Save**.
3. Use the chat in the tab: one request that changes the app's state, one that
   renders UI in the chat, one that needs a confirmation click.

Success: the host indicator shows Teams and the right surface, chat responses
stream, and the app's state changes when the agent calls a frontend tool.

## When it fails

| Symptom in Teams | Cause | Fix |
| --- | --- | --- |
| No "Upload a custom app" option, or it is greyed out | Tenant policy | Admin enables "Upload custom apps" in a setup policy and custom apps org-wide, or publishes the zip to the org catalog. Can take hours. |
| Upload warns about `supportsChannelFeatures=tier1` | Manifest flag missing | Add `"supportsChannelFeatures": "tier1"`, bump `version`, re-zip. |
| Blank tab; console says "Refused to frame" | `frame-ancestors` missing a Teams origin, or `X-Frame-Options` present | Step 1. Check the header on the exact URL Teams loads, including redirects. |
| "There was a problem reaching this app" after a few seconds | `app.initialize()` never called on that page | Step 2. Check every route the tab can load, including `/config`. |
| "Server IP address could not be found" | The public host is gone (for example an expired quick tunnel) | Restart the tunnel or deployment. If the URL changed, rebuild the zip with the new URL, bump `version`, upload again. |
| Tab loads but indicator says "browser" | SDK init timed out | Make sure `@microsoft/teams-js` v2 is bundled for that page and init is not blocked by an error earlier in the page. |
| Chat never responds inside Teams but works in the browser | The runtime URL is not reachable from the public host | Serve the CopilotKit runtime on the same public origin (relative `runtimeUrl`), or allow CORS from it. Check the network tab in Teams web. |
| Cards in chat unreadable in dark mode | CSS variable collision | Step 3. |

To debug inside Teams, use Teams on the web (teams.microsoft.com) in a desktop
browser and open the browser dev tools: the tab is a normal iframe there.

## Optional: single sign-on

The display name from `app.getContext()` is not authentication. If the agent or
the backend must know the signed-in user securely, add Teams SSO: register an
Entra app, add `webApplicationInfo` to the manifest, call
`authentication.getAuthToken()` in the page, and validate that token on the
server before using it (for example in CopilotKit runtime properties). This is
a separate piece of work: confirm with the user before starting it.
