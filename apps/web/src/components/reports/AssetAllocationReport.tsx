'use client';

import { useMemo, useRef } from 'react';
import Link from 'next/link';
import { Target } from 'lucide-react';
import { useAllInvestmentLog } from '@/hooks/useInvestmentLog';
import { useHoldings } from '@/hooks/useHoldings';
import { groupInvestmentsBySymbol } from '@repo/shared/logic';
import { ReportContainer } from '@/components/shared/ReportContainer';
import { ExpenseBreakdownChart } from '@/components/shared/ExpenseBreakdownChart';
import { PortfolioAllocationAnalytics } from '@/components/portfolio/PortfolioAllocationAnalytics';
import { ErrorState } from '@/components/shared/QueryState';
import { ReportSkeleton } from '@/components/shared/ReportSkeleton';

export function AssetAllocationReport() {
  const chartRef = useRef<HTMLDivElement>(null);
  const { data: investments, isLoading, error } = useAllInvestmentLog();
  const { data: holdingRows } = useHoldings();

  const holdings = useMemo(() => {
    const livePriceOverrides = Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price]));
    return investments ? groupInvestmentsBySymbol(investments, livePriceOverrides) : [];
  }, [investments, holdingRows]);

  const byAssetType = useMemo(() => {
    const totals = new Map<string, number>();
    for (const h of holdings) {
      totals.set(h.assetType, (totals.get(h.assetType) ?? 0) + h.currentValue);
    }
    return Array.from(totals, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [holdings]);

  const byHolding = useMemo(
    () => holdings.map((h) => ({ name: h.symbol, value: h.currentValue })).sort((a, b) => b.value - a.value),
    [holdings]
  );

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ErrorState error={error} />;

  return (
    <ReportContainer
      title="Asset Allocation"
      description="Portfolio split by asset type and by individual holding."
      excelSheets={[
        { name: 'By Asset Type', rows: byAssetType.map((a) => ({ 'Asset Type': a.name, 'Current Value': a.value })) },
        { name: 'By Holding', rows: byHolding.map((h) => ({ Symbol: h.name, 'Current Value': h.value })) },
      ]}
      chartRef={chartRef}
    >
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-xs">
        <div className="flex items-center gap-2.5">
          <Target className="size-4 text-primary shrink-0" />
          <span className="text-foreground">
            Want to set ideal target percentages (e.g. 10% Gold, 50% Stocks) and get rebalancing recommendations?
          </span>
        </div>
        <Link
          href="/reports/portfolio-diversification"
          className="font-semibold text-primary hover:underline shrink-0 sm:ml-3"
        >
          View Diversification & Targets &rarr;
        </Link>
      </div>

      <PortfolioAllocationAnalytics holdings={holdings} />

      <div ref={chartRef} className="grid gap-4 lg:grid-cols-2">
        <div className="bg-card border-border/60 rounded-2xl border p-5">
          <h2 className="mb-4 text-sm font-semibold">By Asset Type</h2>
          <ExpenseBreakdownChart data={byAssetType} compact emptyMessage="No holdings yet." />
        </div>
        <div className="bg-card border-border/60 rounded-2xl border p-5">
          <h2 className="mb-4 text-sm font-semibold">By Holding</h2>
          <ExpenseBreakdownChart data={byHolding} compact emptyMessage="No holdings yet." />
        </div>
      </div>
    </ReportContainer>
  );
}
