import { useState, useMemo } from "react";
import { View, ScrollView, Pressable, ActivityIndicator, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Plus, ArrowUpRight } from "lucide-react-native";
import { useAllInvestmentLog, useInvestmentLog } from "@/hooks/useInvestmentLog";
import { useHoldings } from "@/hooks/useHoldings";
import { useAccounts } from "@/hooks/useAccounts";
import { groupInvestmentsBySymbol, summarizeHoldings } from "@repo/shared/logic";
import { formatINR } from "@repo/shared/utils";
import { WEB_APP_URL } from "@/lib/webApi";

import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { MarketHeatmap } from "@/components/portfolio/MarketHeatmap";
import { TaxLossHarvestingCard } from "@/components/investments/TaxLossHarvestingCard";
import { AddInvestmentSheet } from "@/components/investments/AddInvestmentSheet";
import { AppHeader } from "@/components/common/AppHeader";
import { PortfolioBenchmarkChart } from "@/components/dashboard/PortfolioBenchmarkChart";
import { PassiveIncomeWidget } from "@/components/dashboard/PassiveIncomeWidget";
import { DonutChart } from "@/components/charts/DonutChart";
import { useTheme } from "@/theme/ThemeProvider";

export default function PortfolioScreen() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<"holdings" | "heatmap" | "tax">("holdings");
  const [showAddSheet, setShowAddSheet] = useState(false);

  const { data: accounts } = useAccounts(true);
  const { data: allInvestments, isLoading, error } = useAllInvestmentLog();
  const { createInvestmentLog } = useInvestmentLog();
  const { data: holdingRows } = useHoldings();

  const livePriceOverrides = useMemo(
    () => Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price])),
    [holdingRows]
  );

  const holdings = useMemo(
    () => (allInvestments ? groupInvestmentsBySymbol(allInvestments, livePriceOverrides) : []),
    [allInvestments, livePriceOverrides]
  );

  const summary = useMemo(() => summarizeHoldings(holdings), [holdings]);
  const isPositive = summary.totalPnl >= 0;

  const returnColor = isPositive ? theme.success : theme.destructive;
  const returnSign = isPositive ? "+" : "-";

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack={false} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 96, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-3">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Portfolio</AppText>
          <View className="flex-row gap-3">
            <Button variant="outline" size="sm" className="flex-1 rounded-full" onPress={() => router.push("/investments")}>
              Investments log
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="flex-1 rounded-full"
              leadingIcon={<Plus size={16} color={theme.onPrimary} />}
              onPress={() => setShowAddSheet(true)}
            >
              Add investment
            </Button>
          </View>
        </View>

        {isLoading && (
          <View className="items-center py-4">
            <ActivityIndicator size="small" color={theme.primary} />
          </View>
        )}

        {error && (
          <View
            className="rounded-2xl border p-4"
            style={{ backgroundColor: theme.destructiveSubtle, borderColor: theme.destructive }}
          >
            <AppText className="text-xs text-destructive">{error.message}</AppText>
          </View>
        )}

        <View className="gap-4">
          <View className="gap-1">
            <AppText className="text-sm font-medium text-muted-foreground">Current value</AppText>
            <AppText
              style={{
                fontSize: 36,
                lineHeight: 42,
                fontWeight: "600",
                letterSpacing: -0.8,
                color: theme.foreground,
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatINR(summary.currentValue)}
            </AppText>
          </View>

          <View className="flex-row border-t pt-3" style={{ borderTopColor: theme.border }}>
            {[
              { label: "Invested", value: formatINR(summary.totalInvested), color: theme.foreground },
              {
                label: "Total P&L",
                value: `${returnSign}${formatINR(Math.abs(summary.totalPnl))}`,
                color: returnColor,
              },
              {
                label: "Return",
                value: `${returnSign}${Math.abs(summary.pnlPercentage).toFixed(1)}%`,
                color: returnColor,
              },
            ].map((cell, index) => (
              <View
                key={cell.label}
                className="flex-1 gap-0.5"
                style={{
                  paddingLeft: index === 0 ? 0 : 12,
                  borderLeftWidth: index === 0 ? 0 : 1,
                  borderLeftColor: theme.border,
                }}
              >
                <AppText className="text-xs text-muted-foreground">{cell.label}</AppText>
                <AppText
                  style={{ fontSize: 14, fontWeight: "600", color: cell.color, fontVariant: ["tabular-nums"] }}
                  numberOfLines={1}
                >
                  {cell.value}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        <PortfolioBenchmarkChart />

        <SegmentedControl
          options={[
            { value: "holdings", label: "Holdings" },
            { value: "heatmap", label: "Heatmap" },
            { value: "tax", label: "Tax harvest" },
          ]}
          value={activeTab}
          onChange={(val) => setActiveTab(val as "holdings" | "heatmap" | "tax")}
        />

        {activeTab === "holdings" && (
          <View className="gap-4">
            {holdings.length > 0 && (
              <>
                <View className="gap-3 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
                  <AppText className="text-lg font-semibold text-foreground">Asset allocation</AppText>
                  <DonutChart
                    data={holdings.map((h) => ({ name: h.symbol, value: h.currentValue }))}
                    size={180}
                    centerSubtitle="Portfolio"
                  />
                </View>
                <PassiveIncomeWidget holdings={holdings} />
              </>
            )}

            {holdings.length === 0 ? (
              <View className="items-center justify-center gap-2 p-8">
                <AppText className="text-base font-semibold text-foreground">No holdings yet</AppText>
                <AppText className="text-center text-sm text-muted-foreground">
                  Add a stock or mutual fund purchase to see it here.
                </AppText>
              </View>
            ) : (
              <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
                {holdings.map((h, index) => {
                  const holdingPnl = h.unrealisedPnl ?? 0;
                  const holdingColor = holdingPnl >= 0 ? theme.success : theme.destructive;
                  const holdingSign = holdingPnl >= 0 ? "+" : "-";
                  return (
                    <Pressable
                      key={h.symbol}
                      onPress={() => router.push({ pathname: "/stock-detail", params: { symbol: h.symbol } })}
                      accessibilityRole="button"
                      className="min-h-[68px] flex-row items-center gap-3 px-4 py-3 active:bg-surface-container-low"
                      style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.border }}
                    >
                      <View
                        className="size-10 items-center justify-center rounded-xl"
                        style={{ backgroundColor: theme.surfaceContainer }}
                      >
                        <AppText className="text-xs font-semibold text-foreground">
                          {h.symbol.slice(0, 2).toUpperCase()}
                        </AppText>
                      </View>
                      <View className="flex-1 gap-0.5">
                        <AppText className="text-sm font-semibold text-foreground" numberOfLines={1}>
                          {h.symbol}
                        </AppText>
                        <AppText
                          className="text-xs text-muted-foreground"
                          style={{ fontVariant: ["tabular-nums"] }}
                          numberOfLines={1}
                        >
                          {h.unitsHeld} units · Avg {formatINR(h.avgBuyPrice)}
                        </AppText>
                      </View>
                      <View className="items-end gap-0.5">
                        <AppText
                          style={{ fontSize: 14, fontWeight: "600", color: theme.foreground, fontVariant: ["tabular-nums"] }}
                        >
                          {formatINR(h.currentValue)}
                        </AppText>
                        <AppText
                          style={{ fontSize: 12, fontWeight: "500", color: holdingColor, fontVariant: ["tabular-nums"] }}
                        >
                          {holdingSign}
                          {formatINR(Math.abs(holdingPnl))} ({holdingSign}
                          {Math.abs(h.returnPct * 100).toFixed(1)}%)
                        </AppText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {activeTab === "heatmap" && <MarketHeatmap />}
        {activeTab === "tax" && <TaxLossHarvestingCard holdings={holdings} />}

        <Pressable
          onPress={() => Linking.openURL(WEB_APP_URL)}
          accessibilityRole="link"
          className="flex-row items-center justify-center gap-1.5 py-2 active:opacity-70"
        >
          <AppText className="text-sm font-medium text-primary">Refresh live prices on web</AppText>
          <ArrowUpRight size={14} color={theme.primary} />
        </Pressable>
      </ScrollView>

      <AddInvestmentSheet
        visible={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        accounts={accounts ?? []}
        onSubmit={(data) => createInvestmentLog(data)}
      />
    </SafeAreaView>
  );
}
