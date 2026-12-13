import { useCallback, useMemo, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Percent, PiggyBank, Plus, ReceiptText, Sparkles } from "lucide-react-native";
import { useMonthlyOverview, useTransactions } from "@/hooks/useTransactions";
import { useMonthlyTrend } from "@/hooks/useMonthlyTrend";
import { useNetWorth } from "@/hooks/useNetWorth";
import { useNetWorthSnapshots } from "@/hooks/useNetWorthSnapshots";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useGoals } from "@/hooks/useGoals";
import { formatMonth } from "@repo/shared/utils";
import { getFinancialYear } from "@repo/shared/logic";

import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { AppHeader } from "@/components/common/AppHeader";
import { Fab } from "@/components/common/Fab";
import { InlineAlert } from "@/components/common/InlineAlert";
import { Skeleton, SkeletonCard } from "@/components/common/Skeleton";
import { NetWorthHero, type SummaryKey } from "@/components/dashboard/NetWorthHero";
import { KpiGrid, type KpiStatItem } from "@/components/dashboard/KpiGrid";
import { CashFlowBars, CashFlowLegend } from "@/components/dashboard/CashFlowBars";
import { RingBreakdown, type RingSegment } from "@/components/dashboard/RingBreakdown";
import { DashboardCard, SectionHeader } from "@/components/dashboard/DashboardCard";
import { BudgetHealthCard } from "@/components/dashboard/BudgetHealthCard";
import { GoalsProgressCard } from "@/components/dashboard/GoalsProgressCard";
import { RecentActivityList, type RecentActivityItem } from "@/components/dashboard/RecentActivityList";
import { QuickAddInput } from "@/components/dashboard/QuickAddInput";
import { FinancialEssentialsCard } from "@/components/dashboard/FinancialEssentialsCard";
import { HistoricalNetWorthChart } from "@/components/dashboard/HistoricalNetWorthChart";
import { allocationFromBreakdown, netWorthChangeThisMonth } from "@/lib/dashboardAllocation";
import { WEB_APP_URL } from "@/lib/webApi";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

const HERO_ROUTES: Record<SummaryKey, "/assets" | "/portfolio"> = {
  assets: "/assets",
  portfolioValue: "/portfolio",
  liabilitiesTotal: "/assets",
};

/** Stitch chart order: emerald, plum, mint, lavender, outline. */
function chartPalette(theme: ResolvedTheme): string[] {
  return [theme.primary, theme.secondary, theme.mintTint, theme.lavenderTint, theme.outline];
}

function categorySegments(
  breakdown: Array<{ name: string; value: number }>,
  palette: string[]
): RingSegment[] {
  const sorted = [...breakdown].filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, c) => sum + c.value, 0);
  if (total === 0) return [];
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4).reduce((sum, c) => sum + c.value, 0);
  const rows = rest > 0 ? [...top, { name: "Other", value: rest }] : top;
  return rows.map((row, index) => ({
    key: row.name,
    label: row.name,
    pct: Math.round((row.value / total) * 100),
    color: palette[index % palette.length]!,
  }));
}

function savingsRateTone(rate: number): KpiStatItem["valueTone"] {
  if (rate < 0) return "destructive";
  if (rate > 0) return "primary";
  return "neutral";
}

function DashboardSkeleton() {
  return (
    <View className="gap-6" accessibilityLabel="Loading dashboard">
      <View className="gap-3">
        <Skeleton className="h-4 w-28 rounded-md" />
        <Skeleton className="h-10 w-56 rounded-md" />
        <Skeleton className="h-6 w-48 rounded-full" />
      </View>
      <SkeletonCard lines={3} />
      <SkeletonCard lines={4} />
    </View>
  );
}

