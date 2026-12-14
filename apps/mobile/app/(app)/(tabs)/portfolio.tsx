import { useMemo, useState, type ReactNode } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpDown, ArrowUpRight, Banknote, LayoutGrid, Plus, SlidersHorizontal } from "lucide-react-native";
import { computePortfolioXirr, groupInvestmentsBySymbol, summarizeHoldings, type SymbolHolding } from "@repo/shared/logic";
import { useAllInvestmentLog, useInvestmentLog } from "@/hooks/useInvestmentLog";
import { useHoldings } from "@/hooks/useHoldings";
import { useAccounts } from "@/hooks/useAccounts";
import { usePassiveIncome } from "@/hooks/usePassiveIncome";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { AppHeader, IncognitoToggle } from "@/components/common/AppHeader";
import { Button } from "@/components/common/Button";
import { Chip } from "@/components/common/Chip";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { Skeleton, SkeletonList } from "@/components/common/Skeleton";
import { MarketHeatmap } from "@/components/portfolio/MarketHeatmap";
import { TaxLossHarvestingCard } from "@/components/investments/TaxLossHarvestingCard";
import { AddInvestmentSheet } from "@/components/investments/AddInvestmentSheet";
import { PortfolioBenchmarkChart } from "@/components/dashboard/PortfolioBenchmarkChart";
import { PassiveIncomeWidget } from "@/components/dashboard/PassiveIncomeWidget";
import {
  ASSET_FILTER_LABEL,
  NEXT_SORT,
  SORT_LABEL,
  availableFilters,
  filterAndSortHoldings,
  formatSignedPct,
  type AssetFilter,
  type HoldingSort,
} from "@/lib/portfolioView";
import { WEB_APP_URL } from "@/lib/webApi";
import { BrokerImportSheet } from "@/components/shared/BrokerImportSheet";
import { useEntitlements } from "@/hooks/useEntitlements";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useToast } from "@/contexts/ToastContext";
import { useTheme, type ResolvedTheme } from "@/theme/ThemeProvider";

type Panel = "none" | "passive" | "tax" | "heatmap";

function tileColors(assetType: string, theme: ResolvedTheme): { fg: string; bg: string } {
  switch (assetType) {
    case "Mutual Fund":
      return { fg: theme.onPrimaryContainer, bg: theme.primaryContainer };
    case "ETF":
      return { fg: "#102A12", bg: theme.mintTint };
    case "Crypto":
      return { fg: theme.onSecondaryContainer, bg: theme.secondaryContainer };
    default:
      return { fg: theme.foreground, bg: theme.surfaceContainer };
  }
}

function signClass(value: number, zeroClass: string): string {
  if (value > 0) return "text-success";
  if (value < 0) return "text-destructive";
  return zeroClass;
}

function unitsLabel(h: SymbolHolding): string {
  const units = Number.isInteger(h.unitsHeld) ? h.unitsHeld.toLocaleString("en-IN") : h.unitsHeld.toFixed(3);
  return h.assetType === "Stock" ? `${units} qty` : `${units} units`;
}

function HoldingRow({ holding, showDivider }: { holding: SymbolHolding; showDivider: boolean }) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const tile = tileColors(holding.assetType, theme);
  const pnl = holding.unrealisedPnl;
  const pnlClass = signClass(pnl, "text-on-surface-variant");
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/stock-detail", params: { symbol: holding.symbol } })}
      accessibilityRole="button"
      accessibilityLabel={`${holding.symbol}, value ${money(holding.currentValue)}, return ${formatSignedPct(holding.returnPct * 100)}`}
      className="min-h-[72px] flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-container-low"
      style={{ borderTopWidth: showDivider ? 1 : 0, borderTopColor: theme.outlineVariant }}
    >
      <View className="size-10 items-center justify-center rounded-icon-badge" style={{ backgroundColor: tile.bg }}>
        <AppText variant="labelLg" style={{ color: tile.fg }}>
          {holding.symbol.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase()}
        </AppText>
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="titleMd" numberOfLines={1}>
          {holding.symbol}
        </AppText>
        <AppText variant="monoSm" className="text-on-surface-variant" numberOfLines={1}>
          {`${unitsLabel(holding)} · Avg ${money(holding.avgBuyPrice >= 100 ? Math.round(holding.avgBuyPrice) : holding.avgBuyPrice)}`}
        </AppText>
      </View>
      <View className="items-end gap-0.5">
        <AmountText value={holding.currentValue} colorBySign={false} variant="monoMd" className="text-on-surface" />
        <AppText variant="monoSm" className={pnlClass} numberOfLines={1}>
          {`${pnl > 0 ? "+" : ""}${money(pnl)} (${formatSignedPct(holding.returnPct * 100)})`}
        </AppText>
      </View>
    </Pressable>
  );
}

