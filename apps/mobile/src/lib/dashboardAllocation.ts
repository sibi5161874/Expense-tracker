import type { NetWorthBreakdown } from "@repo/shared/logic";

export type AllocationGroupKey = "investments" | "retirement" | "cashAndDeposits" | "gold" | "other";

export interface AllocationGroup {
  key: AllocationGroupKey;
  label: string;
  value: number;
  /** Share of gross assets, 0-100, rounded so the visible shares sum to 100. */
  pct: number;
}

const LABELS: Record<AllocationGroupKey, string> = {
  investments: "Stocks & funds",
  retirement: "EPF, PPF & NPS",
  cashAndDeposits: "FDs & cash",
  gold: "Gold & SGB",
  other: "Property & other",
};

/** Folds the 13 asset classes into the five Stitch allocation buckets, largest first, with
 * empty buckets dropped. Percentages use largest-remainder rounding so they total 100. */
export function allocationFromBreakdown(b: NetWorthBreakdown): AllocationGroup[] {
  const raw: Record<AllocationGroupKey, number> = {
    investments: b.portfolioValue + b.cryptoTotal,
    retirement: b.epfTotal + b.ppfTotal + b.npsTotal + b.ssyTotal,
    cashAndDeposits: b.cashAndBankTotal + b.fixedDepositsTotal + b.recurringDepositsTotal + b.nscTotal,
    gold: b.goldTotal + b.sgbTotal,
    other: b.realEstateTotal + b.vehiclesTotal + b.ulipTotal,
  };
  const entries = (Object.keys(raw) as AllocationGroupKey[])
    .map((key) => ({ key, value: Math.max(raw[key], 0) }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  if (total === 0) return [];

  const exact = entries.map((entry) => (entry.value / total) * 100);
  const floors = exact.map(Math.floor);
  let remainder = 100 - floors.reduce((sum, value) => sum + value, 0);
  const byFraction = exact.map((value, index) => ({ index, fraction: value - Math.floor(value) })).sort((a, b) => b.fraction - a.fraction);
  for (const { index } of byFraction) {
    if (remainder <= 0) break;
    floors[index] += 1;
    remainder -= 1;
  }

  return entries.map((entry, index) => ({ key: entry.key, label: LABELS[entry.key], value: entry.value, pct: floors[index] }));
}

export interface NetWorthChange {
  amount: number;
  /** Percent change against the earliest snapshot this month; null when that was zero. */
  pct: number | null;
}

/** Change since the first snapshot dated in the current calendar month. */
export function netWorthChangeThisMonth(
  current: number,
  snapshots: Array<{ snapshot_date: string; net_worth: number }>,
  today: Date = new Date()
): NetWorthChange | null {
  const monthPrefix = today.toISOString().slice(0, 7);
  const thisMonth = snapshots
    .filter((s) => s.snapshot_date.startsWith(monthPrefix))
    .sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date));
  const baseline = thisMonth[0];
  if (!baseline) return null;
  const amount = current - baseline.net_worth;
  const pct = baseline.net_worth === 0 ? null : (amount / Math.abs(baseline.net_worth)) * 100;
  return { amount, pct };
}
