import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { computeCapitalGains, type MatchedTrade } from "@repo/shared/logic";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { Chip } from "@/components/common/Chip";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { ReportHero, ReportList, ReportScaffold, signTone } from "@/components/reports/ReportKit";
import { formatShortDate } from "@/lib/cashflowReports";

type TaxFilter = "all" | "STCG" | "LTCG";

const TAX_OPTIONS = [
  { value: "all", label: "All" },
  { value: "STCG", label: "STCG" },
  { value: "LTCG", label: "LTCG" },
];

function net(trades: MatchedTrade[], type: MatchedTrade["taxType"]): number {
  return trades.filter((t) => t.taxType === type).reduce((sum, t) => sum + t.gain, 0);
}

function holdingLabel(days: number): string {
  if (days >= 365) return `${(days / 365).toFixed(1)} yr held`;
  return `${days} ${days === 1 ? "day" : "days"} held`;
}

export default function CapitalGainsReportScreen() {
  const money = useMoneyFormatter();
  const { data, isLoading, error, refetch } = useAllInvestmentLog();
  const report = useMemo(() => computeCapitalGains(data ?? []), [data]);
  const fys = useMemo(() => [...report.availableFYs].sort((a, b) => b.localeCompare(a)), [report.availableFYs]);
  const [fy, setFy] = useState<string | null>(null);
  const [taxFilter, setTaxFilter] = useState<TaxFilter>("all");

  const selectedFy = fy ?? fys[0] ?? "all";
  const trades = selectedFy === "all" ? report.allTrades : report.summariesByFY[selectedFy]?.trades ?? [];
  const stcg = net(trades, "STCG");
  const ltcg = net(trades, "LTCG");
  const losses = trades.filter((t) => t.gain < 0).reduce((sum, t) => sum + t.gain, 0);
  const visible = [...(taxFilter === "all" ? trades : trades.filter((t) => t.taxType === taxFilter))].sort((a, b) => b.sellDate.localeCompare(a.sellDate));
  const scopeLabel = selectedFy === "all" ? "All years" : selectedFy;

  const sheets = useMemo(
    () => [
      {
        name: "Summary",
        headers: ["Metric", "Amount (INR)"],
        rows: [
          { Metric: "Period", "Amount (INR)": scopeLabel },
          { Metric: "Sell proceeds", "Amount (INR)": trades.reduce((s, t) => s + t.sellProceeds, 0) },
          { Metric: "Cost basis", "Amount (INR)": trades.reduce((s, t) => s + t.buyCost, 0) },
          { Metric: "Net STCG", "Amount (INR)": stcg },
          { Metric: "Net LTCG", "Amount (INR)": ltcg },
          { Metric: "Total net gains", "Amount (INR)": stcg + ltcg },
        ],
      },
      {
        name: "Matched trades",
        headers: ["Symbol", "Type", "Buy date", "Sell date", "Qty", "Cost (INR)", "Proceeds (INR)", "Gain (INR)", "FY"],
        rows: trades.map((t) => ({
          Symbol: t.symbol,
          Type: t.taxType,
          "Buy date": t.buyDate,
          "Sell date": t.sellDate,
          Qty: t.quantity,
          "Cost (INR)": t.buyCost,
          "Proceeds (INR)": t.sellProceeds,
          "Gain (INR)": t.gain,
          FY: t.financialYear,
        })),
      },
    ],
    [trades, stcg, ltcg, scopeLabel]
  );

  const signed = (value: number) => `${value > 0 ? "+" : ""}${value < 0 ? "-" : ""}${money(Math.abs(value))}`;

  return (
    <ReportScaffold
      title="Capital gains"
      scope="Realised gains from sells, matched first-in first-out. Check figures with your broker's tax P&L before filing."
      exportTitle={`Capital gains ${scopeLabel}`}
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={report.allTrades.length === 0}
      emptyTitle="No realised gains yet"
      emptyDescription="Gains appear here once you log a sell against an earlier buy."
      emptyAction={{ label: "Open investment log", onPress: () => router.push("/investments") }}
      controls={
        report.allTrades.length > 0 ? (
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
        value={signed(stcg + ltcg)}
        caption={`Net capital gains from ${trades.length} matched ${trades.length === 1 ? "sale" : "sales"}`}
        stats={[
          { label: "Short term", value: signed(stcg), tone: signTone(stcg) },
          { label: "Long term", value: signed(ltcg), tone: signTone(ltcg) },
          { label: "Losses booked", value: losses < 0 ? signed(losses) : money(0), tone: losses < 0 ? "negative" : "default" },
        ]}
      />
      <View>
        <SegmentedControl options={TAX_OPTIONS} value={taxFilter} onChange={(v) => setTaxFilter(v as TaxFilter)} />
      </View>
      <ReportList
        emptyText={`No ${taxFilter === "all" ? "" : `${taxFilter} `}sales in ${scopeLabel}.`}
        rows={visible.map((t, i) => ({
          key: `${t.symbol}-${t.buyDate}-${t.sellDate}-${i}`,
          label: `${t.symbol} · ${t.taxType}`,
          detail: `${formatShortDate(t.buyDate)} → ${formatShortDate(t.sellDate)} · ${holdingLabel(t.holdingDays)}`,
          value: signed(t.gain),
          valueTone: signTone(t.gain),
          valueDetail: `${t.quantity} units`,
        }))}
      />
    </ReportScaffold>
  );
}
