import { useMemo } from "react";
import { router } from "expo-router";
import { formatMonth } from "@repo/shared/utils";
import { useMonthlyOverview } from "@/hooks/useTransactions";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { RingBreakdown } from "@/components/dashboard/RingBreakdown";
import { ReportCard, ReportHero, ReportList, ReportScaffold, ReportSectionTitle } from "@/components/reports/ReportKit";
import { DEFAULT_TOP_CATEGORIES, categorySegments, chartPalette } from "@/lib/chartPalette";
import { formatPct, monthLabel } from "@/lib/cashflowReports";
import { useTheme } from "@/theme/ThemeProvider";

export default function CategoryBreakdownReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const month = formatMonth(new Date());
  const monthName = monthLabel(month, true);
  const { categoryBreakdown, expense, isLoading, error } = useMonthlyOverview(month);
  const sorted = useMemo(() => [...categoryBreakdown].filter((c) => c.value > 0).sort((a, b) => b.value - a.value), [categoryBreakdown]);
  const palette = chartPalette(theme, Math.min(sorted.length, DEFAULT_TOP_CATEGORIES));
  const segments = categorySegments(sorted, theme);
  const top = sorted[0];

  const sheets = useMemo(
    () => [
      {
        name: "Category breakdown",
        headers: ["Category", "Amount (INR)", "Share"],
        rows: sorted.map((c) => ({ Category: c.name, "Amount (INR)": c.value, Share: formatPct(expense > 0 ? (c.value / expense) * 100 : 0) })),
      },
    ],
    [sorted, expense]
  );

  return (
    <ReportScaffold
      title="Category breakdown"
      scope={`Expense by category for ${monthName}.`}
      exportTitle={`Category breakdown ${monthName}`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      isEmpty={sorted.length === 0}
      emptyTitle={`No expenses in ${monthName}`}
      emptyDescription="Categorised expenses for this month show up here."
      emptyAction={{ label: "Add expense", onPress: () => router.push("/transactions") }}
    >
      <ReportHero
        eyebrow={monthName}
        value={money(expense)}
        caption={top ? `Total spent · ${top.name} is the largest at ${formatPct((top.value / expense) * 100, 0)}` : "Total spent"}
        stats={[
          { label: "Categories", value: String(sorted.length) },
          { label: "Largest", value: top ? money(top.value, true) : "—" },
          { label: "Average", value: money(expense / Math.max(1, sorted.length), true) },
        ]}
      />
      <ReportCard title="Share of spend">
        <RingBreakdown segments={segments} center={<AppText variant="monoSm">{money(expense, true)}</AppText>} />
      </ReportCard>
      <ReportSectionTitle>{`All categories (${sorted.length})`}</ReportSectionTitle>
      <ReportList
        rows={sorted.map((c, i) => ({
          key: c.name,
          label: c.name,
          value: money(c.value),
          valueDetail: formatPct((c.value / expense) * 100),
          progress: c.value / (top?.value ?? 1),
          progressColor: palette[i] ?? theme.outline,
        }))}
      />
    </ReportScaffold>
  );
}
