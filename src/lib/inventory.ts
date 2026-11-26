/**
 * The dealer stock the demo app shows. Plain data and pure functions, so the
 * table, the chart cards in chat and the tests all read the same numbers.
 */

export type Fuel = "electric" | "hybrid" | "petrol" | "diesel";
export type Status = "available" | "reserved" | "in_transit";
export type Site = "Paris" | "Lyon" | "Lille" | "Nantes" | "Bordeaux";

export type Vehicle = {
  id: string;
  model: string;
  trim: string;
  year: number;
  fuel: Fuel;
  priceEur: number;
  site: Site;
  daysInStock: number;
  status: Status;
  reservedFor?: string;
};

export const SITES: Site[] = ["Paris", "Lyon", "Lille", "Nantes", "Bordeaux"];
export const FUELS: Fuel[] = ["electric", "hybrid", "petrol", "diesel"];
export const STATUSES: Status[] = ["available", "reserved", "in_transit"];

export const INITIAL_INVENTORY: Vehicle[] = [
  { id: "VH-1001", model: "Aster", trim: "Long Range", year: 2026, fuel: "electric", priceEur: 41900, site: "Paris", daysInStock: 12, status: "available" },
  { id: "VH-1002", model: "Aster", trim: "Standard", year: 2026, fuel: "electric", priceEur: 35400, site: "Lyon", daysInStock: 47, status: "available" },
  { id: "VH-1003", model: "Corvo", trim: "Business", year: 2025, fuel: "diesel", priceEur: 32800, site: "Lille", daysInStock: 96, status: "available" },
  { id: "VH-1004", model: "Corvo", trim: "Sport", year: 2026, fuel: "hybrid", priceEur: 38600, site: "Paris", daysInStock: 8, status: "reserved", reservedFor: "Martin SARL" },
  { id: "VH-1005", model: "Lumen", trim: "City", year: 2026, fuel: "electric", priceEur: 24900, site: "Nantes", daysInStock: 21, status: "available" },
  { id: "VH-1006", model: "Lumen", trim: "City", year: 2025, fuel: "petrol", priceEur: 18900, site: "Bordeaux", daysInStock: 133, status: "available" },
  { id: "VH-1007", model: "Vega", trim: "Family 7", year: 2026, fuel: "hybrid", priceEur: 44500, site: "Lyon", daysInStock: 5, status: "in_transit" },
  { id: "VH-1008", model: "Vega", trim: "Family 5", year: 2025, fuel: "diesel", priceEur: 36900, site: "Lille", daysInStock: 71, status: "available" },
  { id: "VH-1009", model: "Aster", trim: "Performance", year: 2026, fuel: "electric", priceEur: 52300, site: "Paris", daysInStock: 34, status: "available" },
  { id: "VH-1010", model: "Corvo", trim: "Business", year: 2026, fuel: "hybrid", priceEur: 34700, site: "Nantes", daysInStock: 18, status: "available" },
  { id: "VH-1011", model: "Lumen", trim: "Urban+", year: 2026, fuel: "hybrid", priceEur: 23400, site: "Lyon", daysInStock: 62, status: "available" },
  { id: "VH-1012", model: "Orbis", trim: "Van L2", year: 2025, fuel: "diesel", priceEur: 31200, site: "Bordeaux", daysInStock: 88, status: "available" },
  { id: "VH-1013", model: "Orbis", trim: "Van L2 e", year: 2026, fuel: "electric", priceEur: 39800, site: "Lille", daysInStock: 15, status: "in_transit" },
  { id: "VH-1014", model: "Vega", trim: "Family 7", year: 2026, fuel: "petrol", priceEur: 41200, site: "Paris", daysInStock: 29, status: "available" },
  { id: "VH-1015", model: "Aster", trim: "Standard", year: 2025, fuel: "electric", priceEur: 31900, site: "Bordeaux", daysInStock: 118, status: "available" },
  { id: "VH-1016", model: "Corvo", trim: "Sport", year: 2025, fuel: "petrol", priceEur: 33500, site: "Lyon", daysInStock: 54, status: "reserved", reservedFor: "Dubois & Fils" },
  { id: "VH-1017", model: "Lumen", trim: "City", year: 2026, fuel: "electric", priceEur: 25300, site: "Paris", daysInStock: 3, status: "available" },
  { id: "VH-1018", model: "Orbis", trim: "Van L3", year: 2026, fuel: "diesel", priceEur: 34900, site: "Nantes", daysInStock: 40, status: "available" },
  { id: "VH-1019", model: "Vega", trim: "Family 5", year: 2026, fuel: "hybrid", priceEur: 39900, site: "Bordeaux", daysInStock: 26, status: "available" },
  { id: "VH-1020", model: "Aster", trim: "Long Range", year: 2026, fuel: "electric", priceEur: 42400, site: "Lille", daysInStock: 9, status: "available" },
  { id: "VH-1021", model: "Corvo", trim: "Business", year: 2025, fuel: "diesel", priceEur: 30900, site: "Paris", daysInStock: 102, status: "available" },
  { id: "VH-1022", model: "Lumen", trim: "Urban+", year: 2026, fuel: "electric", priceEur: 27600, site: "Lyon", daysInStock: 11, status: "available" },
  { id: "VH-1023", model: "Orbis", trim: "Van L2 e", year: 2026, fuel: "electric", priceEur: 40100, site: "Paris", daysInStock: 58, status: "available" },
  { id: "VH-1024", model: "Vega", trim: "Family 7", year: 2025, fuel: "diesel", priceEur: 38400, site: "Nantes", daysInStock: 145, status: "available" },
];

