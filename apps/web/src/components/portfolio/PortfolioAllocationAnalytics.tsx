'use client';

import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart } from 'recharts';
import type { SymbolHolding } from '@repo/shared/logic';
import { formatINR } from '@repo/shared/utils/currency';
import { cn } from '@/lib/utils';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Checkbox } from '@/components/ui/checkbox';

const PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
];

const SECTOR_MAP: Record<string, string> = {
  HDFCBANK: 'Financial Services',
  ICICIBANK: 'Financial Services',
  SBIN: 'Financial Services',
  KOTAKBANK: 'Financial Services',
  AXISBANK: 'Financial Services',
  BAJFINANCE: 'Financial Services',
  BAJAJFINSV: 'Financial Services',
  INDUSINDBK: 'Financial Services',
  SBILIFE: 'Financial Services',
  HDFCLIFE: 'Financial Services',
  JIOFIN: 'Financial Services',
  SHRIRAMFIN: 'Financial Services',
  TCS: 'IT & Software',
  INFY: 'IT & Software',
  HCLTECH: 'IT & Software',
  WIPRO: 'IT & Software',
  TECHM: 'IT & Software',
  LTIM: 'IT & Software',
  PERSISTENT: 'IT & Software',
  RELIANCE: 'Energy',
  ONGC: 'Energy',
  NTPC: 'Utilities',
  POWERGRID: 'Utilities',
  COALINDIA: 'Energy',
  BPCL: 'Energy',
  IOC: 'Energy',
  GAIL: 'Energy',
  ITC: 'FMCG',
  HINDUNILVR: 'FMCG',
  NESTLEIND: 'FMCG',
  BRITANNIA: 'FMCG',
  TATACONSUM: 'FMCG',
  VBL: 'FMCG',
  SUNPHARMA: 'Healthcare',
  CIPLA: 'Healthcare',
  DRREDDY: 'Healthcare',
  APOLLOHOSP: 'Healthcare',
  DIVISLAB: 'Healthcare',
  MARUTI: 'Automobile',
  'M&M': 'Automobile',
  TATAMOTORS: 'Automobile',
  'BAJAJ-AUTO': 'Automobile',
  EICHERMOT: 'Automobile',
  HEROMOTOCO: 'Automobile',
  TVSMOTOR: 'Automobile',
  LT: 'Industrials',
  BEL: 'Industrials',
  HAL: 'Industrials',
  SIEMENS: 'Industrials',
  ABB: 'Industrials',
  BHARTIARTL: 'Telecom',
  ZOMATO: 'Consumer Tech',
  TRENT: 'Retail',
  TITAN: 'Consumer Durables',
  ASIANPAINT: 'Materials',
  ULTRACEMCO: 'Materials',
  JSWSTEEL: 'Metals',
  TATASTEEL: 'Metals',
  HINDALCO: 'Metals',
  GOLDBEES: 'Gold ETF',
  NIFTYBEES: 'Index ETF',
};

function inferSector(holding: SymbolHolding): string {
  const clean = holding.symbol.replace(/\.(NS|BO)$/i, '').toUpperCase();
  if (SECTOR_MAP[clean]) return SECTOR_MAP[clean]!;
  if (holding.assetType === 'Mutual Fund') return 'Mutual Funds';
  if (holding.assetType === 'ETF') return 'ETFs';
  if (holding.assetType === 'Crypto') return 'Crypto';
  if (holding.assetType === 'Bond') return 'Debt / Bonds';
  return 'Other';
}

interface Slice {
  name: string;
  value: number;
}

