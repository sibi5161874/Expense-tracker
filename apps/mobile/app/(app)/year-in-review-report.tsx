import { useMemo } from "react";
import { router } from "expo-router";
import { useTransactionsInRange, yearRange } from "@/hooks/useReportsData";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { CashFlowBars, CashFlowLegend } from "@/components/dashboard/CashFlowBars";
import { ReportCard, ReportHero, ReportList, ReportScaffold, ReportSectionTitle, signTone } from "@/components/reports/ReportKit";
import { formatPct, monthLabel, savingsRate, yearReview } from "@/lib/cashflowReports";

export default function YearInReviewReportScreen() {
  const money = useMoneyFormatter();
  const year = new Date().getFullYear();
  const { from, to } = yearRange(year);
  const { data, isLoading, error, refetch } = useTransactionsInRange(from, to);
  const review = useMemo(() => yearReview(data ?? [], year), [data, year]);
  const net = review.income - review.expense;
  const rate = savingsRate(review.income, review.expense);
  const activeMonths = review.months.filter((m) => m.income > 0 || m.expense > 0);

  const sheets = useMemo(
    () => [
      {
        name: `Year in review ${year}`,
        headers: ["Month", "Income (INR)", "Expense (INR)", "Net savings (INR)"],
        rows: review.months.map((m) => ({ Month: monthLabel(m.key, true), "Income (INR)": m.income, "Expense (INR)": m.expense, "Net savings (INR)": m.income - m.expense })),
      },
    ],
    [review, year]
  );

  return (
    <ReportScaffold
      title="Year in review"
      scope={`January to December ${year}, operational income and expense only.`}
      exportTitle={`Year in review ${year}`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={activeMonths.length === 0}
      emptyTitle={`Nothing logged in ${year}`}
      emptyDescription="Your yearly totals, biggest month and top category appear once you log transactions."
      emptyAction={{ label: "Add transaction", onPress: () => router.push("/transactions") }}
    >
      <ReportHero
        eyebrow={String(year)}
        value={money(net)}
        caption={`Saved this year · ${formatPct(rate)} of income`}
        stats={[
          { label: "Income", value: money(review.income, true), tone: "positive" },
          { label: "Expense", value: money(review.expense, true), tone: "negative" },
          { label: "Savings rate", value: formatPct(rate), tone: signTone(rate) },
        ]}
      />
      <ReportCard title="Month by month">
        <CashFlowBars data={review.months.map((m) => ({ label: monthLabel(m.key).slice(0, 1), income: m.income, expense: m.expense }))} />
        <CashFlowLegend />
      </ReportCard>
      <ReportSectionTitle>Highlights</ReportSectionTitle>
      <ReportList
        rows={[
          {
            key: "biggest",
            label: "Biggest spending month",
            detail: review.biggestMonth ? monthLabel(review.biggestMonth.key, true) : "No expenses yet",
            value: review.biggestMonth ? money(review.biggestMonth.expense) : "—",
          },
          {
            key: "category",
            label: "Top category",
            detail: review.topCategory?.name ?? "No expenses yet",
            value: review.topCategory ? money(review.topCategory.total) : "—",
            valueDetail: review.topCategory && review.expense > 0 ? formatPct((review.topCategory.total / review.expense) * 100) : undefined,
          },
          {
            key: "average",
            label: "Average monthly spend",
            detail: `Across ${activeMonths.length} ${activeMonths.length === 1 ? "month" : "months"} with activity`,
            value: money(review.expense / Math.max(1, activeMonths.length)),
          },
        ]}
      />
    </ReportScaffold>
  );
}
