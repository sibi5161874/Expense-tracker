import {
  calculateAccountBalances,
  calculateBudgetStatus,
  convertToBaseCurrency,
  getCurrencySymbol,
  type BudgetStatus,
  type FxRates,
} from "@repo/shared/logic";

export const ACCOUNT_TYPE_PRESETS = ["Bank", "Card", "Cash", "Wallet", "Savings", "Trading"] as const;

export interface AccountLike {
  id: string;
  name: string;
  type: string;
  currency: string;
  opening_balance: number;
  is_active: boolean;
}

export interface TransactionLike {
  type: "Income" | "Expense" | "Transfer";
  amount: number;
  from_account_id: string;
  to_account_id: string | null;
  category_id?: string | null;
  date?: string;
}

export interface AccountRow {
  account: AccountLike;
  balance: number;
  /** null when the account is foreign and no FX rate is available. */
  balanceInr: number | null;
  currencySymbol: string;
}

export interface AccountSummary {
  rows: AccountRow[];
  totalInr: number;
  activeCount: number;
  /** Currencies left out of totalInr because their rate is missing. */
  unconverted: string[];
}

/** Active accounts first, then by name, each with its running balance and an INR value. */
export function summarizeAccounts(accounts: AccountLike[], transactions: TransactionLike[], rates: FxRates): AccountSummary {
  const balances = new Map(calculateAccountBalances(accounts, transactions).map((b) => [b.accountId, b.balance]));
  const unconverted = new Set<string>();
  let totalInr = 0;

  const rows = accounts
    .map((account): AccountRow => {
      const balance = balances.get(account.id) ?? account.opening_balance;
      const balanceInr = convertToBaseCurrency(balance, account.currency, rates);
      if (account.is_active) {
        if (balanceInr === null) unconverted.add(account.currency);
        else totalInr += balanceInr;
      }
      return { account, balance, balanceInr, currencySymbol: getCurrencySymbol(account.currency) };
    })
    .sort((a, b) => Number(b.account.is_active) - Number(a.account.is_active) || a.account.name.localeCompare(b.account.name));

  return { rows, totalInr, activeCount: accounts.filter((a) => a.is_active).length, unconverted: [...unconverted] };
}

/** Plain grouped number in the account's own currency, e.g. "$1,420" or "-₹18,450". */
export function formatInCurrency(value: number, currency: string): string {
  const symbol = getCurrencySymbol(currency);
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const digits = Math.abs(value).toLocaleString(locale, { maximumFractionDigits: 2 });
  const spacer = symbol.length > 2 ? " " : "";
  return `${value < 0 ? "-" : ""}${symbol}${spacer}${digits}`;
}

export interface BudgetRow {
  id: string;
  categoryId: string;
  categoryName: string;
  limit: number;
  spent: number;
  /** 0–1, capped so a progress bar never overflows. */
  progress: number;
  status: BudgetStatus;
}

/** Expense spent per category this month against each limit, most-used first. */
export function buildBudgetRows(
  limits: Array<{ id: string; category_id: string; monthly_limit: number }>,
  categories: Array<{ id: string; name: string }>,
  monthTransactions: TransactionLike[]
): BudgetRow[] {
  const spentByCategory = new Map<string, number>();
  for (const t of monthTransactions) {
    if (t.type !== "Expense" || !t.category_id) continue;
    spentByCategory.set(t.category_id, (spentByCategory.get(t.category_id) ?? 0) + t.amount);
  }
  const nameById = new Map(categories.map((c) => [c.id, c.name]));

  return limits
    .map((limit) => {
      const spent = spentByCategory.get(limit.category_id) ?? 0;
      return {
        id: limit.id,
        categoryId: limit.category_id,
        categoryName: nameById.get(limit.category_id) ?? "Deleted category",
        limit: limit.monthly_limit,
        spent,
        progress: limit.monthly_limit > 0 ? Math.min(1, spent / limit.monthly_limit) : 0,
        status: calculateBudgetStatus(spent, limit.monthly_limit),
      };
    })
    .sort((a, b) => b.progress - a.progress || a.categoryName.localeCompare(b.categoryName));
}

/** First and last day of the month containing `todayIso`, as YYYY-MM-DD. */
export function monthBounds(todayIso: string): { from: string; to: string } {
  const [year, month] = todayIso.split("-").map(Number) as [number, number];
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, "0");
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(lastDay).padStart(2, "0")}` };
}