function DonutCard({
  centerLabel,
  slices,
  total,
}: {
  centerLabel: string;
  slices: Slice[];
  total: number;
}) {
  const config: ChartConfig = Object.fromEntries(
    slices.map((s, i) => [s.name, { label: s.name, color: PALETTE[i % PALETTE.length] }])
  );

  if (slices.length === 0 || total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border/50 bg-muted/20 p-6 min-h-[220px] text-center">
        <span className="text-xs font-medium text-muted-foreground">{centerLabel}</span>
        <span className="text-xs text-muted-foreground/70 mt-1">No data for current filter</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
      <div className="relative w-[176px] shrink-0">
        <ChartContainer
          config={config}
          height={176}
          chart={
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={76}
                paddingAngle={2}
              >
                {slices.map((entry, i) => (
                  <Cell
                    key={entry.name}
                    fill={PALETTE[i % PALETTE.length]}
                    stroke="var(--card)"
                    strokeWidth={1.5}
                  />
                ))}
              </Pie>
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(val) => {
                      const num = Number(val);
                      const pct = total > 0 ? ((num / total) * 100).toFixed(2) : '0.00';
                      return `${formatINR(num)} (${pct}%)`;
                    }}
                    hideLabel
                  />
                }
              />
            </PieChart>
          }
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center">
          <span className="text-xs font-medium text-muted-foreground">{centerLabel}</span>
        </div>
      </div>

      <ul className="w-full max-h-[168px] overflow-y-auto pr-1 space-y-2 text-xs">
        {slices.map((entry, i) => {
          const pct = total > 0 ? ((entry.value / total) * 100).toFixed(2) : '0.00';
          return (
            <li key={entry.name} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: PALETTE[i % PALETTE.length] }}
                />
                <span className="truncate text-foreground">{entry.name}</span>
              </span>
              <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface PortfolioAllocationAnalyticsProps {
  holdings: SymbolHolding[];
  displayNames?: Record<string, string>;
}

export function PortfolioAllocationAnalytics({
  holdings,
  displayNames,
}: PortfolioAllocationAnalyticsProps) {
  const [basis, setBasis] = useState<'current' | 'invested'>('current');
  const [includeFundsAndEtfs, setIncludeFundsAndEtfs] = useState(true);

  const filteredHoldings = useMemo(() => {
    if (includeFundsAndEtfs) return holdings;
    return holdings.filter((h) => h.assetType !== 'Mutual Fund' && h.assetType !== 'ETF');
  }, [holdings, includeFundsAndEtfs]);

  const { totalInvested, totalCurrent, totalPnl, pnlPct, byAssetClass, bySector, byHolding, basisTotal } =
    useMemo(() => {
      let inv = 0;
      let cur = 0;
      const assetMap = new Map<string, number>();
      const sectorMap = new Map<string, number>();
      const stockMap = new Map<string, number>();

      for (const h of filteredHoldings) {
        inv += h.invested;
        cur += h.currentValue;
        const val = basis === 'current' ? h.currentValue : h.invested;
        if (val <= 0) continue;

        const assetLabel = h.assetType || 'Stock';
        assetMap.set(assetLabel, (assetMap.get(assetLabel) ?? 0) + val);

        const sectorLabel = inferSector(h);
        sectorMap.set(sectorLabel, (sectorMap.get(sectorLabel) ?? 0) + val);

        const stockLabel = displayNames?.[h.symbol] || h.symbol.replace(/\.(NS|BO)$/i, '');
        stockMap.set(stockLabel, (stockMap.get(stockLabel) ?? 0) + val);
      }

      const toSorted = (m: Map<string, number>): Slice[] =>
        Array.from(m, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

      const pnl = cur - inv;
      const pct = inv > 0 ? (pnl / inv) * 100 : 0;

      return {
        totalInvested: inv,
        totalCurrent: cur,
        totalPnl: pnl,
        pnlPct: pct,
        byAssetClass: toSorted(assetMap),
        bySector: toSorted(sectorMap),
        byHolding: toSorted(stockMap),
        basisTotal: basis === 'current' ? cur : inv,
      };
    }, [filteredHoldings, basis, displayNames]);

  return (
    <div className="bg-card border-border/60 rounded-2xl border p-5 space-y-5">
      {/* Top Summary Strip (Invested / Current / P&L) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-border/50 pb-4">
        <div>
          <span className="text-xs text-muted-foreground block">Invested</span>
          <span className="font-mono text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
            {formatINR(totalInvested)}
          </span>
        </div>
        <div>
          <span className="text-xs text-muted-foreground block">Current</span>
          <span className="font-mono text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
            {formatINR(totalCurrent)}
          </span>
        </div>
        <div>
          <span className="text-xs text-muted-foreground block">P&amp;L</span>
          <div className="flex items-baseline gap-2">
            <span
              className={cn(
                'font-mono text-xl sm:text-2xl font-semibold tabular-nums',
                totalPnl >= 0 ? 'text-success' : 'text-destructive'
              )}
            >
              {totalPnl >= 0 ? '+' : ''}
              {formatINR(totalPnl)}
            </span>
            <span
              className={cn(
                'font-mono text-xs font-medium tabular-nums',
                pnlPct >= 0 ? 'text-success' : 'text-destructive'
              )}
            >
              ({pnlPct >= 0 ? '+' : ''}
              {pnlPct.toFixed(2)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Controls: Current vs Invested + Include MFs/ETFs */}
      <div className="flex flex-wrap items-center gap-4">
        <ToggleGroup
          value={basis}
          onValueChange={(v) => setBasis(v as 'current' | 'invested')}
          size="sm"
          aria-label="Allocation valuation basis"
        >
          <ToggleGroupItem value="current">Current</ToggleGroupItem>
          <ToggleGroupItem value="invested">Invested</ToggleGroupItem>
        </ToggleGroup>

        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
          <Checkbox
            checked={includeFundsAndEtfs}
            onCheckedChange={(checked) => setIncludeFundsAndEtfs(Boolean(checked))}
          />
          <span>Include Mutual Funds &amp; ETFs</span>
        </label>
      </div>

      {/* 3-Donut Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1">
        <DonutCard centerLabel="Asset Class" slices={byAssetClass} total={basisTotal} />
        <DonutCard centerLabel="Sectors" slices={bySector} total={basisTotal} />
        <DonutCard centerLabel="Stocks" slices={byHolding} total={basisTotal} />
      </div>
    </div>
  );
}
