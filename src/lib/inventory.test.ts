import { describe, expect, it } from "vitest";
import { INITIAL_INVENTORY, aggregate, applyFilters, summarize } from "./inventory";

describe("applyFilters", () => {
  it("combines filters with AND and ignores model case", () => {
    const rows = applyFilters(INITIAL_INVENTORY, { site: "Paris", model: "aster" });
    expect(rows.map((v) => v.id)).toEqual(["VH-1001", "VH-1009"]);
  });

  it("sorts descending by price", () => {
    const rows = applyFilters(INITIAL_INVENTORY, { fuel: "electric" }, { key: "priceEur", dir: "desc" });
    expect(rows[0].id).toBe("VH-1009");
    expect(rows.every((v, i) => i === 0 || rows[i - 1].priceEur >= v.priceEur)).toBe(true);
  });

  it("does not mutate the input", () => {
    const before = INITIAL_INVENTORY.map((v) => v.id);
    applyFilters(INITIAL_INVENTORY, {}, { key: "priceEur", dir: "desc" });
    expect(INITIAL_INVENTORY.map((v) => v.id)).toEqual(before);
  });
});

describe("aggregate", () => {
  it("counts per site and covers every row", () => {
    const bars = aggregate(INITIAL_INVENTORY, "site", "count");
    expect(bars.reduce((s, b) => s + b.value, 0)).toBe(INITIAL_INVENTORY.length);
    expect(bars[0]).toEqual({ label: "Paris", value: 7 });
  });

  it("averages days in stock", () => {
    const bars = aggregate(applyFilters(INITIAL_INVENTORY, { site: "Bordeaux" }), "site", "avgDaysInStock");
    expect(bars).toEqual([{ label: "Bordeaux", value: 91 }]);
  });
});

describe("summarize", () => {
  it("values only available stock", () => {
    const s = summarize(INITIAL_INVENTORY);
    expect(s.total).toBe(24);
    expect(s.reserved).toBe(2);
    expect(s.available).toBe(20);
    expect(s.agedOver90).toBe(5);
  });
});
