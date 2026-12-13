import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Banknote, CircleMinus, CirclePlus, TrendingDown, TrendingUp } from "lucide-react-native";
import { computePortfolioXirr, groupInvestmentsBySymbol, toYahooTicker } from "@repo/shared/logic";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useHoldings } from "@/hooks/useHoldings";
import { useBenchmarkHistory, type BenchmarkRange } from "@/hooks/useBenchmarkHistory";
import { useStockFundamentals } from "@/hooks/useStockFundamentals";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineAlert } from "@/components/common/InlineAlert";
import { ProgressBar } from "@/components/common/ProgressBar";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Skeleton } from "@/components/common/Skeleton";
import { PriceLine } from "@/components/charts/PriceLine";
import { formatSignedPct } from "@/lib/portfolioView";
import { useTheme } from "@/theme/ThemeProvider";

const RECENT_LIMIT = 6;
const RANGE_OPTIONS = [
  { value: "1mo", label: "1M" },
  { value: "3mo", label: "3M" },
  { value: "6mo", label: "6M" },
  { value: "1y", label: "1Y" },
];
const HISTORY_ICON: Record<string, typeof CirclePlus> = { SELL: CircleMinus, DIVIDEND: Banknote };
const RANGE_LABEL: Record<BenchmarkRange, string> = { "1mo": "1M", "3mo": "3M", "6mo": "6M", "1y": "1Y" };

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-1 gap-1">
      <AppText variant="labelMd" className="text-on-surface-variant">
        {label}
      </AppText>
      {children}
    </View>
  );
}

function formatMarketCap(value: number): string {
  const crore = value / 1e7;
  if (crore >= 1e5) return `₹${(crore / 1e5).toFixed(2)}L Cr`;
  return `₹${Math.round(crore).toLocaleString("en-IN")} Cr`;
}

function formatShortDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export default function StockDetailScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { symbol: symbolParam } = useLocalSearchParams<{ symbol: string }>();
  const symbol = (symbolParam ?? "").toUpperCase();
  const [range, setRange] = useState<BenchmarkRange>("1y");

  const { data: allInvestments, isLoading, error } = useAllInvestmentLog();
  const { data: holdingRows } = useHoldings();
  const holdingRow = (holdingRows ?? []).find((h) => h.symbol.toUpperCase() === symbol);

  const livePriceOverrides = useMemo(
    () => Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price])),
    [holdingRows]
  );
  const holding = useMemo(() => {
    if (!allInvestments) return null;
    return groupInvestmentsBySymbol(allInvestments, livePriceOverrides).find((h) => h.symbol.toUpperCase() === symbol) ?? null;
  }, [allInvestments, livePriceOverrides, symbol]);

  const logs = useMemo(
    () => (allInvestments ?? []).filter((row) => row.symbol.toUpperCase() === symbol).sort((a, b) => b.date.localeCompare(a.date)),
    [allInvestments, symbol]
  );
  const xirrPct = useMemo(() => {
    if (!holding || logs.length === 0) return null;
    return computePortfolioXirr(logs, [{ symbol: holding.symbol, current_value: holding.currentValue }]).portfolioXirrPct;
  }, [holding, logs]);

  const ticker = holding ? toYahooTicker(holding.symbol, holding.exchange, holding.assetType) : null;
  const history = useBenchmarkHistory(ticker ?? "", range, !!ticker);
  const fundamentals = useStockFundamentals(ticker && holding?.assetType !== "Mutual Fund" ? ticker : null);

  const closes = (history.data ?? []).map((p) => p.close);
  const first = closes[0];
  const last = closes[closes.length - 1];
  const change = first !== undefined && last !== undefined ? { amount: last - first, pct: first ? ((last - first) / first) * 100 : 0 } : null;
  const isUp = (change?.amount ?? holding?.unrealisedPnl ?? 0) >= 0;
  const trendColor = isUp ? theme.primary : theme.destructive;
  const TrendIcon = isUp ? TrendingUp : TrendingDown;

  const f = fundamentals.data;
  const rangePct =
    f?.fiftyTwoWeekHigh && f.fiftyTwoWeekLow && holding && f.fiftyTwoWeekHigh > f.fiftyTwoWeekLow
      ? ((holding.currentPrice - f.fiftyTwoWeekLow) / (f.fiftyTwoWeekHigh - f.fiftyTwoWeekLow)) * 100
      : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader
        showBack
        title={symbol || "Holding"}
        subtitle={holdingRow?.display_name ?? undefined}
        actions={
          holding ? (
            <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: theme.surfaceContainer }}>
              <AppText variant="labelMd" className="text-on-surface-variant">{`${holding.exchange} · ${holding.assetType}`}</AppText>
            </View>
          ) : null
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 96, gap: 20 }} showsVerticalScrollIndicator={false}>
        {error ? <InlineAlert tone="error">{`Could not load this holding: ${error.message}`}</InlineAlert> : null}
        {isLoading ? (
          <View className="gap-3">
            <Skeleton className="h-10 w-48 rounded-md" />
            <Skeleton className="h-[220px] w-full rounded-card" />
          </View>
        ) : null}

        {!isLoading && !holding && !error ? (
          <EmptyState
            illustration="portfolio"
            title={`No open position in ${symbol}`}
            description="Every unit has been sold, or no buy has been logged yet. Add a buy from the investments log."
            primaryAction={{ label: "Open investments log", onPress: () => router.push("/investments") }}
          />
        ) : null}

        {holding ? (
          <>
            <View className="gap-2">
              <AmountText value={holding.currentPrice} colorBySign={false} variant="displayLg" className="text-on-surface" />
              {change ? (
                <View
                  className="flex-row items-center gap-1.5 self-start rounded-full px-3 py-1"
                  style={{ backgroundColor: isUp ? theme.primaryContainer : theme.destructiveSubtle }}
                >
                  <TrendIcon size={14} color={isUp ? theme.onPrimaryContainer : theme.destructive} />
                  <AppText variant="monoSm" style={{ color: isUp ? theme.onPrimaryContainer : theme.destructive }}>
                    {`${change.amount >= 0 ? "+" : ""}${money(change.amount)} (${formatSignedPct(change.pct)}) · ${RANGE_LABEL[range]}`}
                  </AppText>
                </View>
              ) : null}
            </View>

            <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
              {history.isLoading ? <Skeleton className="h-[150px] w-full rounded-nested" /> : null}
              {!history.isLoading && closes.length > 1 ? (
                <PriceLine values={closes} color={trendColor} label={`${symbol} closing prices, ${RANGE_LABEL[range]}`} />
              ) : null}
              {!history.isLoading && closes.length <= 1 ? (
                <View className="h-[150px] items-center justify-center gap-2 rounded-nested bg-surface-container-low px-4">
                  <AppText variant="labelLg" className="text-center">Price history unavailable</AppText>
                  <AppText variant="bodyMd" className="text-center text-on-surface-variant">
                    {history.error
                      ? "The price service did not respond."
                      : "No daily prices are published for this holding in this range."}
                  </AppText>
                  {history.error ? (
                    <Button size="sm" variant="outline" onPress={() => history.refetch()}>Try again</Button>
                  ) : null}
                </View>
              ) : null}
              <SegmentedControl size="sm" options={RANGE_OPTIONS} value={range} onChange={(v) => setRange(v as BenchmarkRange)} />
            </View>

            <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
              <View className="flex-row items-center justify-between border-b border-outline-variant" style={{ paddingBottom: 16 }}>
                <AppText variant="titleLg" accessibilityRole="header">Your position</AppText>
                {xirrPct !== null ? (
                  <View className="rounded-full px-3 py-1" style={{ backgroundColor: xirrPct < 0 ? theme.destructiveSubtle : theme.primaryContainer }}>
                    <AppText variant="monoSm" style={{ color: xirrPct < 0 ? theme.destructive : theme.onPrimaryContainer }}>{`XIRR ${xirrPct.toFixed(1)}%`}</AppText>
                  </View>
                ) : null}
              </View>
              <View className="flex-row gap-4">
                <Stat label="Quantity">
                  <AppText variant="monoMd">
                    {`${holding.unitsHeld.toLocaleString("en-IN")} ${holding.assetType === "Stock" ? "shares" : "units"}`}
                  </AppText>
                </Stat>
                <Stat label="Avg buy price">
                  <AmountText value={holding.avgBuyPrice} colorBySign={false} variant="monoMd" className="text-on-surface" />
                </Stat>
              </View>
              <View className="flex-row gap-4">
                <Stat label="Current value">
                  <AmountText value={holding.currentValue} colorBySign={false} variant="monoMd" className="text-on-surface" />
                </Stat>
                <Stat label="Unrealised P&L">
                  <AppText variant="monoMd" className={holding.unrealisedPnl >= 0 ? "text-success" : "text-destructive"} numberOfLines={1}>
                    {`${holding.unrealisedPnl > 0 ? "+" : ""}${money(holding.unrealisedPnl)} (${formatSignedPct(holding.returnPct * 100)})`}
                  </AppText>
                </Stat>
              </View>
              {!holding.hasLivePrice ? (
                <AppText variant="labelMd" className="text-on-surface-variant">
                  Valued at your last trade price. Refresh live prices on the web app for a market value.
                </AppText>
              ) : null}
            </View>

            {holding.assetType !== "Mutual Fund" ? (
              <View className="gap-4 rounded-card border border-outline-variant bg-surface-container-lowest p-5">
                <View className="border-b border-outline-variant" style={{ paddingBottom: 16 }}>
                  <AppText variant="titleLg" accessibilityRole="header">Fundamentals</AppText>
                </View>
                {fundamentals.isLoading ? <Skeleton className="h-24 w-full rounded-nested" /> : null}
                {fundamentals.error ? (
                  <AppText variant="bodyMd" className="text-on-surface-variant">Fundamentals are unavailable right now.</AppText>
                ) : null}
                {f ? (
                  <>
                    <View className="flex-row gap-4">
                      <Stat label="P/E ratio">
                        <AppText variant="monoMd">{f.trailingPE ? f.trailingPE.toFixed(1) : "—"}</AppText>
                      </Stat>
                      <Stat label="Market cap">
                        <AppText variant="monoMd">{f.marketCap ? formatMarketCap(f.marketCap) : "—"}</AppText>
                      </Stat>
                    </View>
                    {rangePct !== null && f.fiftyTwoWeekLow && f.fiftyTwoWeekHigh ? (
                      <View className="gap-2">
                        <View className="flex-row items-center justify-between">
                          <AppText variant="labelMd" className="text-on-surface-variant">52W range</AppText>
                          <AppText variant="monoSm">{`${money(Math.round(f.fiftyTwoWeekLow))} – ${money(Math.round(f.fiftyTwoWeekHigh))}`}</AppText>
                        </View>
                        <ProgressBar value={rangePct} height={8} accessibilityLabel={`Price at ${Math.round(rangePct)} percent of its 52 week range`} />
                      </View>
                    ) : null}
                    <View className="flex-row gap-4">
                      <Stat label="Dividend yield">
                        <AppText variant="monoMd">
                          {f.trailingAnnualDividendYield ? `${(f.trailingAnnualDividendYield * 100).toFixed(2)}%` : "—"}
                        </AppText>
                      </Stat>
                      <Stat label="Beta">
                        <AppText variant="monoMd">{f.beta ? f.beta.toFixed(2) : "—"}</AppText>
                      </Stat>
                    </View>
                  </>
                ) : null}
              </View>
            ) : null}

            {logs.length > 0 ? (
              <View className="gap-2">
                <AppText variant="titleMd" className="px-1" accessibilityRole="header">Recent history</AppText>
                <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
                  {logs.slice(0, RECENT_LIMIT).map((row, index) => {
                    const action = row.action.toUpperCase();
                    const isSell = action === "SELL";
                    const Icon = HISTORY_ICON[action] ?? CirclePlus;
                    return (
                      <View
                        key={row.id}
                        className="min-h-[68px] flex-row items-center gap-3 px-4 py-3.5"
                        style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}
                      >
                        <View
                          className="size-10 items-center justify-center rounded-icon-badge"
                          style={{ backgroundColor: isSell ? theme.destructiveSubtle : theme.primaryContainer }}
                        >
                          <Icon size={18} color={isSell ? theme.destructive : theme.onPrimaryContainer} />
                        </View>
                        <View className="flex-1 gap-0.5">
                          <AppText variant="titleMd">{`${action} · ${row.quantity.toLocaleString("en-IN")} qty`}</AppText>
                          <AppText variant="monoSm" className="text-on-surface-variant">{`@ ${money(row.price)}`}</AppText>
                        </View>
                        <View className="items-end gap-0.5">
                          <AmountText value={row.quantity * row.price} colorBySign={false} variant="monoMd" className="text-on-surface" />
                          <AppText variant="monoSm" className="text-on-surface-variant">{formatShortDate(row.date)}</AppText>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
