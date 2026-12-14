import { useMemo } from "react";
import { router } from "expo-router";
import { useBudgetLimits } from "@/hooks/useBudgetLimits";
import { useCategories } from "@/hooks/useCategories";
import { useTransactionsInRange } from "@/hooks/useReportsData";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, type Tone } from "@/components/reports/ReportKit";
import { buildBudgetRows, monthBounds, type BudgetRow } from "@/lib/configView";
import { formatPct, monthLabel } from "@/lib/cashflowReports";
import { isoDaysAgo } from "@/lib/transactionSheet";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const STATUS_TONE: Record<BudgetRow["status"], Tone> = { ok: "default", warning: "warning", over: "negative" };
const STATUS_LABEL: Record<BudgetRow["status"], string> = { ok: "On track", warning: "Near limit", over: "Over limit" };

function statusColor(status: BudgetRow["status"], theme: ResolvedTheme): string {
  const colors: Record<BudgetRow["status"], string> = { ok: theme.primary, warning: theme.warning, over: theme.destructive };
  return colors[status];
}

export default function BudgetVsActualReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const today = isoDaysAgo(0);
  const month = monthBounds(today);
  const monthName = monthLabel(today.slice(0, 7), true);
  const limits = useBudgetLimits();
  const categories = useCategories();
  const transactions = useTransactionsInRange(month.from, month.to);

  const rows = useMemo(
    () => buildBudgetRows(limits.data ?? [], categories.data ?? [], transactions.data ?? []),
    [limits.data, categories.data, transactions.data]
  );
  const totalLimit = rows.reduce((sum, r) => sum + r.limit, 0);
  const totalSpent = rows.reduce((sum, r) => sum + r.spent, 0);
  const usedPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;
  const overCount = rows.filter((r) => r.status === "over").length;

  const sheets = useMemo(
    () => [
      {
        name: "Budget vs actual",
        headers: ["Category", "Monthly limit (INR)", "Spent (INR)", "Used", "Status"],
        rows: rows.map((r) => ({
          Category: r.categoryName,
          "Monthly limit (INR)": r.limit,
          "Spent (INR)": r.spent,
          Used: formatPct(r.limit > 0 ? (r.spent / r.limit) * 100 : 0),
          Status: STATUS_LABEL[r.status],
        })),
      },
    ],
    [rows]
  );

  return (
    <ReportScaffold
      title="Budget vs actual"
      scope={`Spending in ${monthName} against each monthly limit.`}
      exportTitle={`Budget vs actual ${monthName}`}
      sheets={sheets}
      isLoading={limits.isLoading || categories.isLoading || transactions.isLoading}
      error={limits.error ?? categories.error ?? transactions.error}
      onRefresh={() => {
        void limits.refetch();
        void transactions.refetch();
      }}
      isEmpty={rows.length === 0}
      emptyTitle="No budget limits set"
      emptyDescription="Set a monthly limit for a category to compare it with what you spend."
      emptyAction={{ label: "Set a limit", onPress: () => router.push({ pathname: "/config", params: { tab: "budgets" } }) }}
    >
      <ReportHero
        eyebrow={monthName}
        value={`${formatPct(usedPct, 0)} used`}
        caption={`${money(totalSpent)} of ${money(totalLimit)} across ${rows.length} limits`}
        stats={[
          { label: "Left", value: money(Math.max(0, totalLimit - totalSpent), true), tone: "positive" },
          { label: "Over limit", value: String(overCount), tone: overCount > 0 ? "negative" : "default" },
          { label: "Limits", value: String(rows.length) },
        ]}
      />
      <ReportList
        rows={rows.map((r) => ({
          key: r.id,
          label: r.categoryName,
          detail: `${STATUS_LABEL[r.status]} · ${money(r.spent)} of ${money(r.limit)}`,
          value: formatPct(r.limit > 0 ? (r.spent / r.limit) * 100 : 0, 0),
          valueTone: STATUS_TONE[r.status],
          progress: r.progress,
          progressColor: statusColor(r.status, theme),
        }))}
      />
    </ReportScaffold>
  );
}
