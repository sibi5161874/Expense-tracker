import type { BenchmarkPoint, SymbolHolding } from "@repo/shared/logic";

export type AssetFilter = "All" | "Stock" | "Mutual Fund" | "ETF" | "Crypto" | "Bond" | "Other";
export type HoldingSort = "value" | "pnl" | "name";

export const ASSET_FILTER_LABEL: Record<AssetFilter, string> = {
  All: "All",
  Stock: "Stocks",
  "Mutual Fund": "Mutual funds",
  ETF: "ETFs",
  Crypto: "Crypto",
  Bond: "Bonds",
  Other: "Other",
};

const FILTER_ORDER: AssetFilter[] = ["Stock", "Mutual Fund", "ETF", "Crypto", "Bond", "Other"];

export const SORT_LABEL: Record<HoldingSort, string> = { value: "Value", pnl: "P&L", name: "Name" };
export const NEXT_SORT: Record<HoldingSort, HoldingSort> = { value: "pnl", pnl: "name", name: "value" };

/** "All" plus only the asset types the user actually holds, in a fixed order. */
export function availableFilters(holdings: Array<Pick<SymbolHolding, "assetType">>): AssetFilter[] {
  const present = new Set(holdings.map((h) => h.assetType));
  return ["All", ...FILTER_ORDER.filter((type) => present.has(type))];
}

export function filterAndSortHoldings<T extends Pick<SymbolHolding, "assetType" | "symbol" | "currentValue" | "unrealisedPnl">>(
  holdings: T[],
  filter: AssetFilter,
  sort: HoldingSort
): T[] {
  const filtered = filter === "All" ? holdings : holdings.filter((h) => h.assetType === filter);
  const sorted = [...filtered];
  switch (sort) {
    case "pnl":
      return sorted.sort((a, b) => b.unrealisedPnl - a.unrealisedPnl);
    case "name":
      return sorted.sort((a, b) => a.symbol.localeCompare(b.symbol));
    default:
      return sorted.sort((a, b) => b.currentValue - a.currentValue);
  }
}

export interface BenchmarkReturns {
  /** Percent change of the user's series over the window. */
  you: number;
  benchmark: number;
}

/** First-to-last percent change for both lines; null when there is not enough to compare. */
export function benchmarkReturns(series: BenchmarkPoint[]): BenchmarkReturns | null {
  if (series.length < 2) return null;
  const first = series[0]!;
  const last = series[series.length - 1]!;
  if (first.netWorth === 0 || first.benchmark === 0) return null;
  return {
    you: ((last.netWorth - first.netWorth) / Math.abs(first.netWorth)) * 100,
    benchmark: ((last.benchmark - first.benchmark) / Math.abs(first.benchmark)) * 100,
  };
}

/** "+5.2%" / "-1.0%" / "0.0%" — never "-0.0%" or "+0.0%" for values that round to zero. */
export function formatSignedPct(value: number, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return `${(0).toFixed(digits)}%`;
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(digits)}%`;
}
