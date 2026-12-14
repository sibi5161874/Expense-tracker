import { useMemo } from "react";
import { router } from "expo-router";
import { getFinancialYear } from "@repo/shared/logic";
import { useAllInvestmentLog } from "@/hooks/useInvestmentLog";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { ReportHero, ReportList, ReportScaffold, ReportSectionTitle } from "@/components/reports/ReportKit";
import { formatPct, formatShortDate } from "@/lib/cashflowReports";
import { isoDaysAgo } from "@/lib/transactionSheet";

export default function DividendIncomeReportScreen() {
  const money = useMoneyFormatter();
  const { data, isLoading, error, refetch } = useAllInvestmentLog();
  const currentFy = getFinancialYear(isoDaysAgo(0));

  const { bySymbol, byFy, total, thisFy, payouts } = useMemo(() => {
    // For DIVIDEND rows the log stores the payout amount in `price`, as the web report reads it.
    const dividends = (data ?? []).filter((i) => i.action === "DIVIDEND");
    const symbolTotals = new Map<string, { amount: number; count: number; last: string }>();
    const fyTotals = new Map<string, number>();
    for (const d of dividends) {
      const entry = symbolTotals.get(d.symbol) ?? { amount: 0, count: 0, last: d.date };
      entry.amount += d.price;
      entry.count += 1;
      if (d.date > entry.last) entry.last = d.date;
      symbolTotals.set(d.symbol, entry);
      const fy = getFinancialYear(d.date);
      fyTotals.set(fy, (fyTotals.get(fy) ?? 0) + d.price);
    }
    return {
      bySymbol: [...symbolTotals].map(([symbol, v]) => ({ symbol, ...v })).sort((a, b) => b.amount - a.amount),
      byFy: [...fyTotals].map(([fy, amount]) => ({ fy, amount })).sort((a, b) => b.fy.localeCompare(a.fy)),
      total: dividends.reduce((sum, d) => sum + d.price, 0),
      thisFy: fyTotals.get(currentFy) ?? 0,
      payouts: dividends.length,
    };
  }, [data, currentFy]);

  const sheets = useMemo(
    () => [
      { name: "By holding", headers: ["Symbol", "Payouts", "Total (INR)"], rows: bySymbol.map((s) => ({ Symbol: s.symbol, Payouts: s.count, "Total (INR)": s.amount })) },
      { name: "By financial year", headers: ["Financial year", "Total (INR)"], rows: byFy.map((f) => ({ "Financial year": f.fy, "Total (INR)": f.amount })) },
    ],
    [bySymbol, byFy]
  );

  return (
    <ReportScaffold
      title="Dividend income"
      scope="Dividends logged in your investment log, all time."
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={() => void refetch()}
      isEmpty={payouts === 0}
      emptyTitle="No dividends logged"
      emptyDescription="Record a dividend from the investment log and it is totalled here by holding and financial year."
      emptyAction={{ label: "Open investment log", onPress: () => router.push("/investments") }}
    >
      <ReportHero
        eyebrow={currentFy}
        value={money(thisFy)}
        caption="Dividends this financial year"
        stats={[
          { label: "All time", value: money(total, true), tone: "positive" },
          { label: "Payouts", value: String(payouts) },
          { label: "Holdings", value: String(bySymbol.length) },
        ]}
      />
      <ReportSectionTitle>By holding</ReportSectionTitle>
      <ReportList
        rows={bySymbol.map((s) => ({
          key: s.symbol,
          label: s.symbol,
          detail: `${s.count} ${s.count === 1 ? "payout" : "payouts"} · last ${formatShortDate(s.last)}`,
          value: money(s.amount),
          valueTone: "positive" as const,
          valueDetail: formatPct((s.amount / total) * 100),
        }))}
      />
      <ReportSectionTitle>By financial year</ReportSectionTitle>
      <ReportList rows={byFy.map((f) => ({ key: f.fy, label: f.fy, value: money(f.amount) }))} />
    </ReportScaffold>
  );
}
