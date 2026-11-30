import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ReceiptText, ArrowDownLeft, ArrowUpRight, Building2 } from "lucide-react-native";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { computeChargesAndFees } from "@repo/shared/logic";
import { formatINR } from "@repo/shared/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { AppHeader } from "@/components/common/AppHeader";
import { Card } from "@/components/common/Card";
import { AppText } from "@/components/common/AppText";
import { AmountText } from "@/components/common/AmountText";
import { StatusBadge } from "@/components/common/Badge";
import { ReportExportBar } from "@/components/shared/ReportExportBar";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * Material 3 Charges & Fees Report Screen
 */
export default function ChargesAndFeesReportScreen() {
  const { theme } = useTheme();
  const { data: investments, isLoading, error } = useAllInvestmentLog();
  const [selectedFY, setSelectedFY] = useState<string>("all");
  const [onlyShowWithFees, setOnlyShowWithFees] = useState<boolean>(true);

  const report = useMemo(() => {
    return computeChargesAndFees(investments ?? []);
  }, [investments]);

  const { filteredTrades, activeSummary } = useMemo(() => {
    if (selectedFY === "all") {
      let totalFees = 0;
      let buyFees = 0;
      let sellFees = 0;
      let turnover = 0;

      const monthMap = new Map<string, number>();
      const symbolMap = new Map<string, number>();

      for (const t of report.allTrades) {
        totalFees += t.fees;
        if (t.action === "BUY" || t.action === "SIP") {
          buyFees += t.fees;
          turnover += t.grossAmount;
        } else if (t.action === "SELL") {
          sellFees += t.fees;
          turnover += t.grossAmount;
        }

        if (t.fees > 0) {
          const month = t.date.slice(0, 7);
          monthMap.set(month, (monthMap.get(month) ?? 0) + t.fees);
          symbolMap.set(t.symbol, (symbolMap.get(t.symbol) ?? 0) + t.fees);
        }
      }

      totalFees = Math.round(totalFees * 100) / 100;
      buyFees = Math.round(buyFees * 100) / 100;
      sellFees = Math.round(sellFees * 100) / 100;
      turnover = Math.round(turnover * 100) / 100;
      const feesPercentageOfTurnover = turnover > 0 ? (totalFees / turnover) * 100 : 0;

      const feesByMonth = Array.from(monthMap, ([month, fees]) => ({
        month,
        label: new Date(`${month}-01T00:00:00`).toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        fees: Math.round(fees * 100) / 100,
      })).sort((a, b) => a.month.localeCompare(b.month));

      const feesBySymbol = Array.from(symbolMap, ([symbol, fees]) => ({
        symbol,
        fees: Math.round(fees * 100) / 100,
      })).sort((a, b) => b.fees - a.fees);

      const trades = onlyShowWithFees ? report.allTradesWithFees : report.allTrades;

      return {
        filteredTrades: trades,
        activeSummary: {
          financialYear: "All Years",
          totalFees,
          buyFees,
          sellFees,
          turnover,
          feesPercentageOfTurnover,
          trades: report.allTradesWithFees,
          feesByMonth,
          feesBySymbol,
        },
      };
    }

    const s = report.summariesByFY[selectedFY];
    const fyTrades = s
      ? onlyShowWithFees
        ? s.trades
        : report.allTrades.filter((t) => t.financialYear === selectedFY)
      : [];

    return {
      filteredTrades: fyTrades,
      activeSummary: s ?? {
        financialYear: selectedFY,
        totalFees: 0,
        buyFees: 0,
        sellFees: 0,
        turnover: 0,
        feesPercentageOfTurnover: 0,
        trades: [],
        feesByMonth: [],
        feesBySymbol: [],
      },
    };
  }, [report, selectedFY, onlyShowWithFees]);

  const sheets = useMemo(
    () => [
      {
        name: "Charges Summary",
        headers: ["Metric", "Amount"],
        rows: [
          { Metric: "Financial Year", Amount: activeSummary.financialYear },
          { Metric: "Total Charges & Fees", Amount: activeSummary.totalFees },
          { Metric: "Fees on Buys", Amount: activeSummary.buyFees },
          { Metric: "Fees on Sells", Amount: activeSummary.sellFees },
          { Metric: "Turnover", Amount: activeSummary.turnover },
          { Metric: "Fees % of Turnover", Amount: `${activeSummary.feesPercentageOfTurnover.toFixed(2)}%` },
        ],
      },
      {
        name: "Trade Charges Breakdown",
        headers: ["Date", "Symbol", "Action", "Qty", "Price", "Gross", "Fees", "Net"],
        rows: filteredTrades.map((t) => ({
          Date: t.date,
          Symbol: t.symbol,
          Action: t.action,
          Qty: t.quantity,
          Price: t.price,
          Gross: t.grossAmount,
          Fees: t.fees,
          Net: t.netAmount,
        })),
      },
    ],
    [activeSummary, filteredTrades]
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.background }}
      edges={["top"]}
    >
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          title="Charges & Fees"
          description="Brokerage, STT, GST, and trade charges breakdown"
        />

        <ReportExportBar
          title={`Charges & Fees Report - ${activeSummary.financialYear}`}
          description="Brokerage and statutory charges reconciliation"
          sheets={sheets}
        />

        {/* FY Selector Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2 py-1">
            <Pressable
              onPress={() => setSelectedFY("all")}
              className={`px-4 py-2 rounded-full border transition-colors ${
                selectedFY === "all"
                  ? "bg-primary border-primary"
                  : "bg-surface-container-highest border-outline-variant/60"
              }`}
            >
              <AppText
                className={`text-xs font-semibold ${
                  selectedFY === "all" ? "text-primary-foreground" : "text-foreground"
                }`}
              >
                All Years
              </AppText>
            </Pressable>
            {report.availableFYs.map((fy) => (
              <Pressable
                key={fy}
                onPress={() => setSelectedFY(fy)}
                className={`px-4 py-2 rounded-full border transition-colors ${
                  selectedFY === fy
                    ? "bg-primary border-primary"
                    : "bg-surface-container-highest border-outline-variant/60"
                }`}
              >
                <AppText
                  className={`text-xs font-semibold ${
                    selectedFY === fy ? "text-primary-foreground" : "text-foreground"
                  }`}
                >
                  {fy}
                </AppText>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {isLoading && <ActivityIndicator color={theme.primary} />}
        {error && (
          <Card variant="outlined" className="p-4 border-destructive/40 bg-destructive/10">
            <AppText className="text-sm text-destructive">{error.message}</AppText>
          </Card>
        )}

        {/* Summary KPIs */}
        <Card variant="elevated" className="p-5 gap-3.5">
          <View className="flex-row items-center justify-between">
            <AppText className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              FY: {activeSummary.financialYear}
            </AppText>
            <StatusBadge tone="neutral">
              {`${activeSummary.feesPercentageOfTurnover.toFixed(2)}% of turnover`}
            </StatusBadge>
          </View>

          <View className="flex-row items-center justify-between pt-1">
            <AppText className="text-sm font-semibold text-foreground">Total Fees Paid</AppText>
            <AppText className="text-xl font-bold text-destructive" style={{ fontVariant: ["tabular-nums"] }}>
              {formatINR(activeSummary.totalFees)}
            </AppText>
          </View>

          <View className="pt-2 border-t border-border/50 gap-2">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <ArrowDownLeft size={14} color={theme.onSurfaceVariant} />
                <AppText className="text-xs text-muted-foreground">Fees on Purchases (Buys)</AppText>
              </View>
              <AppText className="text-sm font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {formatINR(activeSummary.buyFees)}
              </AppText>
            </View>
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <ArrowUpRight size={14} color={theme.onSurfaceVariant} />
                <AppText className="text-xs text-muted-foreground">Fees on Sells (Deducted)</AppText>
              </View>
              <AppText className="text-sm font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {formatINR(activeSummary.sellFees)}
              </AppText>
            </View>
            <View className="flex-row items-center justify-between">
              <AppText className="text-xs text-muted-foreground">Total Traded Turnover</AppText>
              <AppText className="text-sm font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {formatINR(activeSummary.turnover)}
              </AppText>
            </View>
          </View>
        </Card>

        {/* Filter toggle */}
        <View className="flex-row items-center justify-between px-1">
          <AppText className="text-sm font-bold text-foreground">
            Trades ({filteredTrades.length})
          </AppText>
          <Pressable
            onPress={() => setOnlyShowWithFees((prev) => !prev)}
            className="flex-row items-center gap-1.5"
          >
            <View
              className={`w-3.5 h-3.5 rounded border items-center justify-center ${
                onlyShowWithFees ? "bg-primary border-primary" : "border-outline"
              }`}
            />
            <AppText className="text-xs text-muted-foreground">Fees &gt; 0 only</AppText>
          </Pressable>
        </View>

        {/* Trades List */}
        <View className="gap-2.5">
          {filteredTrades.map((t, idx) => {
            const isBuy = t.action === "BUY" || t.action === "SIP";
            return (
              <Card key={`${t.symbol}-${t.date}-${t.action}-${idx}`} variant="outlined" className="p-4 gap-2">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <AppText className="text-sm font-bold text-foreground">{t.symbol}</AppText>
                    <AppText
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        isBuy
                          ? "bg-primary/10 text-primary"
                          : "bg-secondary-container text-on-secondary-container"
                      }`}
                    >
                      {t.action}
                    </AppText>
                  </View>
                  <AppText className="text-xs text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {t.date}
                  </AppText>
                </View>

                <View className="flex-row items-center justify-between pt-1">
                  <AppText className="text-xs text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {t.quantity} @ {formatINR(t.price)} = {formatINR(t.grossAmount)}
                  </AppText>
                  <View className="flex-row items-center gap-1">
                    <AppText className="text-xs text-muted-foreground">Charges:</AppText>
                    <AppText
                      className={`text-xs font-semibold ${
                        t.fees > 0 ? "text-destructive" : "text-muted-foreground"
                      }`}
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {formatINR(t.fees)}
                    </AppText>
                  </View>
                </View>

                <View className="pt-2 border-t border-border/40 flex-row items-center justify-between">
                  <AppText className="text-xs font-medium text-muted-foreground">Net Cashflow</AppText>
                  <AppText
                    className={`text-sm font-bold ${isBuy ? "text-foreground" : "text-success"}`}
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {isBuy ? "-" : "+"}{formatINR(t.netAmount)}
                  </AppText>
                </View>
              </Card>
            );
          })}

          {!isLoading && filteredTrades.length === 0 && (
            <Card variant="outlined" className="p-6 items-center justify-center">
              <AppText className="text-sm text-muted-foreground">
                No trades with charges found in this period.
              </AppText>
            </Card>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
