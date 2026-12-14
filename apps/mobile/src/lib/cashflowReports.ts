import { isOperationalTransaction } from "@repo/shared/logic";

export interface ReportTransaction {
  type: "Income" | "Expense" | "Transfer";
  amount: number;
  date: string;
  from_account_id: string;
  to_account_id: string | null;
  category?: { name?: string | null } | null;
  from_account?: { name?: string | null } | null;
  to_account?: { name?: string | null } | null;
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The last `count` month keys (YYYY-MM) ending with the month of `todayIso`, oldest first. */
export function lastMonthKeys(count: number, todayIso: string): string[] {
  const [year, month] = todayIso.split("-").map(Number) as [number, number];
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(year, month - 1 - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

/** "2026-12" → "Dec"; with `withYear`, "Dec 2026". */
export function monthLabel(key: string, withYear = false): string {
  const [year, month] = key.split("-");
  const short = MONTH_SHORT[Number(month) - 1] ?? key;
  return withYear ? `${short} ${year}` : short;
}

/** First day of the month after `todayIso`, used as an exclusive upper bound for range queries. */
export function nextMonthStart(todayIso: string): string {
  const [year, month] = todayIso.split("-").map(Number) as [number, number];
  const d = new Date(year, month, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function categoryName(t: ReportTransaction): string {
  return t.category?.name ?? "Uncategorised";
}

export interface TrendMonth {
  key: string;
  total: number;
  byCategory: Map<string, number>;
}

/** Operational expense per month and category; capital transfers (SIPs etc.) are excluded like web. */
export function spendingTrend(transactions: ReportTransaction[], monthKeys: string[]): { months: TrendMonth[]; categories: Array<{ name: string; total: number }> } {
  const months = monthKeys.map((key): TrendMonth => ({ key, total: 0, byCategory: new Map() }));
  const index = new Map(monthKeys.map((key, i) => [key, i]));
  const categoryTotals = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== "Expense" || !isOperationalTransaction(t)) continue;
    const month = months[index.get(t.date.slice(0, 7)) ?? -1];
    if (!month) continue;
    const name = categoryName(t);
    month.total += t.amount;
    month.byCategory.set(name, (month.byCategory.get(name) ?? 0) + t.amount);
    categoryTotals.set(name, (categoryTotals.get(name) ?? 0) + t.amount);
  }
  const categories = [...categoryTotals].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
  return { months, categories };
}

export interface AccountFlowRow {
  id: string;
  name: string;
  in: number;
  out: number;
  net: number;
}

/** Money in and out per account; transfers count out of the source and into the destination. */
export function accountFlow(transactions: ReportTransaction[]): AccountFlowRow[] {
  const byAccount = new Map<string, AccountFlowRow>();
  const ensure = (id: string, name: string | null | undefined) => {
    let row = byAccount.get(id);
    if (!row) {
      row = { id, name: name ?? "Deleted account", in: 0, out: 0, net: 0 };
      byAccount.set(id, row);
    }
    return row;
  };
  for (const t of transactions) {
    const from = ensure(t.from_account_id, t.from_account?.name);
    if (t.type === "Income") from.in += t.amount;
    else from.out += t.amount;
    if (t.type === "Transfer" && t.to_account_id) ensure(t.to_account_id, t.to_account?.name).in += t.amount;
  }
  return [...byAccount.values()].map((row) => ({ ...row, net: row.in - row.out })).sort((a, b) => b.in + b.out - (a.in + a.out));
}

export interface YearReview {
  months: Array<{ key: string; income: number; expense: number }>;
  income: number;
  expense: number;
  biggestMonth: { key: string; expense: number } | null;
  topCategory: { name: string; total: number } | null;
}

export function yearReview(transactions: ReportTransaction[], year: number): YearReview {
  const months = MONTH_SHORT.map((_, i) => ({ key: `${year}-${String(i + 1).padStart(2, "0")}`, income: 0, expense: 0 }));
  const categoryTotals = new Map<string, number>();
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    if (!isOperationalTransaction(t) || !t.date.startsWith(String(year))) continue;
    const bucket = months[Number(t.date.slice(5, 7)) - 1];
    if (!bucket) continue;
    if (t.type === "Income") {
      bucket.income += t.amount;
      income += t.amount;
    }
    if (t.type === "Expense") {
      bucket.expense += t.amount;
      expense += t.amount;
      categoryTotals.set(categoryName(t), (categoryTotals.get(categoryName(t)) ?? 0) + t.amount);
    }
  }
  const biggest = months.reduce<{ key: string; expense: number } | null>((best, m) => (m.expense > (best?.expense ?? 0) ? { key: m.key, expense: m.expense } : best), null);
  const top = [...categoryTotals].sort((a, b) => b[1] - a[1])[0];
  return { months, income, expense, biggestMonth: biggest, topCategory: top ? { name: top[0], total: top[1] } : null };
}

/** Savings rate in percent; 0 when there is no income, so it never shows NaN or ±Infinity. */
export function savingsRate(income: number, expense: number): number {
  if (income <= 0) return 0;
  return ((income - expense) / income) * 100;
}

export function formatPct(value: number, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  return `${rounded === 0 ? 0 : rounded}%`;
}

/** "2026-12-28" → "28 Dec 2026", read from the string so the day never shifts with timezone. */
export function formatShortDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  const short = MONTH_SHORT[Number(month) - 1];
  if (!year || !short || !day) return iso;
  return `${Number(day)} ${short} ${year}`;
}
