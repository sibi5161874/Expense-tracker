import { useMemo, type ReactNode } from "react";
import { ScrollView, View, ActivityIndicator, Pressable, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  TrendingUp,
  ArrowDownRight,
  ArrowUpRight,
  Wallet,
  Sparkles,
  ArrowRight,
  ChevronRight,
  ReceiptText,
} from "lucide-react-native";
import { useMonthlyOverview, useTransactions } from "@/hooks/useTransactions";
import { useMonthlyTrend } from "@/hooks/useMonthlyTrend";
import { useNetWorth } from "@/hooks/useNetWorth";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useHoldings } from "@/hooks/useHoldings";
import { useGoals } from "@/hooks/useGoals";
import { useCashbook } from "@/hooks/useCashbook";
import { formatMonth, formatINR } from "@repo/shared/utils";
import { groupInvestmentsBySymbol, getFinancialYear } from "@repo/shared/logic";

import { AppText } from "@/components/common/AppText";
import { Card } from "@/components/common/Card";
import { NetWorthHero } from "@/components/dashboard/NetWorthHero";
import { KpiGrid, type KpiStatItem } from "@/components/dashboard/KpiGrid";
import { FinancialEssentialsCard } from "@/components/dashboard/FinancialEssentialsCard";
import { GoalsProgressCard } from "@/components/dashboard/GoalsProgressCard";
import { CashFlowBars } from "@/components/dashboard/CashFlowBars";
import { RecentActivityList, type RecentActivityItem } from "@/components/dashboard/RecentActivityList";
import { QuickAddInput } from "@/components/dashboard/QuickAddInput";
import { AppHeader } from "@/components/common/AppHeader";
import { HistoricalNetWorthChart } from "@/components/dashboard/HistoricalNetWorthChart";
import { BudgetHealthCard } from "@/components/dashboard/BudgetHealthCard";
import { DonutChart } from "@/components/charts/DonutChart";
import { useTheme } from "@/theme/ThemeProvider";
import { WEB_APP_URL } from "@/lib/webApi";

function getSavingsRateTone(rate: number): "success" | "warning" | "destructive" {
  if (rate >= 20) return "success";
  if (rate > 0) return "warning";
  return "destructive";
}

/**
 * Awwwards-Craft Dashboard Screen.
 * High-contrast slate obsidian surfaces, tactile interactions,
 * strict tabular numbers, and rich financial telemetry.
 */
