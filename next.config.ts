import type { NextConfig } from "next";

/**
 * Who may put this app in an iframe.
 *
 * This header is the whole difference between "works in a browser" and "works
 * as a Teams tab". Teams (web, desktop and mobile), Outlook and the Microsoft
 * 365 app all load a tab inside an iframe on one of these origins. Leave one
 * out and that client shows a blank frame, with the refusal visible only in
 * the browser console ("Refused to frame ... frame-ancestors").
 *
 * Never send `X-Frame-Options: DENY/SAMEORIGIN` next to this: browsers that see
 * both honour the stricter one and the tab goes blank again.
 */
export const TEAMS_FRAME_ANCESTORS = [
  "'self'",
  "https://teams.microsoft.com",
  "https://*.teams.microsoft.com",
  "https://teams.cloud.microsoft",
  "https://*.cloud.microsoft",
  "https://*.office.com",
  "https://*.office365.com",
  "https://*.microsoft365.com",
  "https://outlook.office.com",
  "https://outlook.office365.com",
  "https://*.skype.com",
  "https://local.teams.office.com",
];

const nextConfig: NextConfig = {
  // Don't let `next dev` write an AGENTS.md into this demo folder.
  agentRules: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${TEAMS_FRAME_ANCESTORS.join(" ")}`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
