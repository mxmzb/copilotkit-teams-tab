"use client";

import { useEffect, useState } from "react";
import { pages } from "@microsoft/teams-js";
import { initTeamsOnce } from "@/lib/teams";

/**
 * The configuration page Teams shows when someone adds Dealer Desk as a tab to
 * a chat, a channel or a meeting. It has one job: tell Teams which URL the tab
 * should load (`contentUrl`) once the user clicks Save.
 */
export default function ConfigPage() {
  const [state, setState] = useState<"waiting" | "ready" | "not-teams">("waiting");

  useEffect(() => {
    void initTeamsOnce().then((inTeams) => {
      if (!inTeams) {
        setState("not-teams");
        return;
      }
      const origin = window.location.origin;
      pages.config.registerOnSaveHandler((saveEvent) => {
        pages.config
          .setConfig({
            entityId: "dealer-desk",
            suggestedDisplayName: "Dealer Desk",
            contentUrl: `${origin}/`,
            websiteUrl: `${origin}/`,
          })
          .then(() => saveEvent.notifySuccess())
          .catch((err: unknown) => saveEvent.notifyFailure(String(err)));
      });
      // Nothing to choose: enable Save straight away.
      pages.config.setValidityState(true);
      setState("ready");
    });
  }, []);

  return (
    <div className="config">
      <div className="logo big" aria-hidden>
        DD
      </div>
      <h1>Dealer Desk</h1>
      {state === "waiting" && <p className="muted">Connecting to Teams…</p>}
      {state === "ready" && (
        <p>
          Adds the dealer stock and its assistant to this conversation. Everyone
          here can open the tab. Click <strong>Save</strong>.
        </p>
      )}
      {state === "not-teams" && (
        <p className="muted">This page only works inside Microsoft Teams, while adding the tab.</p>
      )}
    </div>
  );
}
