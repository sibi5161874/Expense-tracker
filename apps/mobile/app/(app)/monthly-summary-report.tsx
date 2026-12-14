import { useMemo } from "react";
import { router } from "expo-router";
import { formatMonth } from "@repo/shared/utils";
import { useMonthlyOverview } from "@/hooks/useTransactions";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { RingBreakdown } from "@/components/dashboard/RingBreakdown";
import { ReportCard, ReportHero, ReportScaffold, signTone } from "@/components/reports/ReportKit";
import { categorySegments, chartPalette } from "@/lib/chartPalette";
import { formatPct, monthLabel, savingsRate } from "@/lib/cashflowReports";
import { useTheme } from "@/theme/ThemeProvider";

export default function MonthlySummaryReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const month = formatMonth(new Date());
  const monthName = monthLabel(month, true);
  const { income, expense, netSavings, categoryBreakdown, isLoading, error } = useMonthlyOverview(month);
  const rate = savingsRate(income, expense);
  const segments = categorySegments(categoryBreakdown, chartPalette(theme));

  const sheets = useMemo(
    () => [
      {
        name: "Monthly summary",
        headers: ["Metric", "Value"],
        rows: [
          { Metric: "Month", Value: monthName },
          { Metric: "Income (INR)", Value: income },
          { Metric: "Expense (INR)", Value: expense },
          { Metric: "Net savings (INR)", Value: netSavings },
          { Metric: "Savings rate", Value: formatPct(rate) },
        ],
      },
    ],
    [monthName, income, expense, netSavings, rate]
  );

  return (
    <ReportScaffold
      title="Monthly summary"
      scope={`Operational income and expense for ${monthName}. Investment and cashbook mirrors are left out.`}
      exportTitle={`Monthly summary ${monthName}`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      isEmpty={income === 0 && expense === 0}
      emptyTitle={`Nothing logged in ${monthName}`}
      emptyDescription="Add income or an expense for this month and the summary fills in."
      emptyAction={{ label: "Add transaction", onPress: () => router.push("/transactions") }}
    >
      <ReportHero
        eyebrow={monthName}
        value={money(netSavings)}
        caption={income > 0 ? `Net savings · ${formatPct(rate)} of income kept` : "Net savings · no income logged yet"}
        stats={[
          { label: "Income", value: money(income, true), tone: "positive" },
          { label: "Expense", value: money(expense, true), tone: "negative" },
          { label: "Savings rate", value: formatPct(rate), tone: signTone(rate) },
        ]}
      />
      {segments.length > 0 ? (
        <ReportCard title="Where it went">
          <RingBreakdown segments={segments} center={<AppText variant="monoSm">{money(expense, true)}</AppText>} />
        </ReportCard>
      ) : null}
    </ReportScaffold>
  );
}
