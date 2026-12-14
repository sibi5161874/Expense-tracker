import { useMemo } from "react";
import { router } from "expo-router";
import { usePortfolioHoldings } from "@/hooks/usePortfolioHoldings";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, ReportSectionTitle, signTone, type ReportRowData } from "@/components/reports/ReportKit";
import { formatSignedPct } from "@/lib/portfolioView";

const LIST_SIZE = 5;

export default function BestWorstPerformersReportScreen() {
  const money = useMoneyFormatter();
  const { holdings, isLoading, error, refetch } = usePortfolioHoldings();
  const ranked = useMemo(() => holdings.filter((h) => h.unitsHeld > 0 && h.investedCost > 0).sort((a, b) => b.returnPct - a.returnPct), [holdings]);
  const best = ranked.slice(0, LIST_SIZE);
  const worst = [...ranked].reverse().slice(0, LIST_SIZE).filter((h) => !best.includes(h));
  const gainers = ranked.filter((h) => h.unrealisedPnl > 0).length;

  const toRow = (h: (typeof ranked)[number]): ReportRowData => ({
    key: h.symbol,
    label: h.symbol,
    detail: `${money(h.currentValue)} now · ${h.unrealisedPnl >= 0 ? "+" : "-"}${money(Math.abs(h.unrealisedPnl))}`,
    value: formatSignedPct(h.returnPct * 100),
    valueTone: signTone(h.returnPct),
    onPress: () => router.push({ pathname: "/stock-detail", params: { symbol: h.symbol } }),
  });

  const sheets = useMemo(
    () => [
      {
        name: "Performance ranking",
        headers: ["Rank", "Symbol", "Return", "Unrealised P&L (INR)", "Value (INR)"],
        rows: ranked.map((h, i) => ({ Rank: i + 1, Symbol: h.symbol, Return: formatSignedPct(h.returnPct * 100), "Unrealised P&L (INR)": h.unrealisedPnl, "Value (INR)": h.currentValue })),
      },
    ],
    [ranked]
  );

  const top = ranked[0];
  const bottom = ranked[ranked.length - 1];

  return (
    <ReportScaffold
      title="Best & worst performers"
      scope="Open holdings ranked by unrealised return on cost, at live prices where available."
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
      isEmpty={ranked.length === 0}
      emptyTitle="No open holdings to rank"
      emptyDescription="Once you hold something, its return is ranked here."
      emptyAction={{ label: "Open portfolio", onPress: () => router.push("/portfolio") }}
    >
      <ReportHero
        eyebrow="Top performer"
        value={top ? `${top.symbol} ${formatSignedPct(top.returnPct * 100)}` : "—"}
        caption={`${gainers} of ${ranked.length} holdings are in profit`}
        stats={[
          { label: "Best", value: top ? formatSignedPct(top.returnPct * 100) : "—", tone: signTone(top?.returnPct ?? 0) },
          { label: "Worst", value: bottom ? formatSignedPct(bottom.returnPct * 100) : "—", tone: signTone(bottom?.returnPct ?? 0) },
          { label: "Ranked", value: String(ranked.length) },
        ]}
      />
      <ReportSectionTitle>Best</ReportSectionTitle>
      <ReportList rows={best.map(toRow)} />
      {ranked.length > LIST_SIZE ? (
        <>
          <ReportSectionTitle>Worst</ReportSectionTitle>
          <ReportList rows={worst.map(toRow)} />
        </>
      ) : null}
    </ReportScaffold>
  );
}
