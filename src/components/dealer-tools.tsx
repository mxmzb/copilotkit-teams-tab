import { z } from "zod";
import {
  ToolCallStatus,
  useAgentContext,
  useConfigureSuggestions,
  useFrontendTool,
  useHumanInTheLoop,
} from "@copilotkit/react-core/v2";
import {
  FUELS,
  SITES,
  STATUSES,
  aggregate,
  applyFilters,
  eur,

  type Filters,
  type Vehicle,
} from "@/lib/inventory";
import type { HostInfo } from "@/lib/teams";
import { BarChart } from "./bar-chart";
import { StatusPill } from "./stock-table";

type Props = {
  inventory: Vehicle[];
  filters: Filters;
  visible: Vehicle[];
  host: HostInfo;
  setFilters: (f: Filters) => void;
  setHighlightId: (id: string | undefined) => void;
  reserve: (id: string, customer: string) => void;
};

const METRIC_LABEL = {
  count: "Vehicles",
  stockValueEur: "Stock value",
  avgDaysInStock: "Avg. days in stock",
} as const;

/**
 * Everything the agent can see and do in the app. Mounted once, inside the
 * CopilotKit provider, so the chat in the Teams iframe drives the very same
 * React state the table renders from.
 */
export function DealerTools(props: Props) {
  const { inventory, filters, visible, host } = props;

  // ── What the agent sees ────────────────────────────────────────────────
  useAgentContext({
    description: "Where the app is running (Microsoft Teams host context or a plain browser)",
    value: host as unknown as Record<string, string>,
  });
  useAgentContext({
    description: "The full dealer stock, one row per vehicle (prices in EUR)",
    value: inventory as unknown as Record<string, string>[],
  });
  useAgentContext({
    description: "Filters currently applied to the stock table, and how many rows are visible",
    value: { filters, visibleCount: visible.length } as unknown as Record<string, string>,
  });

  useConfigureSuggestions(
    {
      suggestions: [
        { title: "Aged stock", message: "Show available vehicles over 90 days in stock, oldest first" },
        { title: "Stock value by site", message: "Chart the available stock value by site" },
        { title: "Electric in Paris", message: "Which electric vehicles are available in Paris?" },
        { title: "Reserve a vehicle", message: "Reserve VH-1017 for Garage Leroy" },
      ],
      available: "before-first-message",
    },
    [],
  );

  // ── What the agent can do ──────────────────────────────────────────────
  useFrontendTool(
    {
      name: "filterInventory",
      description:
        "Filter the stock table the user is looking at. Replaces the current filters. " +
        'Use "any" for a field that should not filter. Returns the matching rows.',
      // An explicit "any" per field: OpenAI's strict tool schemas
      // make every property REQUIRED, so with plain `.optional()` the model
      // believes it must pick a site and a fuel and gives up on "all sites".
      parameters: z.object({
        site: z.enum(["any", ...SITES] as [string, ...string[]]).optional(),
        fuel: z.enum(["any", ...FUELS] as [string, ...string[]]).optional(),
        status: z.enum(["any", ...STATUSES] as [string, ...string[]]).optional(),
        model: z.string().optional().describe('Model name (Aster, Corvo, Lumen, Vega, Orbis) or "any"'),
        maxPriceEur: z.number().optional().describe("Price ceiling in EUR; 0 means no ceiling"),
        minDaysInStock: z.number().optional().describe("Minimum days in stock; 0 means no minimum"),
      }),
      handler: async (args) => {
        const next = normalizeFilters(args);
        props.setFilters(next);
        const rows = applyFilters(inventory, next);
        return JSON.stringify({ matching: rows.length, ids: rows.map((v) => v.id) });
      },
      render: ({ status, result }) =>
        status === ToolCallStatus.Complete && result ? (
          <div className="tool-chip">
            Table filtered · {(JSON.parse(String(result)) as { matching: number }).matching} vehicles
          </div>
        ) : (
          <div className="tool-chip muted">Filtering the table…</div>
        ),
    },
    [inventory],
  );

  useFrontendTool(
    {
      name: "clearFilters",
      description: "Remove every filter so the table shows the whole stock.",
      parameters: z.object({}),
      handler: async () => {
        props.setFilters({});
        return `Showing all ${inventory.length} vehicles.`;
      },
      render: () => <div className="tool-chip">Filters cleared</div>,
    },
    [inventory],
  );

  useFrontendTool(
    {
      name: "showStockChart",
      description:
        "Render a bar chart card in the chat summarising the stock. Optionally restrict to available vehicles only.",
      parameters: z.object({
        groupBy: z.enum(["site", "fuel", "status", "model"]),
        metric: z.enum(["count", "stockValueEur", "avgDaysInStock"]),
        availableOnly: z.boolean().optional(),
      }),
      handler: async ({ groupBy, metric, availableOnly }) => {
        const rows = availableOnly
          ? inventory.filter((v) => v.status === "available")
          : inventory;
        return JSON.stringify({ groupBy, metric, availableOnly: !!availableOnly, bars: aggregate(rows, groupBy, metric) });
      },
      render: ({ status, result }) => {
        if (status !== ToolCallStatus.Complete || !result) {
          return <div className="card muted">Building chart…</div>;
        }
        const r = JSON.parse(String(result)) as {
          groupBy: string;
          metric: keyof typeof METRIC_LABEL;
          availableOnly: boolean;
          bars: { label: string; value: number }[];
        };
        return (
          <BarChart
            title={`${METRIC_LABEL[r.metric]} by ${r.groupBy}${r.availableOnly ? " (available)" : ""}`}
            bars={r.bars}
            format={(n) => (r.metric === "stockValueEur" ? eur(n) : String(n))}
          />
        );
      },
    },
    [inventory],
  );

  useFrontendTool(
    {
      name: "showVehicle",
      description: "Show one vehicle as a card in the chat and highlight its row in the table.",
      parameters: z.object({ id: z.string().describe("Stock number, e.g. VH-1009") }),
      handler: async ({ id }) => {
        const v = inventory.find((x) => x.id === id);
        if (!v) return `No vehicle ${id}.`;
        props.setHighlightId(id);
        document.getElementById(`row-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        return JSON.stringify(v);
      },
      render: ({ args, status }) => {
        const v = inventory.find((x) => x.id === args.id);
        if (status === ToolCallStatus.InProgress || !v) return <div className="card muted">Looking up…</div>;
        return <VehicleCard v={v} />;
      },
    },
    [inventory],
  );

  useHumanInTheLoop(
    {
      name: "reserveVehicle",
      description:
        "Ask the user to confirm reserving an available vehicle for a customer. The reservation only happens if they confirm.",
      parameters: z.object({
        id: z.string(),
        customer: z.string().describe("Customer or company the vehicle is held for"),
      }),
      render: ({ args, status, respond, result }) => {
        const v = inventory.find((x) => x.id === args.id);
        if (!v) return <div className="card muted">Finding {args.id ?? "vehicle"}…</div>;
        const decided = status === ToolCallStatus.Complete;
        return (
          <div className="card">
            <div className="card-kicker">Reservation request</div>
            <VehicleCard v={v} bare />
            <p className="hitl-line">
              Hold for <strong>{args.customer}</strong>?
            </p>
            {decided ? (
              <div className="muted small">{String(result ?? "")}</div>
            ) : (
              <div className="hitl-actions">
                <button
                  className="btn primary"
                  disabled={status !== ToolCallStatus.Executing || !respond || v.status !== "available"}
                  onClick={() => {
                    props.reserve(v.id, args.customer ?? "customer");
                    props.setHighlightId(v.id);
                    respond?.(`Confirmed: ${v.id} reserved for ${args.customer}.`);
                  }}
                >
                  Reserve
                </button>
                <button
                  className="btn"
                  disabled={status !== ToolCallStatus.Executing || !respond}
                  onClick={() => respond?.("The user declined the reservation.")}
                >
                  Cancel
                </button>
                {v.status !== "available" && (
                  <span className="muted small">This vehicle is not available.</span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    [inventory],
  );

  return null;
}

/** Strip "any", null and empty values: they mean "don't filter on this". */
export function normalizeFilters(args: Record<string, unknown>): Filters {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (v === null || v === undefined || v === "" || v === "any" || v === 0) continue;
    out[k] = v;
  }
  return out as Filters;
}

function VehicleCard({ v, bare }: { v: Vehicle; bare?: boolean }) {
  const body = (
    <>
      <div className="vehicle-head">
        <div>
          <div className="vehicle-title">
            {v.model} {v.trim}
          </div>
          <div className="muted small">
            {v.id} · {v.year} · <span className="cap">{v.fuel}</span> · {v.site}
          </div>
        </div>
        <StatusPill status={v.status} />
      </div>
      <div className="vehicle-stats">
        <div>
          <span className="muted small">Price</span>
          <strong>{eur(v.priceEur)}</strong>
        </div>
        <div>
          <span className="muted small">In stock</span>
          <strong className={v.daysInStock > 90 ? "aged" : ""}>{v.daysInStock} days</strong>
        </div>
      </div>
    </>
  );
  return bare ? body : <div className="card">{body}</div>;
}

