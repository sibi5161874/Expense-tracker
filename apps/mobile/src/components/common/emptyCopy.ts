import type { EmptyIllustrationKind } from "@/components/common/EmptyIllustration";

export interface EmptyCopy {
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel?: string;
}

/** Stitch empty-state copy, one entry per illustration. Screens can override any field. */
export const EMPTY_COPY: Record<EmptyIllustrationKind, EmptyCopy> = {
  bankAccounts: {
    title: "No bank accounts yet",
    description: "Add your first bank account, wallet, or card to start tracking balances and transactions.",
    primaryLabel: "Create bank account",
    secondaryLabel: "Import statement",
  },
  transactions: {
    title: "No transactions yet",
    description: "Log an expense, income, or transfer manually, or import your bank statement.",
    primaryLabel: "Add transaction",
    secondaryLabel: "Import CSV / Excel",
  },
  searchEmpty: {
    title: "No matching entries",
    description: "Try adjusting your date range, account filter, or search keywords.",
    primaryLabel: "Clear all filters",
  },
  portfolio: {
    title: "Your portfolio is empty",
    description: "Log your stock, mutual fund, or ETF trades to track live value, P&L, and XIRR.",
    primaryLabel: "Add investment",
    secondaryLabel: "Import broker tradebook",
  },
  investmentLog: {
    title: "No trades logged yet",
    description: "Record BUY, SELL, SIP, or DIVIDEND entries to build your investment history.",
    primaryLabel: "Log trade",
  },
  assets: {
    title: "No fixed deposits yet",
    description: "Track maturity dates, interest rates, and current valuation in one place.",
    primaryLabel: "Add fixed deposit",
  },
  goals: {
    title: "No financial goals yet",
    description: "Set a target amount and date to see how much monthly SIP you need to stay on track.",
    primaryLabel: "Create goal",
  },
  cashbook: {
    title: "No cashbook entries",
    description: "Keep track of money you've lent to friends or borrowed informally, with due dates.",
    primaryLabel: "Add entry",
  },
  insurance: {
    title: "No insurance policies",
    description: "Store term life, health, or vehicle policies to track premiums and renewal dates.",
    primaryLabel: "Add policy",
  },
  budgets: {
    title: "No monthly budgets set",
    description: "Set spending limits per category to monitor budget health on your dashboard.",
    primaryLabel: "Set first budget",
  },
  categories: {
    title: "No categories found",
    description: "Create custom income or expense categories to organize your cashflow.",
    primaryLabel: "Create category",
  },
  reports: {
    title: "Not enough data for this period",
    description: "There are no recorded entries in the selected date range to generate this chart.",
    primaryLabel: "Change date range",
    secondaryLabel: "Add entry",
  },
  recurring: {
    title: "No recurring transactions",
    description: "Automate monthly rent, salary, SIPs, or subscriptions so they log automatically.",
    primaryLabel: "Add recurring rule",
  },
  offline: {
    title: "You're offline",
    description: "Cached balances are still available. Changes will sync once you reconnect.",
    primaryLabel: "Retry connection",
  },
};