function PanelChip({
  label,
  icon,
  active,
  tone,
  onPress,
}: {
  label: string;
  icon: ReactNode;
  active: boolean;
  tone: "primary" | "secondary";
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const bg = tone === "primary" ? theme.primaryContainer : theme.secondaryContainer;
  const fg = tone === "primary" ? theme.onPrimaryContainer : theme.onSecondaryContainer;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: active }}
      className="min-h-[44px] flex-row items-center gap-2 self-start rounded-full border px-4 active:opacity-80"
      style={{ backgroundColor: bg, borderColor: active ? fg : bg }}
    >
      {icon}
      <AppText variant="labelLg" style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export default function PortfolioScreen() {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const money = useMoneyFormatter();
  const [filter, setFilter] = useState<AssetFilter>("All");
  const [sort, setSort] = useState<HoldingSort>("value");
  const [panel, setPanel] = useState<Panel>("none");
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const { hasFeature } = useEntitlements();
  const openImport = () => (hasFeature("brokerImport") ? setShowImport(true) : router.push("/billing"));
  const { refreshing, onRefresh } = usePullToRefresh(() => queryClient.invalidateQueries());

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
  const xirrPct = useMemo(() => {
    if (!allInvestments || holdings.length === 0) return null;
    const result = computePortfolioXirr(
      allInvestments,
      holdings.map((h) => ({ symbol: h.symbol, current_value: h.currentValue, shares: h.unitsHeld, current_price: h.currentPrice }))
    );
    return result.portfolioXirrPct;
  }, [allInvestments, holdings]);
  const { annualIncome } = usePassiveIncome(holdings);

  const filters = availableFilters(holdings);
  const visible = filterAndSortHoldings(holdings, filters.includes(filter) ? filter : "All", sort);
  const togglePanel = (next: Panel) => setPanel(panel === next ? "none" : next);

  const pnlClass = signClass(summary.totalPnl, "text-on-surface");

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        title="Portfolio"
        showBack={false}
        actions={
          <View className="flex-row items-center gap-1">
            <IncognitoToggle />
            <Pressable onPress={() => router.push("/investments")} accessibilityRole="button" className="min-h-[44px] justify-center px-2 active:opacity-70">
              <AppText variant="labelLg" className="text-primary">Investments log</AppText>
            </Pressable>
            <Button size="sm" leadingIcon={<Plus size={16} color={theme.onPrimary} />} onPress={() => setShowAddSheet(true)}>
              Add
            </Button>
          </View>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 40, gap: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} progressViewOffset={8} />}
      >
        {error ? <InlineAlert tone="error">{`Could not load your investments: ${error.message}. Pull down to retry.`}</InlineAlert> : null}

        {isLoading ? (
          <View className="gap-6" accessibilityLabel="Loading portfolio">
            <View className="gap-3">
              <Skeleton className="h-4 w-28 rounded-md" />
              <Skeleton className="h-10 w-56 rounded-md" />
            </View>
            <SkeletonList rows={4} />
          </View>
        ) : null}

        {!isLoading && holdings.length === 0 && !error ? (
          <EmptyState
            illustration="portfolio"
            primaryAction={{ onPress: () => setShowAddSheet(true) }}
            secondaryAction={{ label: "Import tradebook", onPress: openImport }}
          />
        ) : null}

        {holdings.length > 0 ? (
          <>
            <View className="gap-4">
              <View className="gap-1">
                <AppText variant="labelLg" className="text-on-surface-variant">Current value</AppText>
                <AmountText value={summary.currentValue} colorBySign={false} variant="displayLg" className="text-on-surface" />
              </View>
              <View className="flex-row border-t border-outline-variant pt-4">
                <View className="flex-1 gap-0.5 pr-3">
                  <AppText variant="labelMd" className="text-on-surface-variant">Invested</AppText>
                  <AmountText value={summary.totalInvested} colorBySign={false} variant="monoMd" className="text-on-surface" />
                </View>
                <View className="flex-1 gap-0.5 border-l border-outline-variant px-3">
                  <AppText variant="labelMd" className="text-on-surface-variant">Total P&L</AppText>
                  <AppText variant="monoMd" className={pnlClass} numberOfLines={1}>
                    {`${summary.totalPnl > 0 ? "+" : ""}${money(summary.totalPnl)}`}
                  </AppText>
                </View>
                <View className="flex-1 gap-0.5 border-l border-outline-variant pl-3">
                  <AppText variant="labelMd" className="text-on-surface-variant">XIRR</AppText>
                  <AppText variant="monoMd" className={xirrPct !== null && xirrPct < 0 ? "text-destructive" : "text-primary"}>
                    {xirrPct === null ? "—" : `${xirrPct.toFixed(1)}%`}
                  </AppText>
                </View>
              </View>
            </View>

            <PortfolioBenchmarkChart
              footer={
                <View className="gap-2 border-t border-outline-variant pt-4">
                  <PanelChip
                    tone="primary"
                    active={panel === "passive"}
                    onPress={() => togglePanel("passive")}
                    icon={<Banknote size={16} color={theme.onPrimaryContainer} />}
                    label={annualIncome > 0 ? `Passive income · ${money(annualIncome, true)}/yr` : "Passive income"}
                  />
                  <PanelChip
                    tone="secondary"
                    active={panel === "tax"}
                    onPress={() => togglePanel("tax")}
                    icon={<SlidersHorizontal size={16} color={theme.onSecondaryContainer} />}
                    label="Tax-loss harvesting"
                  />
                </View>
              }
            />

            {panel === "passive" ? <PassiveIncomeWidget holdings={holdings} /> : null}
            {panel === "tax" ? <TaxLossHarvestingCard holdings={holdings} /> : null}

            <View className="flex-row items-center gap-2">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} className="flex-1">
                {filters.map((key) => (
                  <Chip key={key} label={ASSET_FILTER_LABEL[key]} selected={filter === key} onPress={() => setFilter(key)} />
                ))}
              </ScrollView>
              <Pressable
                onPress={() => setSort(NEXT_SORT[sort])}
                accessibilityRole="button"
                accessibilityLabel={`Sorted by ${SORT_LABEL[sort]}. Change sort`}
                className="min-h-[44px] flex-row items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-4 active:bg-surface-container-low"
              >
                <AppText variant="labelLg">{SORT_LABEL[sort]}</AppText>
                <ArrowUpDown size={15} color={theme.onSurfaceVariant} />
              </Pressable>
            </View>

            <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
              {visible.map((holding, index) => (
                <HoldingRow key={holding.symbol} holding={holding} showDivider={index > 0} />
              ))}
            </View>

            <Pressable
              onPress={() => togglePanel("heatmap")}
              accessibilityRole="button"
              className="min-h-[56px] flex-row items-center gap-3 rounded-card border border-outline-variant bg-surface-container-lowest px-4 active:bg-surface-container-low"
            >
              <LayoutGrid size={18} color={theme.onSurfaceVariant} />
              <AppText variant="labelLg" className="flex-1">Market heatmap</AppText>
              <AppText variant="labelMd" className="text-primary">{panel === "heatmap" ? "Hide" : "Show"}</AppText>
            </Pressable>
            {panel === "heatmap" ? <MarketHeatmap /> : null}

            <Pressable
              onPress={() => Linking.openURL(WEB_APP_URL)}
              accessibilityRole="link"
              className="min-h-[44px] flex-row items-center justify-center gap-1.5 active:opacity-70"
            >
              <AppText variant="labelLg" className="text-primary">Refresh live prices on the web app</AppText>
              <ArrowUpRight size={14} color={theme.primary} />
            </Pressable>
          </>
        ) : null}
      </ScrollView>

      <AddInvestmentSheet
        visible={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        accounts={accounts ?? []}
        onSubmit={async (data) => {
          await createInvestmentLog(data);
          showToast("Investment logged");
        }}
      />
      <BrokerImportSheet visible={showImport} onClose={() => setShowImport(false)} onImported={() => void queryClient.invalidateQueries()} />
    </SafeAreaView>
  );
}
