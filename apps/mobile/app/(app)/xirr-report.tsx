import { useMemo } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { computePortfolioXirr } from "@repo/shared/logic";
import { usePortfolioHoldings } from "@/hooks/usePortfolioHoldings";
import { useBenchmarkHistory } from "@/hooks/useBenchmarkHistory";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { ReportHero, ReportList, ReportScaffold, ReportSectionTitle, heroColors, signTone } from "@/components/reports/ReportKit";
import { formatSignedPct } from "@/lib/portfolioView";
import { formatShortDate } from "@/lib/cashflowReports";
import { useTheme } from "@/theme/ThemeProvider";

const NIFTY_TICKER = "^NSEI";

function formatXirr(pct: number | null): string {
  return pct === null ? "—" : formatSignedPct(pct);
}

export default function XirrReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { holdings, investments, isLoading, error, refetch } = usePortfolioHoldings();
  const nifty = useBenchmarkHistory(NIFTY_TICKER, "1y");

  const report = useMemo(
    () =>
      computePortfolioXirr(
        investments,
        holdings.map((h) => ({ symbol: h.symbol, shares: h.unitsHeld, current_price: h.currentPrice, current_value: h.currentValue }))
      ),
    [investments, holdings]
  );
  const ranked = useMemo(
    () => [...report.holdings].filter((h) => h.totalInvested > 0).sort((a, b) => (b.xirrPct ?? -Infinity) - (a.xirrPct ?? -Infinity)),
    [report.holdings]
  );

  const niftyOneYear = useMemo(() => {
    const points = nifty.data ?? [];
    const first = points[0];
    const last = points[points.length - 1];
    if (!first || !last || first.close <= 0 || points.length < 2) return null;
    return ((last.close - first.close) / first.close) * 100;
  }, [nifty.data]);

  const sheets = useMemo(
    () => [
      {
        name: "XIRR",
        headers: ["Holding", "Invested (INR)", "Realised + dividends (INR)", "Current value (INR)", "XIRR"],
        rows: [
          { Holding: "Portfolio", "Invested (INR)": report.totalInvested, "Realised + dividends (INR)": report.totalRealizedAndDividends, "Current value (INR)": report.currentPortfolioValue, XIRR: formatXirr(report.portfolioXirrPct) },
          ...ranked.map((h) => ({ Holding: h.symbol, "Invested (INR)": h.totalInvested, "Realised + dividends (INR)": h.totalRealized + h.totalDividends, "Current value (INR)": h.currentValue, XIRR: formatXirr(h.xirrPct) })),
        ],
      },
    ],
    [report, ranked]
  );

  const hero = heroColors(theme);
  const xirr = report.portfolioXirrPct;

  return (
    <ReportScaffold
      title="XIRR returns"
      scope="Annualised return that accounts for when each rupee went in and came out."
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
      isEmpty={ranked.length === 0}
      emptyTitle="No investments to measure"
      emptyDescription="XIRR needs at least one buy in your investment log."
      emptyAction={{ label: "Open investment log", onPress: () => router.push("/investments") }}
    >
      <ReportHero
        eyebrow="Portfolio XIRR"
        value={formatXirr(xirr)}
        caption={xirr === null ? "Not enough history to annualise yet" : `${money(report.totalInvested)} invested, worth ${money(report.currentPortfolioValue)} now`}
        stats={[
          { label: "Invested", value: money(report.totalInvested, true) },
          { label: "Value now", value: money(report.currentPortfolioValue, true) },
          { label: "Realised + div.", value: money(report.totalRealizedAndDividends, true), tone: "positive" },
        ]}
        footer={
          niftyOneYear !== null ? (
            <View className="flex-row items-center justify-between rounded-nested px-4 py-3" style={{ borderWidth: 1, borderColor: hero.divider }}>
              <AppText variant="bodyMd" style={{ color: hero.muted }}>
                Nifty 50, last 12 months
              </AppText>
              <AppText variant="monoMd" style={{ color: hero.fg }}>
                {formatSignedPct(niftyOneYear)}
              </AppText>
            </View>
          ) : null
        }
      />
      <ReportSectionTitle>Ranked by XIRR</ReportSectionTitle>
      <ReportList
        rows={ranked.map((h) => ({
          key: h.symbol,
          label: h.symbol,
          detail: `${money(h.totalInvested, true)} → ${money(h.currentValue + h.totalRealized + h.totalDividends, true)}${h.firstDate ? ` · since ${formatShortDate(h.firstDate)}` : ""}`,
          value: formatXirr(h.xirrPct),
          valueTone: signTone(h.xirrPct ?? 0),
          onPress: () => router.push({ pathname: "/stock-detail", params: { symbol: h.symbol } }),
        }))}
      />
    </ReportScaffold>
  );
}