export default function DashboardScreen() {
  const { theme } = useTheme();
  const currentMonth = formatMonth(new Date());

  const {
    income: monthlyIncome,
    expense: monthlyExpense,
    netSavings,
    savingsRate,
    categoryBreakdown,
    isLoading: overviewLoading,
    error: overviewError,
  } = useMonthlyOverview(currentMonth);

  const { data: trend } = useMonthlyTrend(6);
  const { data: recentTransactions } = useTransactions({ page: 0 });
  const { data: netWorth, isLoading: netWorthLoading, error: netWorthError } = useNetWorth();
  const { data: allInvestments } = useAllInvestmentLog();
  const { data: holdingRows } = useHoldings();
  const { data: goals } = useGoals();
  const { summary: cashbookSummary } = useCashbook();

  const livePriceOverrides = useMemo(
    () => Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price])),
    [holdingRows]
  );
  const holdings = useMemo(
    () => (allInvestments ? groupInvestmentsBySymbol(allInvestments, livePriceOverrides) : []),
    [allInvestments, livePriceOverrides]
  );

  const currentFY = useMemo(() => getFinancialYear(new Date().toISOString().slice(0, 10)), []);
  const feesThisFY = useMemo(() => {
    if (!allInvestments) return 0;
    return allInvestments
      .filter((inv) => getFinancialYear(inv.date) === currentFY)
      .reduce((sum, inv) => sum + (inv.fees ?? 0), 0);
  }, [allInvestments, currentFY]);

  const isLoading = overviewLoading || netWorthLoading;
  const error = overviewError || netWorthError;

  const handleHeroItemPress = (key: string) => {
    const routes: Record<string, "/assets" | "/portfolio"> = {
      assets: "/assets",
      portfolioValue: "/portfolio",
      liabilitiesTotal: "/assets",
    };
    const route = routes[key];
    if (route) router.push(route);
  };

  const kpiItems: KpiStatItem[] = [
    {
      label: "Income",
      icon: ArrowUpRight,
      tone: "success",
      value: monthlyIncome,
      onPress: () => router.push("/transactions"),
    },
    {
      label: "Expense",
      icon: ArrowDownRight,
      tone: "destructive",
      value: monthlyExpense,
      onPress: () => router.push("/transactions"),
    },
    {
      label: "Net savings",
      icon: Wallet,
      tone: netSavings >= 0 ? "success" : "destructive",
      value: netSavings,
      onPress: () => router.push("/transactions"),
    },
    {
      label: "Savings rate",
      icon: TrendingUp,
      tone: getSavingsRateTone(savingsRate),
      value: `${savingsRate.toFixed(1)}%`,
    },
  ];

  const recentActivity: RecentActivityItem[] = (recentTransactions ?? []).slice(0, 4).map((tx) => ({
    id: tx.id,
    date: tx.date,
    type: tx.type,
    amount: tx.amount,
    title: tx.notes?.trim() || tx.category?.name || tx.type,
    subtitle: [tx.category?.name, tx.from_account?.name].filter(Boolean).join(" · ") || tx.type,
  }));

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack={false} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 96, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <QuickAddInput />

        {isLoading && (
          <View className="items-center py-2">
            <ActivityIndicator size="small" color={theme.primary} />
          </View>
        )}

        {error && (
          <View
            className="rounded-2xl border p-4"
            style={{ backgroundColor: theme.destructiveSubtle, borderColor: theme.destructive }}
          >
            <AppText className="text-xs text-destructive">
              {error.message || "Could not load dashboard data. Pull down to retry."}
            </AppText>
          </View>
        )}

        {netWorth && <NetWorthHero breakdown={netWorth} onPressItem={handleHeroItemPress} />}

        <KpiGrid items={kpiItems} />

        <SectionCard title="Monthly cashflow" subtitle={`Last 6 months to ${currentMonth}`}>
          <CashFlowBars data={trend} />
        </SectionCard>

        <BudgetHealthCard />

        <View className="gap-3">
          <SectionHeader title="Goals" actionLabel="Manage" onPressAction={() => router.push("/goals")} />
          <GoalsProgressCard goals={goals ?? []} onPressGoal={() => router.push("/goals")} />
        </View>

        <View className="gap-3">
          <SectionHeader title="Recent activity" actionLabel="View all" onPressAction={() => router.push("/transactions")} />
          <RecentActivityList items={recentActivity} onPressItem={() => router.push("/transactions")} />
        </View>

        {categoryBreakdown && categoryBreakdown.length > 0 && (
          <SectionCard title="Expense by category" subtitle="This month">
            <DonutChart
              data={categoryBreakdown.map((cat) => ({ name: cat.name, value: cat.value }))}
              size={180}
              centerSubtitle="Monthly spend"
            />
          </SectionCard>
        )}

        <FinancialEssentialsCard />
        <HistoricalNetWorthChart />

        {feesThisFY > 0 && (
          <Pressable
            onPress={() => router.push("/charges-and-fees-report")}
            accessibilityRole="button"
            className="flex-row items-center justify-between rounded-2xl border bg-card p-4 active:opacity-80"
            style={{ borderColor: theme.border }}
          >
            <View className="flex-row items-center gap-3">
              <View className="size-9 items-center justify-center rounded-xl" style={{ backgroundColor: theme.primaryContainer }}>
                <ReceiptText size={16} color={theme.primary} />
              </View>
              <View>
                <AppText className="text-sm font-semibold text-foreground">Brokerage and charges this FY</AppText>
                <AppText className="text-xs text-muted-foreground">View the charges and tax breakdown</AppText>
              </View>
            </View>
            <AppText className="text-sm font-semibold text-destructive" style={{ fontVariant: ["tabular-nums"] }}>
              {formatINR(feesThisFY)}
            </AppText>
          </Pressable>
        )}

        <Pressable
          onPress={() => Linking.openURL(WEB_APP_URL)}
          accessibilityRole="link"
          className="flex-row items-center justify-center gap-2 py-2 active:opacity-70"
        >
          <Sparkles size={15} color={theme.primary} />
          <AppText className="text-sm font-medium text-primary">Ask the AI assistant on web</AppText>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHeader({
  title,
  actionLabel,
  onPressAction,
}: {
  title: string;
  actionLabel: string;
  onPressAction: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between px-1">
      <AppText className="text-lg font-semibold text-foreground">{title}</AppText>
      <Pressable onPress={onPressAction} accessibilityRole="button" hitSlop={8} className="active:opacity-70">
        <AppText className="text-sm font-medium text-primary">{actionLabel}</AppText>
      </Pressable>
    </View>
  );
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
      <View className="gap-0.5">
        <AppText className="text-lg font-semibold text-foreground">{title}</AppText>
        {subtitle ? <AppText className="text-xs text-muted-foreground">{subtitle}</AppText> : null}
      </View>
      {children}
    </View>
  );
}
