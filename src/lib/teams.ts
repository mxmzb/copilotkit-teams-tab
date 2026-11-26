"use client";

import { useEffect, useState } from "react";
import { app } from "@microsoft/teams-js";

/**
 * The Teams side of the tab, in one place.
 *
 * Two rules every Teams tab must follow, and this file is where they live:
 *
 * 1. Call `app.initialize()` on load. If a page in a Teams tab never calls it,
 *    Teams waits, then replaces the tab with "There was a problem reaching
 *    this app", even though the page itself rendered fine.
 * 2. Don't wait forever. Outside Teams (a plain browser tab, or any other
 *    iframe) `initialize()` never settles, so this races it against a timeout
 *    and falls back to "browser" mode. The same build serves both.
 */

export type ThemeName = "light" | "dark" | "contrast";

export type HostInfo =
  | { status: "detecting" }
  | { status: "browser"; locale: string }
  | {
      status: "teams";
      theme: ThemeName;
      locale: string;
      hostName: string;
      clientType: string;
      frameContext: string;
      surface: "personal" | "chat" | "channel" | "meeting";
      userName?: string;
      userPrincipalName?: string;
      chatId?: string;
      channelName?: string;
      teamName?: string;
      meetingId?: string;
    };

const INIT_TIMEOUT_MS = 4000;

let initPromise: Promise<boolean> | null = null;

/** Initialise teams-js once per page load; resolves false outside Teams. */
export function initTeamsOnce(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  // A top-level window cannot be a Teams tab: skip the 4s wait entirely.
  if (window.parent === window) return Promise.resolve(false);
  initPromise ??= Promise.race([
    app.initialize().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), INIT_TIMEOUT_MS)),
  ]).catch(() => false);
  return initPromise;
}

export const toTheme = (t: string | undefined): ThemeName =>
  t === "dark" ? "dark" : t === "contrast" ? "contrast" : "light";

export function useTeamsHost(): HostInfo {
  const [host, setHost] = useState<HostInfo>({ status: "detecting" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const inTeams = await initTeamsOnce();
      if (cancelled) return;
      if (!inTeams) {
        setHost({ status: "browser", locale: navigator.language });
        return;
      }
      const ctx = await app.getContext();
      if (cancelled) return;
      const surface = ctx.meeting?.id
        ? "meeting"
        : ctx.channel?.id
          ? "channel"
          : ctx.chat?.id
            ? "chat"
            : "personal";
      setHost({
        status: "teams",
        theme: toTheme(ctx.app.theme),
        locale: ctx.app.locale,
        hostName: String(ctx.app.host.name),
        clientType: String(ctx.app.host.clientType),
        frameContext: String(ctx.page.frameContext),
        surface,
        userName: ctx.user?.displayName,
        userPrincipalName: ctx.user?.userPrincipalName,
        chatId: ctx.chat?.id,
        channelName: ctx.channel?.displayName,
        teamName: ctx.team?.displayName,
        meetingId: ctx.meeting?.id,
      });
      // Teams users switch theme while the tab is open; follow it live.
      app.registerOnThemeChangeHandler((theme) =>
        setHost((h) => (h.status === "teams" ? { ...h, theme: toTheme(theme) } : h)),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return host;
}

/** Light/dark from Teams when inside it, from the OS otherwise. */
export function useResolvedTheme(host: HostInfo): ThemeName {
  const [osDark, setOsDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setOsDark(mq.matches);
    const on = (e: MediaQueryListEvent) => setOsDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  if (host.status === "teams") return host.theme;
  return osDark ? "dark" : "light";
}
