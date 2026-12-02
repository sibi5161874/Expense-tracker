'use client';

import { useMemo, useRef } from 'react';
import { Cell, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { useAllInvestmentLog } from '@/hooks/useInvestmentLog';
import { useHoldings } from '@/hooks/useHoldings';
import { groupInvestmentsBySymbol } from '@repo/shared/logic';
import { ReportContainer } from '@/components/shared/ReportContainer';
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable';
import { ErrorState } from '@/components/shared/QueryState';
import { ReportSkeleton } from '@/components/shared/ReportSkeleton';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';

const PERFORMERS_CONFIG: ChartConfig = {
  returnPct: { label: 'Return %', color: 'var(--success)' },
};

interface PerformerRow {
  symbol: string;
  returnPct: number;
}

export function BestWorstPerformersReport() {
  const chartRef = useRef<HTMLDivElement>(null);
  const { data: investments, isLoading, error } = useAllInvestmentLog();
  const { data: holdingRows } = useHoldings();

  const holdings = useMemo(() => {
    const livePriceOverrides = Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price]));
    const grouped = investments ? groupInvestmentsBySymbol(investments, livePriceOverrides) : [];
    return [...grouped]
      .sort((a, b) => b.returnPct - a.returnPct)
      .map((h) => ({ symbol: h.symbol, returnPct: Number((h.returnPct * 100).toFixed(2)) }));
  }, [investments, holdingRows]);

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ErrorState error={error} />;

  const columns: DataTableColumn<PerformerRow>[] = [
    { id: 'symbol', header: 'Symbol', cell: (h) => <span className="font-medium">{h.symbol}</span> },
    {
      id: 'returnPct',
      header: 'Return %',
      className: 'text-right',
      cell: (h) => <span className={h.returnPct >= 0 ? 'text-success' : 'text-destructive'}>{h.returnPct}%</span>,
      sortValue: (h) => h.returnPct,
    },
  ];

  return (
    <ReportContainer
      title="Best/Worst Performing Holdings"
      description="Holdings ranked by unrealised return %."
      excelSheets={[{ name: 'Performance', rows: holdings.map((h) => ({ Symbol: h.symbol, 'Return %': h.returnPct })) }]}
      chartRef={chartRef}
    >
      {holdings.length === 0 ? (
        <div className="text-muted-foreground rounded-2xl border border-dashed p-12 text-center">
          No holdings found. Add your first investment to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div ref={chartRef} className="bg-card border-border/60 rounded-2xl border p-5 shadow-2xs">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Return % by Holding</h3>
            <ChartContainer
              config={PERFORMERS_CONFIG}
              height={Math.max(220, Math.min(holdings.length * 35, 380))}
              chart={
                <BarChart data={holdings} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid horizontal={false} stroke="var(--border)" strokeOpacity={0.6} />
                  <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="symbol"
                    width={80}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                  />
                  <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent formatter={(v) => `${v}%`} />} />
                  <Bar dataKey="returnPct" radius={[0, 4, 4, 0]} maxBarSize={18}>
                    {holdings.map((h) => (
                      <Cell key={h.symbol} fill={h.returnPct >= 0 ? 'var(--success)' : 'var(--destructive)'} />
                    ))}
                  </Bar>
                </BarChart>
              }
            />
          </div>

          <div className="space-y-3">
            <DataTable
              data={holdings}
              columns={columns}
              getRowId={(h) => h.symbol}
              searchPlaceholder="Search symbol…"
              searchableText={(h) => h.symbol}
            />
          </div>
        </div>
      )}
    </ReportContainer>
  );
}
