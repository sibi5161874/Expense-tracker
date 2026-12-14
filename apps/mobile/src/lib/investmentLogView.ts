export type LogFilter = "all" | "buys" | "sells" | "dividends" | "corporate";

export const LOG_FILTERS: Array<{ value: LogFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "buys", label: "Buys & SIPs" },
  { value: "sells", label: "Sells" },
  { value: "dividends", label: "Dividends" },
  { value: "corporate", label: "Bonus & splits" },
];

const FILTER_ACTIONS: Record<Exclude<LogFilter, "all">, string[]> = {
  buys: ["BUY", "SIP"],
  sells: ["SELL"],
  dividends: ["DIVIDEND"],
  corporate: ["BONUS", "SPLIT", "FEE"],
};

export interface LogEntryLike {
  id: string;
  date: string;
  symbol: string;
  action: string;
  quantity: number;
  price: number;
  fees: number;
  bonus_split_extra_units?: number | null;
}

export type CashDirection = "out" | "in" | "none";

export interface LogRowView {
  /** Cash that moved: buys include charges, sells and dividends are net of them. */
  amount: number;
  direction: CashDirection;
  detail: string;
}

function units(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 4 });
}

/** What one log entry did to your cash, and a one-line description of it. */
export function describeLogEntry(entry: LogEntryLike, money: (n: number) => string): LogRowView {
  switch (entry.action) {
    case "BUY":
    case "SIP":
      return { amount: entry.quantity * entry.price + entry.fees, direction: "out", detail: `${units(entry.quantity)} @ ${money(entry.price)}` };
    case "SELL":
      return { amount: entry.quantity * entry.price - entry.fees, direction: "in", detail: `${units(entry.quantity)} @ ${money(entry.price)}` };
    case "DIVIDEND":
      return { amount: entry.price - entry.fees, direction: "in", detail: "Dividend received" };
    case "FEE":
      return { amount: entry.fees || entry.price, direction: "out", detail: "Charges" };
    default: {
      const extra = entry.bonus_split_extra_units ?? entry.quantity;
      return { amount: 0, direction: "none", detail: `+${units(extra)} units (${entry.action.toLowerCase()})` };
    }
  }
}

export function filterLog<T extends LogEntryLike>(entries: T[], filter: LogFilter, query: string): T[] {
  const q = query.trim().toUpperCase();
  return entries.filter((e) => {
    if (filter !== "all" && !FILTER_ACTIONS[filter].includes(e.action)) return false;
    return q === "" || e.symbol.toUpperCase().includes(q);
  });
}

/** Newest first, grouped by calendar month (YYYY-MM keys in order). */
export function groupLogByMonth<T extends LogEntryLike>(entries: T[]): Array<{ key: string; entries: T[] }> {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const groups: Array<{ key: string; entries: T[] }> = [];
  for (const e of sorted) {
    const key = e.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.entries.push(e);
    else groups.push({ key, entries: [e] });
  }
  return groups;
}
