import { useMemo } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useBudgetLimits } from "@/hooks/useBudgetLimits";
import { useMonthlyOverview } from "@/hooks/useTransactions";
import { calculateBudgetStatus, type BudgetStatus } from "@repo/shared/logic";
import { formatMonth } from "@repo/shared/utils";
import { AppText } from "@/components/common/AppText";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { EmptyState } from "@/components/common/EmptyState";
import { ProgressBar } from "@/components/common/ProgressBar";
import { DashboardCard } from "@/components/dashboard/DashboardCard";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const STATUS_TEXT: Record<BudgetStatus, string> = {
  ok: "text-on-surface-variant",
  warning: "text-warning",
  over: "text-destructive",
};

function statusFill(status: BudgetStatus, theme: ResolvedTheme): string {
  switch (status) {
    case "over":
      return theme.destructive;
    case "warning":
      return theme.warning;
    default:
      return theme.primary;
  }
}

/** Stitch budget health: the three categories closest to (or past) their limit. */
export function BudgetHealthCard() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const currentMonth = formatMonth(new Date());
  const monthName = new Date().toLocaleDateString("en-IN", { month: "long" });
  const { data: budgetLimits } = useBudgetLimits();
  const { categoryBreakdown } = useMonthlyOverview(currentMonth);

  const rows = useMemo(() => {
    if (!budgetLimits) return [];
    return budgetLimits
      .map((limit) => {
        const actual = categoryBreakdown.find((c) => c.name === limit.category?.name)?.value ?? 0;
        return {
          id: limit.id,
          category: limit.category?.name ?? "Uncategorised",
          limit: limit.monthly_limit,
          actual,
          status: calculateBudgetStatus(actual, limit.monthly_limit),
          pct: limit.monthly_limit > 0 ? Math.min((actual / limit.monthly_limit) * 100, 100) : 0,
        };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);
  }, [budgetLimits, categoryBreakdown]);

  return (
    <DashboardCard
      title="Budget health"
      trailing={<AppText variant="labelMd" className="text-on-surface-variant">{monthName}</AppText>}
      onPressTitle={() => router.push("/config")}
    >
      {rows.length === 0 ? (
        <EmptyState
          illustration="budgets"
          variant="plain"
          compact
          primaryAction={{ onPress: () => router.push("/config") }}
        />
      ) : (
        <View className="gap-3.5">
          {rows.map((row) => (
            <View key={row.id} className="gap-1.5">
              <View className="flex-row items-center justify-between gap-2">
                <AppText variant="labelLg" className="flex-1" numberOfLines={1}>
                  {row.category}
                </AppText>
                <AppText variant="monoSm" className={STATUS_TEXT[row.status]}>
                  {money(row.actual)} / {money(row.limit)}
                </AppText>
              </View>
              <ProgressBar
                value={row.pct}
                height={8}
                color={statusFill(row.status, theme)}
                accessibilityLabel={`${row.category} ${Math.round(row.pct)} percent of budget used`}
              />
            </View>
          ))}
        </View>
      )}
    </DashboardCard>
  );
}