export default function DashboardScreen() {
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const money = useMoneyFormatter();
  const currentMonth = formatMonth(new Date());
  const [refreshing, setRefreshing] = useState(false);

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
  const { data: snapshots } = useNetWorthSnapshots();
  const { data: allInvestments } = useAllInvestmentLog();
  const { data: goals } = useGoals();

  const palette = chartPalette(theme);
  const currentFY = useMemo(() => getFinancialYear(new Date().toISOString().slice(0, 10)), []);
  const feesThisFY = useMemo(
    () =>
      (allInvestments ?? [])
        .filter((inv) => getFinancialYear(inv.date) === currentFY)
        .reduce((sum, inv) => sum + (inv.fees ?? 0), 0),
    [allInvestments, currentFY]
  );
  const change = useMemo(
    () => (netWorth ? netWorthChangeThisMonth(netWorth.netWorth, snapshots ?? []) : null),
    [netWorth, snapshots]
  );
  const allocation = useMemo(() => (netWorth ? allocationFromBreakdown(netWorth) : []), [netWorth]);
  const allocationSegments: RingSegment[] = allocation.map((group, index) => ({
    key: group.key,
    label: group.label,
    pct: group.pct,
    color: palette[index % palette.length]!,
  }));
  const grossAssets = allocation.reduce((sum, group) => sum + group.value, 0);
  const expenseSegments = categorySegments(categoryBreakdown ?? [], palette);

  const isLoading = (overviewLoading || netWorthLoading) && !netWorth;
  const error = overviewError ?? netWorthError;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries();
    } finally {
      setRefreshing(false);
    }
  }, [queryClient]);

  const toTransactions = () => router.push("/transactions");
  const kpiItems: KpiStatItem[] = [
    { label: "Income", icon: ArrowDownLeft, valueTone: monthlyIncome > 0 ? "primary" : "neutral", badgeTone: "primary", value: monthlyIncome, onPress: toTransactions },
    { label: "Expense", icon: ArrowUpRight, valueTone: monthlyExpense > 0 ? "destructive" : "neutral", badgeTone: "destructive", value: monthlyExpense, onPress: toTransactions },
    {
      label: "Net savings",
      icon: PiggyBank,
      valueTone: netSavings < 0 ? "destructive" : "neutral",
      badgeTone: "neutral",
      value: netSavings,
      showPlus: true,
      onPress: toTransactions,
    },
    {
      label: "Savings rate",
      icon: Percent,
      valueTone: savingsRateTone(savingsRate),
      badgeTone: "secondary",
      value: `${savingsRate.toFixed(1)}%`,
    },
  ];

  const recentActivity: RecentActivityItem[] = (recentTransactions ?? []).slice(0, 4).map((tx) => ({
    id: tx.id,
    date: tx.date,
    type: tx.type,
    amount: tx.amount,
    category: tx.category?.name ?? null,
    title: tx.notes?.trim() || tx.category?.name || tx.type,
    subtitle: [tx.category?.name, tx.from_account?.name].filter(Boolean).join(" · ") || tx.type,
  }));

  const firstTrend = trend[0]?.label;
  const lastTrend = trend[trend.length - 1]?.label;
  const trendRange = firstTrend && lastTrend ? `${firstTrend} – ${lastTrend} ${new Date().getFullYear()}` : "Last 6 months";

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack={false} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 120, gap: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} />}
      >
        {error ? (
          <InlineAlert tone="error">
            {`Could not load your dashboard: ${error.message}. Pull down to retry.`}
          </InlineAlert>
        ) : null}

        {isLoading ? <DashboardSkeleton /> : null}

        {netWorth ? (
          <NetWorthHero breakdown={netWorth} change={change} onPressItem={(key) => router.push(HERO_ROUTES[key])} />
        ) : null}

        {!isLoading ? (
          <>
            <KpiGrid items={kpiItems} />

            <QuickAddInput />

            <DashboardCard title="Monthly cashflow" subtitle={trendRange} trailing={trend.some((m) => m.income > 0 || m.expense > 0) ? <CashFlowLegend /> : null}>
              <CashFlowBars data={trend} />
            </DashboardCard>

            {allocationSegments.length > 0 ? (
              <DashboardCard
                title="Asset allocation"
                onPressTitle={() => router.push("/assets")}
                trailing={
                  <AppText variant="monoSm" className="text-on-surface-variant">
                    {`${money(grossAssets, true)} gross`}
                  </AppText>
                }
              >
                <RingBreakdown
                  segments={allocationSegments}
                  center={<AppText variant="monoSm">100%</AppText>}
                />
              </DashboardCard>
            ) : null}

            {expenseSegments.length > 0 ? (
              <DashboardCard
                title="Expense by category"
                subtitle="This month"
                trailing={<AmountText value={monthlyExpense} sign="negative" variant="monoSm" />}
              >
                <RingBreakdown
                  segments={expenseSegments}
                  center={<AppText variant="monoSm">{money(monthlyExpense, true)}</AppText>}
                />
              </DashboardCard>
            ) : null}

            <BudgetHealthCard />

            <View className="gap-1">
              <SectionHeader title="Goals" actionLabel="Manage" onPressAction={() => router.push("/goals")} />
              <GoalsProgressCard goals={goals ?? []} onPressGoal={() => router.push("/goals")} />
            </View>

            <View className="gap-1">
              <SectionHeader title="Recent activity" actionLabel="View all" onPressAction={toTransactions} />
              <RecentActivityList
                items={recentActivity}
                onPressItem={toTransactions}
                onAdd={() => router.push("/quick-add")}
              />
            </View>

            <FinancialEssentialsCard />
            <HistoricalNetWorthChart />

            {feesThisFY > 0 ? (
              <Pressable
                onPress={() => router.push("/charges-and-fees-report")}
                accessibilityRole="button"
                className="min-h-[64px] flex-row items-center gap-3 rounded-card border border-outline-variant bg-surface-container-lowest p-4 active:bg-surface-container-low"
              >
                <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.surfaceContainer }}>
                  <ReceiptText size={18} color={theme.foreground} />
                </View>
                <View className="flex-1">
                  <AppText variant="labelLg">Brokerage and charges this FY</AppText>
                  <AppText variant="bodyMd" className="text-on-surface-variant">Charges and tax breakdown</AppText>
                </View>
                <AmountText value={feesThisFY} sign="negative" variant="monoMd" />
                <ChevronRight size={16} color={theme.mutedForeground} />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => Linking.openURL(WEB_APP_URL)}
              accessibilityRole="link"
              className="min-h-[44px] flex-row items-center justify-center gap-2 active:opacity-70"
            >
              <Sparkles size={15} color={theme.primary} />
              <AppText variant="labelLg" className="text-primary">Ask the AI assistant on web</AppText>
            </Pressable>
          </>
        ) : null}
      </ScrollView>

      <View pointerEvents="box-none" style={{ position: "absolute", right: 16, bottom: 20 }}>
        <Fab
          icon={<Plus size={24} color={theme.onPrimary} />}
          onPress={() => router.push("/quick-add")}
          accessibilityLabel="Quick add a transaction"
          style={{ height: 56, minWidth: 56 }}
        />
      </View>
    </SafeAreaView>
  );
}
