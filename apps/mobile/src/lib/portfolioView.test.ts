import { availableFilters, benchmarkReturns, filterAndSortHoldings, formatSignedPct } from "./portfolioView";

const h = (symbol: string, assetType: string, currentValue: number, unrealisedPnl: number) => ({ symbol, assetType, currentValue, unrealisedPnl });

describe("availableFilters", () => {
  it("lists only held types in a stable order", () => {
    expect(availableFilters([h("A", "ETF", 1, 0), h("B", "Stock", 1, 0), h("C", "ETF", 1, 0)])).toEqual(["All", "Stock", "ETF"]);
  });
});

describe("filterAndSortHoldings", () => {
  const rows = [h("TCS", "Stock", 100, -5), h("PPFAS", "Mutual Fund", 300, 40), h("INFY", "Stock", 200, 10)];

  it("sorts by value by default, largest first", () => {
    expect(filterAndSortHoldings(rows, "All", "value").map((r) => r.symbol)).toEqual(["PPFAS", "INFY", "TCS"]);
  });

  it("filters by asset type and sorts by P&L", () => {
    expect(filterAndSortHoldings(rows, "Stock", "pnl").map((r) => r.symbol)).toEqual(["INFY", "TCS"]);
  });

  it("sorts by name", () => {
    expect(filterAndSortHoldings(rows, "All", "name").map((r) => r.symbol)).toEqual(["INFY", "PPFAS", "TCS"]);
  });
});

describe("benchmarkReturns", () => {
  it("needs two points", () => {
    expect(benchmarkReturns([{ date: "a", netWorth: 1, benchmark: 1 }])).toBeNull();
  });

  it("computes both changes", () => {
    const result = benchmarkReturns([
      { date: "a", netWorth: 100, benchmark: 100 },
      { date: "b", netWorth: 118, benchmark: 113 },
    ]);
    expect(result?.you).toBeCloseTo(18);
    expect(result?.benchmark).toBeCloseTo(13);
  });
});

describe("formatSignedPct", () => {
  it("never shows a signed zero", () => {
    expect(formatSignedPct(-0.004)).toBe("0.0%");
    expect(formatSignedPct(0.04)).toBe("0.0%");
  });

  it("signs non-zero values", () => {
    expect(formatSignedPct(5.24)).toBe("+5.2%");
    expect(formatSignedPct(-1.05)).toBe("-1.1%");
  });
});
