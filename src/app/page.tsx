"use client";

import { useEffect, useMemo, useState } from "react";
import { CopilotChat, CopilotKitProvider } from "@copilotkit/react-core/v2";
import {
  INITIAL_INVENTORY,
  applyFilters,
  eur,
  summarize,
  type Filters,
  type SortKey,
  type Vehicle,
} from "@/lib/inventory";
import { useResolvedTheme, useTeamsHost, type HostInfo } from "@/lib/teams";
import { DealerTools } from "@/components/dealer-tools";
import { FilterBar, StockTable } from "@/components/stock-table";

export default function Page() {
  const host = useTeamsHost();
  const theme = useResolvedTheme(host);

  // Teams theme -> the app's tokens and CopilotKit's own `.dark` styles.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle("dark", theme !== "light");
  }, [theme]);

  return (
    // Inspector off: its floating button sits on top of the "In Teams" badge.
    <CopilotKitProvider runtimeUrl="/api/copilotkit" useSingleEndpoint={false} enableInspector={false}>
      <DealerDesk host={host} />
    </CopilotKitProvider>
  );
}

function DealerDesk({ host }: { host: HostInfo }) {
  const [inventory, setInventory] = useState<Vehicle[]>(INITIAL_INVENTORY);
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "id", dir: "asc" });
  const [highlightId, setHighlightId] = useState<string>();
  const [pane, setPane] = useState<"stock" | "chat">("stock");

  const visible = useMemo(() => applyFilters(inventory, filters, sort), [inventory, filters, sort]);
  const kpi = useMemo(() => summarize(inventory), [inventory]);

  // Fade the highlight after a few seconds so the next one is noticeable.
  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => setHighlightId(undefined), 6000);
    return () => clearTimeout(t);
  }, [highlightId]);

  // The agent's filter calls always show their effect, even on narrow layouts.
  const applyAgentFilters = (f: Filters) => {
    setFilters(f);
    if (f.minDaysInStock !== undefined) setSort({ key: "daysInStock", dir: "desc" });
  };

  const reserve = (id: string, customer: string) =>
    setInventory((rows) =>
      rows.map((v) => (v.id === id ? { ...v, status: "reserved", reservedFor: customer } : v)),
    );

  // A meeting side panel is ~320px wide: chat first, stock one tap away.
  const sidePanel = host.status === "teams" && host.frameContext === "sidePanel";

  return (
    <div className={`shell ${sidePanel ? "side-panel" : ""}`} data-pane={pane}>
      <DealerTools
        inventory={inventory}
        filters={filters}
        visible={visible}
        host={host}
        setFilters={applyAgentFilters}
        setHighlightId={setHighlightId}
        reserve={reserve}
      />

      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            DD
          </span>
          <div>
            <div className="brand-name">Dealer Desk</div>
            <div className="muted small">Group stock · 5 sites</div>
          </div>
        </div>
        <HostBadge host={host} />
        <nav className="pane-switch" aria-label="View">
          <button aria-pressed={pane === "stock"} onClick={() => setPane("stock")}>
            Stock
          </button>
          <button aria-pressed={pane === "chat"} onClick={() => setPane("chat")}>
            Assistant
          </button>
        </nav>
      </header>

      <main className="stock-pane">
        <section className="kpis">
          <Kpi label="Available" value={String(kpi.available)} />
          <Kpi label="Reserved" value={String(kpi.reserved)} />
          <Kpi label="Available stock value" value={eur(kpi.stockValueEur)} />
          <Kpi label="Over 90 days" value={String(kpi.agedOver90)} warn={kpi.agedOver90 > 0} />
        </section>
        <FilterBar filters={filters} onChange={setFilters} />
        <div className="muted small count">
          {visible.length} of {inventory.length} vehicles
        </div>
        <StockTable
          rows={visible}
          sort={sort}
          highlightId={highlightId}
          onSort={(key) =>
            setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }))
          }
        />
      </main>

      <aside className="chat-pane">
        <CopilotChat
          labels={{
            chatInputPlaceholder: "Ask about stock, charts, reservations…",
            welcomeMessageText: "Ask me to filter the stock, chart it, or reserve a vehicle.",
          }}
        />
      </aside>
    </div>
  );
}

function Kpi({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`kpi ${warn ? "warn" : ""}`}>
      <div className="muted small">{label}</div>
      <div className="kpi-value">{value}</div>
    </div>
  );
}

const SURFACE_LABEL = {
  personal: "personal app",
  chat: "chat tab",
  channel: "channel tab",
  meeting: "meeting",
} as const;

/** Proof on screen of where the page is running, for the demo. */
function HostBadge({ host }: { host: HostInfo }) {
  if (host.status === "detecting") return <span className="host-badge">Connecting…</span>;
  if (host.status === "browser")
    return <span className="host-badge browser">Browser (not in Teams)</span>;
  return (
    <span className="host-badge teams" title={`${host.hostName} · ${host.clientType} · ${host.frameContext}`}>
      <span className="dot" /> In Teams · {SURFACE_LABEL[host.surface]}
      {host.channelName ? ` · ${host.channelName}` : ""}
      {host.userName ? ` · ${host.userName}` : ""}
    </span>
  );
}
