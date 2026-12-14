import { useMemo } from "react";
import { router } from "expo-router";
import { usePortfolioHoldings } from "@/hooks/usePortfolioHoldings";
import { useMoneyFormatter } from "@/components/common/AmountText";
import { AppText } from "@/components/common/AppText";
import { RingBreakdown } from "@/components/dashboard/RingBreakdown";
import { ReportCard, ReportHero, ReportList, ReportScaffold, ReportSectionTitle } from "@/components/reports/ReportKit";
import { categorySegments, chartPalette } from "@/lib/chartPalette";
import { formatPct } from "@/lib/cashflowReports";
import { ASSET_FILTER_LABEL, type AssetFilter } from "@/lib/portfolioView";
import { useTheme } from "@/theme/ThemeProvider";

function typeLabel(assetType: string): string {
  return ASSET_FILTER_LABEL[assetType as AssetFilter] ?? assetType;
}

export default function AssetAllocationReportScreen() {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const { holdings, isLoading, error, refetch } = usePortfolioHoldings();
  const open = useMemo(() => holdings.filter((h) => h.unitsHeld > 0 && h.currentValue > 0), [holdings]);
  const total = open.reduce((sum, h) => sum + h.currentValue, 0);
  const palette = chartPalette(theme);

  const byType = useMemo(() => {
    const totals = new Map<string, number>();
    for (const h of open) totals.set(h.assetType, (totals.get(h.assetType) ?? 0) + h.currentValue);
    return [...totals].map(([type, value]) => ({ name: typeLabel(type), value })).sort((a, b) => b.value - a.value);
  }, [open]);
  const byHolding = useMemo(() => [...open].sort((a, b) => b.currentValue - a.currentValue), [open]);
  const top = byHolding[0];

  const sheets = useMemo(
    () => [
      { name: "By asset type", headers: ["Asset type", "Value (INR)", "Share"], rows: byType.map((t) => ({ "Asset type": t.name, "Value (INR)": t.value, Share: formatPct((t.value / total) * 100) })) },
      { name: "By holding", headers: ["Symbol", "Value (INR)", "Share"], rows: byHolding.map((h) => ({ Symbol: h.symbol, "Value (INR)": h.currentValue, Share: formatPct((h.currentValue / total) * 100) })) },
    ],
    [byType, byHolding, total]
  );

  return (
    <ReportScaffold
      title="Asset allocation"
      scope="Open holdings by asset type, at live prices where available."
      sheets={sheets}
      isLoading={isLoading}
      error={error}
      onRefresh={refetch}
      isEmpty={open.length === 0}
      emptyTitle="No open holdings"
      emptyDescription="Log a buy or SIP and the split by asset type appears here."
      emptyAction={{ label: "Open portfolio", onPress: () => router.push("/portfolio") }}
    >
      <ReportHero
        eyebrow={`${byType.length} ${byType.length === 1 ? "asset type" : "asset types"}`}
        value={money(total)}
        caption="Portfolio value"
        stats={[
          { label: "Holdings", value: String(open.length) },
          { label: "Largest type", value: byType[0] ? formatPct((byType[0].value / total) * 100, 0) : "—" },
          { label: "Top holding", value: top ? formatPct((top.currentValue / total) * 100, 0) : "—" },
        ]}
      />
      <ReportCard title="By asset type">
        <RingBreakdown segments={categorySegments(byType, palette)} center={<AppText variant="monoSm">{money(total, true)}</AppText>} />
      </ReportCard>
      <ReportSectionTitle>{`By holding (${byHolding.length})`}</ReportSectionTitle>
      <ReportList
        rows={byHolding.map((h) => ({
          key: h.symbol,
          label: h.symbol,
          detail: typeLabel(h.assetType),
          value: money(h.currentValue),
          valueDetail: formatPct((h.currentValue / total) * 100),
          progress: h.currentValue / (top?.currentValue ?? 1),
          onPress: () => router.push({ pathname: "/stock-detail", params: { symbol: h.symbol } }),
        }))}
      />
    </ReportScaffold>
  );
}