export type Filters = {
  site?: Site;
  fuel?: Fuel;
  status?: Status;
  model?: string;
  maxPriceEur?: number;
  minDaysInStock?: number;
};

export type SortKey = "priceEur" | "daysInStock" | "model" | "id";

export function applyFilters(
  rows: Vehicle[],
  filters: Filters,
  sort: { key: SortKey; dir: "asc" | "desc" } = { key: "id", dir: "asc" },
): Vehicle[] {
  const model = filters.model?.trim().toLowerCase();
  const out = rows.filter(
    (v) =>
      (!filters.site || v.site === filters.site) &&
      (!filters.fuel || v.fuel === filters.fuel) &&
      (!filters.status || v.status === filters.status) &&
      (!model || v.model.toLowerCase() === model) &&
      (filters.maxPriceEur === undefined || v.priceEur <= filters.maxPriceEur) &&
      (filters.minDaysInStock === undefined ||
        v.daysInStock >= filters.minDaysInStock),
  );
  const sign = sort.dir === "asc" ? 1 : -1;
  return out.sort((a, b) => {
    const x = a[sort.key];
    const y = b[sort.key];
    return (x < y ? -1 : x > y ? 1 : 0) * sign;
  });
}

export type GroupBy = "site" | "fuel" | "status" | "model";
export type Metric = "count" | "stockValueEur" | "avgDaysInStock";

export function aggregate(
  rows: Vehicle[],
  groupBy: GroupBy,
  metric: Metric,
): { label: string; value: number }[] {
  const groups = new Map<string, Vehicle[]>();
  for (const v of rows) {
    const key = v[groupBy];
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }
  return [...groups.entries()]
    .map(([label, vs]) => ({
      label,
      value:
        metric === "count"
          ? vs.length
          : metric === "stockValueEur"
            ? vs.reduce((s, v) => s + v.priceEur, 0)
            : Math.round(vs.reduce((s, v) => s + v.daysInStock, 0) / vs.length),
    }))
    .sort((a, b) => b.value - a.value);
}

export function summarize(rows: Vehicle[]) {
  const available = rows.filter((v) => v.status === "available");
  return {
    total: rows.length,
    available: available.length,
    reserved: rows.filter((v) => v.status === "reserved").length,
    stockValueEur: available.reduce((s, v) => s + v.priceEur, 0),
    agedOver90: available.filter((v) => v.daysInStock > 90).length,
  };
}

export const eur = (n: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);
