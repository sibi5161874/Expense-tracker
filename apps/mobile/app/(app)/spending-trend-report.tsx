import { useMemo } from "react";
import { router } from "expo-router";
import { useTransactionsInRange } from "@/hooks/useReportsData";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportCard, ReportHero, ReportList, ReportScaffold, ReportSectionTitle, type Tone } from "@/components/reports/ReportKit";
import { CashFlowBars } from "@/components/dashboard/CashFlowBars";
import { formatPct, lastMonthKeys, monthLabel, nextMonthStart, spendingTrend } from "@/lib/cashflowReports";
import { isoDaysAgo } from "@/lib/transactionSheet";

const MONTHS_BACK = 6;

function changeTone(change: number): Tone {
  if (change > 0) return "negative";
  if (change < 0) return "positive";
  return "default";
}

export default function SpendingTrendReportScreen() {
  const money = useMoneyFormatter();
  const today = isoDaysAgo(0);
  const keys = lastMonthKeys(MONTHS_BACK, today);
  const { data, isLoading, error, refetch } = useTransactionsInRange(`${keys[0]}-01`, nextMonthStart(today));
  const trend = useMemo(() => spendingTrend(data ?? [], keys), [data, keys.join()]);

  const total = trend.months.reduce((sum, m) => sum + m.total, 0);
  const average = total / MONTHS_BACK;
  const current = trend.months[trend.months.length - 1]?.total ?? 0;
  const previous = trend.months[trend.months.length - 2]?.total ?? 0;
  const change = previous > 0 ? ((current - previous) / previous) * 100 : 0;
  const range = `${monthLabel(keys[0]!, true)} – ${monthLabel(keys[keys.length - 1]!, true)}`;

  const sheets = useMemo(
    () => [
      {
        name: "Spending trend",
        headers: ["Month", "Category", "Amount (INR)"],
        rows: trend.months.flatMap((m) => [...m.byCategory].map(([category, amount]) => ({ Month: monthLabel(m.key, true), Category: category, "Amount (INR)": amount }))),
      },
    ],
    [trend]
  );

  return (
    <ReportScaffold
      title="Spending trend"
      scope={`Operational expense over the last ${MONTHS_BACK} months, ${range}.`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={total === 0}
      emptyTitle="No expenses in the last 6 months"
      emptyDescription="Log expenses and the month-by-month trend appears here."
      emptyAction={{ label: "Add expense", onPress: () => router.push("/transactions") }}
    >
      <ReportHero
        eyebrow={`${MONTHS_BACK}-month average`}
        value={money(average)}
        caption={previous > 0 ? `${monthLabel(keys[keys.length - 1]!)} is ${formatPct(Math.abs(change), 0)} ${change >= 0 ? "above" : "below"} ${monthLabel(keys[keys.length - 2]!)}` : "Average monthly spend"}
        stats={[
          { label: "This month", value: money(current, true) },
          { label: "Change", value: previous > 0 ? `${change > 0 ? "+" : ""}${formatPct(change, 0)}` : "—", tone: changeTone(change) },
          { label: `${MONTHS_BACK}-month total`, value: money(total, true) },
        ]}
      />
      <ReportCard title="Expense by month">
        <CashFlowBars data={trend.months.map((m) => ({ label: monthLabel(m.key), income: 0, expense: m.total }))} />
      </ReportCard>
      <ReportSectionTitle>Top categories</ReportSectionTitle>
      <ReportList
        rows={trend.categories.slice(0, 8).map((c) => ({
          key: c.name,
          label: c.name,
          detail: `${money(c.total / MONTHS_BACK)} a month on average`,
          value: money(c.total),
          valueDetail: formatPct((c.total / total) * 100),
          progress: c.total / (trend.categories[0]?.total ?? 1),
        }))}
      />
    </ReportScaffold>
  );
}
