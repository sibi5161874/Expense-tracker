import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { computeChargesAndFees, type ChargesAndFeesSummary } from "@repo/shared/logic";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { Chip } from "@/components/common/Chip";
import { ReportCard, ReportHero, ReportList, ReportScaffold, ReportSectionTitle } from "@/components/reports/ReportKit";
import { formatPct } from "@/lib/cashflowReports";
import { useTheme } from "@/theme/ThemeProvider";

function combine(summaries: ChargesAndFeesSummary[]): Omit<ChargesAndFeesSummary, "financialYear" | "feesByMonth"> {
  const bySymbol = new Map<string, number>();
  let totalFees = 0;
  let buyFees = 0;
  let sellFees = 0;
  let turnover = 0;
  for (const s of summaries) {
    totalFees += s.totalFees;
    buyFees += s.buyFees;
    sellFees += s.sellFees;
    turnover += s.turnover;
    for (const row of s.feesBySymbol) bySymbol.set(row.symbol, (bySymbol.get(row.symbol) ?? 0) + row.fees);
  }
  return {
    totalFees,
    buyFees,
    sellFees,
    turnover,
    feesPercentageOfTurnover: turnover > 0 ? (totalFees / turnover) * 100 : 0,
    trades: summaries.flatMap((s) => s.trades),
    feesBySymbol: [...bySymbol].map(([symbol, fees]) => ({ symbol, fees })).sort((a, b) => b.fees - a.fees),
  };
}

export default function ChargesAndFeesReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { data, isLoading, error, refetch } = useAllInvestmentLog();
  const report = useMemo(() => computeChargesAndFees(data ?? []), [data]);
  const fys = useMemo(() => [...report.availableFYs].sort((a, b) => b.localeCompare(a)), [report.availableFYs]);
  const [fy, setFy] = useState<string | null>(null);
  const selectedFy = fy ?? fys[0] ?? "all";
  const scopeLabel = selectedFy === "all" ? "All years" : selectedFy;

  const summary = useMemo(() => {
    const summaries = selectedFy === "all" ? Object.values(report.summariesByFY) : [report.summariesByFY[selectedFy]].filter((s): s is ChargesAndFeesSummary => !!s);
    return combine(summaries);
  }, [report, selectedFy]);

  const tradesWithFees = summary.trades.filter((t) => t.fees > 0);
  const buyShare = summary.totalFees > 0 ? summary.buyFees / summary.totalFees : 0;

  const sheets = useMemo(
    () => [
      {
        name: "Summary",
        headers: ["Metric", "Value"],
        rows: [
          { Metric: "Period", Value: scopeLabel },
          { Metric: "Total charges (INR)", Value: summary.totalFees },
          { Metric: "On buys (INR)", Value: summary.buyFees },
          { Metric: "On sells (INR)", Value: summary.sellFees },
          { Metric: "Turnover (INR)", Value: summary.turnover },
          { Metric: "Charges as % of turnover", Value: `${summary.feesPercentageOfTurnover.toFixed(2)}%` },
        ],
      },
      {
        name: "Trades with charges",
        headers: ["Date", "Symbol", "Action", "Qty", "Price", "Gross (INR)", "Charges (INR)", "Net (INR)"],
        rows: tradesWithFees.map((t) => ({ Date: t.date, Symbol: t.symbol, Action: t.action, Qty: t.quantity, Price: t.price, "Gross (INR)": t.grossAmount, "Charges (INR)": t.fees, "Net (INR)": t.netAmount })),
      },
    ],
    [summary, tradesWithFees, scopeLabel]
  );

  return (
    <ReportScaffold
      title="Charges & fees"
      scope="Brokerage, STT, stamp duty and other charges you entered on each trade."
      exportTitle={`Charges and fees ${scopeLabel}`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={report.allTradesWithFees.length === 0}
      emptyTitle="No charges recorded"
      emptyDescription="Add the fees column when you log or import trades and they are totalled here."
      emptyAction={{ label: "Open investment log", onPress: () => router.push("/investments") }}
      controls={
        fys.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[...fys, "all"].map((option) => (
              <Chip key={option} label={option === "all" ? "All years" : option} selected={selectedFy === option} onPress={() => setFy(option)} />
            ))}
          </ScrollView>
        ) : null
      }
    >
      <ReportHero
        eyebrow={scopeLabel}
        value={money(summary.totalFees)}
        caption={`Paid across ${tradesWithFees.length} ${tradesWithFees.length === 1 ? "trade" : "trades"}`}
        stats={[
          { label: "Turnover", value: money(summary.turnover, true) },
          { label: "Of turnover", value: `${summary.feesPercentageOfTurnover.toFixed(2)}%` },
          { label: "Symbols", value: String(summary.feesBySymbol.length) },
        ]}
      />
      {summary.totalFees > 0 ? (
        <ReportCard title="Buys vs sells">
          <View className="h-3 flex-row overflow-hidden rounded-full" style={{ backgroundColor: theme.surfaceContainerHigh }} accessibilityLabel={`${formatPct(buyShare * 100, 0)} of charges on buys`}>
            <View style={{ flex: buyShare, backgroundColor: theme.primary }} />
            <View style={{ flex: 1 - buyShare, backgroundColor: theme.secondary }} />
          </View>
          <View className="flex-row gap-4">
            {[
              { label: "On buys", value: summary.buyFees, color: theme.primary },
              { label: "On sells", value: summary.sellFees, color: theme.secondary },
            ].map((item) => (
              <View key={item.label} className="flex-1 flex-row items-center gap-2">
                <View className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <AppText variant="bodyMd" className="flex-1">
                  {item.label}
                </AppText>
                <AppText variant="monoSm">{money(item.value)}</AppText>
              </View>
            ))}
          </View>
        </ReportCard>
      ) : null}
      <ReportSectionTitle>By symbol</ReportSectionTitle>
      <ReportList
        emptyText={`No charges in ${scopeLabel}.`}
        rows={summary.feesBySymbol.map((s) => ({
          key: s.symbol,
          label: s.symbol,
          detail: `${tradesWithFees.filter((t) => t.symbol === s.symbol).length} trades with charges`,
          value: money(s.fees),
          valueDetail: formatPct((s.fees / summary.totalFees) * 100),
        }))}
      />
    </ReportScaffold>
  );
}
