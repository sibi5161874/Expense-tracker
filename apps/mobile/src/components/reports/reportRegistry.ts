export type ReportHref =
  | "/overall-report"
  | "/net-worth-report"
  | "/category-breakdown-report"
  | "/monthly-summary-report"
  | "/budget-vs-actual-report"
  | "/spending-trend-report"
  | "/account-flow-report"
  | "/year-in-review-report"
  | "/asset-allocation-report"
  | "/dividend-income-report"
  | "/best-worst-performers-report"
  | "/capital-gains-report"
  | "/charges-and-fees-report"
  | "/xirr-report"
  | "/cashbook-net-position-report"
  | "/asset-maturity-calendar-report"
  | "/goal-progress-report";

export interface ReportLink {
  href: ReportHref;
  title: string;
  /** Chip label in the report switcher. */
  short: string;
  description: string;
}

export interface ReportSection {
  title: string;
  reports: ReportLink[];
}

/** Every mobile report, grouped as on the Stitch reports hub. Mirrors apps/web/src/components/reports/. */
export const REPORT_SECTIONS: ReportSection[] = [
  {
    title: "Spending & cashflow",
    reports: [
      { href: "/net-worth-report", title: "Net worth", short: "Net worth", description: "Assets, portfolio and liabilities today" },
      { href: "/category-breakdown-report", title: "Category breakdown", short: "Category", description: "Where this month's money went" },
      { href: "/monthly-summary-report", title: "Monthly summary", short: "Monthly", description: "Income, expense and savings this month" },
      { href: "/budget-vs-actual-report", title: "Budget vs actual", short: "Budget", description: "Spend against each monthly limit" },
      { href: "/spending-trend-report", title: "Spending trend", short: "Trend", description: "Top categories over 6 months" },
      { href: "/account-flow-report", title: "Account flow", short: "Accounts", description: "Money in and out per account" },
      { href: "/year-in-review-report", title: "Year in review", short: "Year", description: "This year's totals and biggest month" },
    ],
  },
  {
    title: "Investments & tax",
    reports: [
      { href: "/asset-allocation-report", title: "Asset allocation", short: "Allocation", description: "Portfolio split by asset type" },
      { href: "/dividend-income-report", title: "Dividend income", short: "Dividends", description: "Dividends received by holding" },
      { href: "/best-worst-performers-report", title: "Best & worst performers", short: "Performers", description: "Holdings ranked by return" },
      { href: "/xirr-report", title: "XIRR returns", short: "XIRR", description: "Annualised return on your cashflows" },
      { href: "/capital-gains-report", title: "Capital gains", short: "Capital gains", description: "STCG and LTCG by financial year" },
      { href: "/charges-and-fees-report", title: "Charges & fees", short: "Charges", description: "Brokerage, STT and taxes paid" },
    ],
  },
  {
    title: "Wealth & goals",
    reports: [
      { href: "/cashbook-net-position-report", title: "Cashbook net position", short: "Cashbook", description: "Who owes you and whom you owe" },
      { href: "/asset-maturity-calendar-report", title: "Asset maturity calendar", short: "Maturities", description: "FDs, RDs and policies by date" },
      { href: "/goal-progress-report", title: "Goal progress", short: "Goals", description: "Saved against target for each goal" },
    ],
  },
];

export const REPORT_COUNT = REPORT_SECTIONS.reduce((sum, section) => sum + section.reports.length, 0);

export const REPORT_SWITCHER: Array<{ href: ReportHref; short: string }> = [
  { href: "/overall-report", short: "Overall" },
  ...REPORT_SECTIONS.flatMap((section) => section.reports.map(({ href, short }) => ({ href, short }))),
];
