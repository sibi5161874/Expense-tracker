import { useMemo } from "react";
import { router } from "expo-router";
import { getFinancialYear, summarizeHoldings } from "@repo/shared/logic";
import { formatMonth } from "@repo/shared/utils";
import { useMonthlyOverview } from "@/hooks/useTransactions";
import { useNetWorth } from "@/hooks/useNetWorth";
import { usePortfolioHoldings } from "@/hooks/usePortfolioHoldings";
import { useBudgetLimits } from "@/hooks/useBudgetLimits";
import { useCategories } from "@/hooks/useCategories";
import { useTransactionsInRange } from "@/hooks/useReportsData";
import { useGoals } from "@/hooks/useGoals";
import { useAllCashbook } from "@/hooks/useCashbook";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { REPORT_SECTIONS, type ReportHref } from "@/components/reports/reportRegistry";
import { ReportHero, ReportList, ReportScaffold, ReportSectionTitle, signTone } from "@/components/reports/ReportKit";
import { buildBudgetRows, monthBounds } from "@/lib/configView";
import { buildCashbookPeople, cashbookTotals } from "@/lib/cashbookPeople";
import { formatPct, monthLabel, savingsRate } from "@/lib/cashflowReports";
import { formatSignedPct } from "@/lib/portfolioView";
import { isoDaysAgo } from "@/lib/transactionSheet";

export default function OverallReportScreen() {
  const money = useMoneyFormatter();
  const today = isoDaysAgo(0);
  const month = formatMonth(new Date());
  const monthName = monthLabel(month, true);
  const fy = getFinancialYear(today);
  const bounds = monthBounds(today);

  const overview = useMonthlyOverview(month);
  const netWorth = useNetWorth();
  const portfolio = usePortfolioHoldings();
  const limits = useBudgetLimits();
  const categories = useCategories();
  const monthTxns = useTransactionsInRange(bounds.from, bounds.to);
  const goals = useGoals();
  const cashbook = useAllCashbook();

  const holdingsSummary = useMemo(() => summarizeHoldings(portfolio.holdings), [portfolio.holdings]);
  const budgets = useMemo(() => buildBudgetRows(limits.data ?? [], categories.data ?? [], monthTxns.data ?? []), [limits.data, categories.data, monthTxns.data]);
  const people = useMemo(() => buildCashbookPeople(cashbook.data ?? [], today), [cashbook.data, today]);
  const cash = cashbookTotals(people);

  const rate = savingsRate(overview.income, overview.expense);
  const budgetLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const budgetSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const goalTarget = (goals.data ?? []).reduce((s, g) => s + g.target_amount, 0);
  const goalSaved = (goals.data ?? []).reduce((s, g) => s + Math.min(g.saved_amount, g.target_amount), 0);
  const nw = netWorth.data;

  const stat: Partial<Record<ReportHref, string>> = {
    "/net-worth-report": nw ? money(nw.netWorth, true) : undefined,
    "/category-breakdown-report": money(overview.expense, true),
    "/monthly-summary-report": `${formatPct(rate, 0)} saved`,
    "/budget-vs-actual-report": budgetLimit > 0 ? `${formatPct((budgetSpent / budgetLimit) * 100, 0)} used` : "No limits",
    "/asset-allocation-report": money(holdingsSummary.currentValue, true),
    "/best-worst-performers-report": holdingsSummary.totalInvested > 0 ? formatSignedPct(holdingsSummary.pnlPercentage) : undefined,
    "/cashbook-net-position-report": `${cash.net > 0 ? "+" : ""}${money(cash.net, true)}`,
    "/goal-progress-report": goalTarget > 0 ? `${formatPct((goalSaved / goalTarget) * 100, 0)} funded` : undefined,
  };

  const sheets = useMemo(
    () => [
      {
        name: "Overall summary",
        headers: ["Metric", "Value"],
        rows: [
          { Metric: "Financial year", Value: fy },
          { Metric: "Net worth (INR)", Value: nw?.netWorth ?? 0 },
          { Metric: "Total liabilities (INR)", Value: nw?.liabilitiesTotal ?? 0 },
          { Metric: "Portfolio value (INR)", Value: holdingsSummary.currentValue },
          { Metric: "Portfolio invested (INR)", Value: holdingsSummary.totalInvested },
          { Metric: `Income ${monthName} (INR)`, Value: overview.income },
          { Metric: `Expense ${monthName} (INR)`, Value: overview.expense },
          { Metric: "Savings rate", Value: formatPct(rate) },
          { Metric: "Budget used", Value: budgetLimit > 0 ? formatPct((budgetSpent / budgetLimit) * 100) : "No limits" },
          { Metric: "Goals funded", Value: goalTarget > 0 ? formatPct((goalSaved / goalTarget) * 100) : "No goals" },
          { Metric: "Cashbook receivable (INR)", Value: cash.receivable },
          { Metric: "Cashbook payable (INR)", Value: cash.payable },
        ],
      },
      { name: "Budgets this month", headers: ["Category", "Limit (INR)", "Spent (INR)"], rows: budgets.map((b) => ({ Category: b.categoryName, "Limit (INR)": b.limit, "Spent (INR)": b.spent })) },
      { name: "Holdings", headers: ["Symbol", "Invested (INR)", "Value (INR)", "Return"], rows: portfolio.holdings.filter((h) => h.unitsHeld > 0).map((h) => ({ Symbol: h.symbol, "Invested (INR)": h.investedCost, "Value (INR)": h.currentValue, Return: formatSignedPct(h.returnPct * 100) })) },
    ],
    [fy, nw, holdingsSummary, monthName, overview.income, overview.expense, rate, budgetLimit, budgetSpent, goalTarget, goalSaved, cash, budgets, portfolio.holdings]
  );

  return (
    <ReportScaffold
      title="Overall report"
      scope={`${fy} digest: net worth today, cashflow for ${monthName}, and every report below.`}
      exportTitle={`Overall report ${fy}`}
      exportDescription={`Net worth, cashflow, budgets, goals and holdings as of ${today}`}
      sheets={sheets}
      isLoading={netWorth.isLoading || overview.isLoading || portfolio.isLoading}
      error={netWorth.error ?? overview.error ?? portfolio.error}
      onRefresh={portfolio.refetch}
    >
      <ReportHero
        eyebrow={`${fy} digest`}
        value={money(nw?.netWorth ?? 0)}
        caption="Total net worth today"
        stats={[
          { label: `Saved in ${monthLabel(month)}`, value: money(overview.netSavings, true), tone: signTone(overview.netSavings) },
          { label: "Portfolio", value: money(holdingsSummary.currentValue, true) },
          { label: "Total debt", value: money(nw?.liabilitiesTotal ?? 0, true), tone: (nw?.liabilitiesTotal ?? 0) > 0 ? "negative" : "default" },
        ]}
      />
      {REPORT_SECTIONS.map((section) => (
        <ReportListSection key={section.title} title={section.title} rows={section.reports.map((r) => ({ key: r.href, label: r.title, detail: r.description, value: stat[r.href], onPress: () => router.push(r.href) }))} />
      ))}
    </ReportScaffold>
  );
}

function ReportListSection({ title, rows }: { title: string; rows: Parameters<typeof ReportList>[0]["rows"] }) {
  return (
    <>
      <ReportSectionTitle>{title}</ReportSectionTitle>
      <ReportList rows={rows} />
    </>
  );
}
