import {
  FUELS,
  SITES,
  STATUSES,
  eur,
  type Filters,
  type SortKey,
  type Vehicle,
} from "@/lib/inventory";

const STATUS_LABEL: Record<Vehicle["status"], string> = {
  available: "Available",
  reserved: "Reserved",
  in_transit: "In transit",
};

export function StatusPill({ status }: { status: Vehicle["status"] }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function FilterBar({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
}) {
  const select = <K extends "site" | "fuel" | "status">(
    key: K,
    options: readonly string[],
    label: string,
  ) => (
    <label className="filter">
      <span>{label}</span>
      <select
        value={filters[key] ?? ""}
        onChange={(e) =>
          onChange({ ...filters, [key]: e.target.value || undefined })
        }
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {key === "status" ? STATUS_LABEL[o as Vehicle["status"]] : o}
          </option>
        ))}
      </select>
    </label>
  );

  const active = Object.values(filters).some((v) => v !== undefined);
  return (
    <div className="filter-bar">
      {select("site", SITES, "Site")}
      {select("fuel", FUELS, "Fuel")}
      {select("status", STATUSES, "Status")}
      {filters.model && <span className="chip">Model: {filters.model}</span>}
      {filters.maxPriceEur !== undefined && (
        <span className="chip">≤ {eur(filters.maxPriceEur)}</span>
      )}
      {filters.minDaysInStock !== undefined && (
        <span className="chip">≥ {filters.minDaysInStock} days</span>
      )}
      {active && (
        <button className="link-button" onClick={() => onChange({})}>
          Clear
        </button>
      )}
    </div>
  );
}

export function StockTable({
  rows,
  sort,
  onSort,
  highlightId,
}: {
  rows: Vehicle[];
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
  highlightId?: string;
}) {
  const th = (key: SortKey, label: string, className?: string) => (
    <th className={className}>
      <button className="th-button" onClick={() => onSort(key)}>
        {label}
        {sort.key === key ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
  return (
    <div className="table-wrap">
      <table className="stock">
        <thead>
          <tr>
            {th("id", "Stock #")}
            {th("model", "Vehicle")}
            <th>Fuel</th>
            <th>Site</th>
            {th("daysInStock", "Days", "num")}
            {th("priceEur", "Price", "num")}
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => (
            <tr
              key={v.id}
              id={`row-${v.id}`}
              className={v.id === highlightId ? "highlight" : undefined}
            >
              <td className="mono">{v.id}</td>
              <td>
                <strong>{v.model}</strong> {v.trim}{" "}
                <span className="muted">{v.year}</span>
              </td>
              <td className="cap">{v.fuel}</td>
              <td>{v.site}</td>
              <td className={`num ${v.daysInStock > 90 ? "aged" : ""}`}>
                {v.daysInStock}
              </td>
              <td className="num">{eur(v.priceEur)}</td>
              <td>
                <StatusPill status={v.status} />
                {v.reservedFor && (
                  <div className="muted small">{v.reservedFor}</div>
                )}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="empty">
                No vehicles match these filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
