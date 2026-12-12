import { useMemo } from "react";
import { View, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { ArrowDownRight, ArrowUpRight, TrendingDown, TrendingUp } from "lucide-react-native";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useHoldings } from "@/hooks/useHoldings";
import { groupInvestmentsBySymbol } from "@repo/shared/logic";
import { formatINR } from "@repo/shared/utils";
import { AppHeader } from "@/components/common/AppHeader";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

const TABULAR = { fontVariant: ["tabular-nums" as const] };
const RECENT_LIMIT = 6;

interface StatProps {
  label: string;
  value: string;
  color?: string;
}

function Stat({ label, value, color }: StatProps) {
  const { theme } = useTheme();
  return (
    <View className="flex-1 gap-1">
      <AppText className="text-xs text-muted-foreground">{label}</AppText>
      <AppText style={{ fontSize: 16, fontWeight: "600", color: color ?? theme.foreground, ...TABULAR }}>
        {value}
      </AppText>
    </View>
  );
}

export default function StockDetailScreen() {
  const { theme } = useTheme();
  const { symbol: symbolParam } = useLocalSearchParams<{ symbol: string }>();
  const symbol = (symbolParam ?? "").toUpperCase();

  const { data: allInvestments, isLoading, error } = useAllInvestmentLog();
  const { data: holdingRows } = useHoldings();

  const livePriceOverrides = useMemo(
    () => Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price])),
    [holdingRows]
  );

  const holding = useMemo(() => {
    if (!allInvestments) return null;
    const holdings = groupInvestmentsBySymbol(allInvestments, livePriceOverrides);
    return holdings.find((h) => h.symbol.toUpperCase() === symbol) ?? null;
  }, [allInvestments, livePriceOverrides, symbol]);

  const history = useMemo(
    () =>
      (allInvestments ?? [])
        .filter((row) => row.symbol.toUpperCase() === symbol)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, RECENT_LIMIT),
    [allInvestments, symbol]
  );

  const isGain = (holding?.unrealisedPnl ?? 0) >= 0;
  const pnlColor = isGain ? theme.success : theme.destructive;
  const pnlSubtle = isGain ? theme.successSubtle : theme.destructiveSubtle;
  const TrendIcon = isGain ? TrendingUp : TrendingDown;
  const pnlSign = isGain ? "+" : "-";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={["top"]}>
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 96, gap: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">{symbol || "Stock"}</AppText>
          {holding && (
            <View className="rounded-full px-3 py-1" style={{ backgroundColor: theme.surfaceContainer }}>
              <AppText className="text-xs font-medium text-muted-foreground">{holding.assetType}</AppText>
            </View>
          )}
        </View>

        {isLoading && <ActivityIndicator color={theme.primary} />}
        {error && (
          <View className="rounded-2xl border p-4" style={{ backgroundColor: theme.destructiveSubtle, borderColor: theme.destructive }}>
            <AppText className="text-sm text-destructive">{error.message}</AppText>
          </View>
        )}

        {holding ? (
          <>
            <View className="gap-2">
              <AppText style={{ fontSize: 34, lineHeight: 40, fontWeight: "600", color: theme.foreground, ...TABULAR }}>
                {formatINR(holding.currentPrice)}
              </AppText>
              <View className="flex-row items-center gap-2 self-start rounded-full px-3 py-1.5" style={{ backgroundColor: pnlSubtle }}>
                <TrendIcon size={14} color={pnlColor} />
                <AppText style={{ fontSize: 13, fontWeight: "500", color: pnlColor, ...TABULAR }}>
                  {pnlSign}
                  {formatINR(Math.abs(holding.unrealisedPnl))} ({pnlSign}
                  {Math.abs(holding.returnPct * 100).toFixed(1)}%)
                </AppText>
              </View>
            </View>

            <View className="gap-4 rounded-2xl border bg-card p-5" style={{ borderColor: theme.border }}>
              <AppText className="text-lg font-semibold text-foreground">Your position</AppText>
              <View className="gap-4 border-t pt-4" style={{ borderTopColor: theme.border }}>
                <View className="flex-row gap-4">
                  <Stat label="Quantity" value={`${holding.unitsHeld} ${holding.unitsHeld === 1 ? "share" : "shares"}`} />
                  <Stat label="Avg buy price" value={formatINR(holding.avgBuyPrice)} />
                </View>
                <View className="flex-row gap-4">
                  <Stat label="Current value" value={formatINR(holding.currentValue)} />
                  <Stat
                    label="Unrealized P&L"
                    value={`${pnlSign}${formatINR(Math.abs(holding.unrealisedPnl))}`}
                    color={pnlColor}
                  />
                </View>
              </View>
            </View>

            {history.length > 0 && (
              <View className="gap-3">
                <AppText className="px-1 text-lg font-semibold text-foreground">Recent history</AppText>
                <View className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: theme.border }}>
                  {history.map((row, index) => {
                    const isBuy = row.action.toUpperCase() !== "SELL";
                    const Icon = isBuy ? ArrowUpRight : ArrowDownRight;
                    const tone = isBuy ? theme.primary : theme.destructive;
                    return (
                      <View
                        key={row.id}
                        className="min-h-[68px] flex-row items-center gap-3 px-4 py-3"
                        style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.border }}
                      >
                        <View
                          className="size-10 items-center justify-center rounded-xl"
                          style={{ backgroundColor: isBuy ? theme.primaryContainer : theme.destructiveSubtle }}
                        >
                          <Icon size={18} color={tone} />
                        </View>
                        <View className="flex-1 gap-0.5">
                          <AppText className="text-sm font-semibold text-foreground">
                            {row.action.toUpperCase()} · {row.quantity} qty
                          </AppText>
                          <AppText className="text-xs text-muted-foreground" style={TABULAR}>
                            @ {formatINR(row.price)}
                          </AppText>
                        </View>
                        <View className="items-end gap-0.5">
                          <AppText style={{ fontSize: 14, fontWeight: "600", color: theme.foreground, ...TABULAR }}>
                            {formatINR(row.quantity * row.price)}
                          </AppText>
                          <AppText className="text-xs text-muted-foreground" style={TABULAR}>
                            {row.date}
                          </AppText>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        ) : (
          !isLoading && (
            <View className="items-center gap-2 rounded-2xl border bg-card p-6" style={{ borderColor: theme.border }}>
              <AppText className="text-base font-semibold text-foreground">No open position</AppText>
              <AppText className="text-center text-sm text-muted-foreground">
                {symbol} has no units held. Log a buy from the Investment log.
              </AppText>
            </View>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
