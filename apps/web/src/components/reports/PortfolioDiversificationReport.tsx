'use client';

import { useMemo, useState, useRef } from 'react';
import { Target, Scale, AlertTriangle, CheckCircle2, TrendingUp, SlidersHorizontal, RefreshCw, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useAllInvestmentLog } from '@/hooks/useInvestmentLog';
import { useHoldings } from '@/hooks/useHoldings';
import { groupInvestmentsBySymbol } from '@repo/shared/logic';
import { formatCurrency, formatCompactCurrency } from '@repo/shared/utils';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useAuth } from '@/contexts/AuthContext';
import { ReportContainer } from '@/components/shared/ReportContainer';
import { StatCard } from '@/components/shared/StatCard';
import { ErrorState } from '@/components/shared/QueryState';
import { ReportSkeleton } from '@/components/shared/ReportSkeleton';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { StatusBadge } from '@/components/shared/StatusBadge';

export type AssetCategory = 'Stock' | 'Mutual Fund' | 'ETF' | 'Other' | 'Crypto' | 'Bond';

interface AssetClassConfig {
  key: AssetCategory;
  label: string;
  description: string;
  color: string;
}

const ASSET_CLASSES: AssetClassConfig[] = [
  { key: 'Stock', label: 'Stocks (Direct Equity)', description: 'Individual shares and equities', color: 'var(--chart-1, #3b82f6)' },
  { key: 'Mutual Fund', label: 'Mutual Funds', description: 'Active and index mutual funds', color: 'var(--chart-2, #10b981)' },
  { key: 'ETF', label: 'ETFs', description: 'Exchange traded funds', color: 'var(--chart-3, #f59e0b)' },
  { key: 'Other', label: 'Gold & Real Assets', description: 'Gold, Sovereign Gold Bonds, Real Estate', color: 'var(--chart-4, #eab308)' },
  { key: 'Bond', label: 'Bonds & Fixed Income', description: 'Govt bonds, corporate debentures, FDs', color: 'var(--chart-5, #8b5cf6)' },
  { key: 'Crypto', label: 'Crypto & Digital Assets', description: 'Bitcoin, Ethereum, digital tokens', color: '#ec4899' },
];

const PRESETS: Record<string, Record<AssetCategory, number>> = {
  balanced: {
    Stock: 40,
    'Mutual Fund': 30,
    ETF: 10,
    Other: 10,
    Bond: 10,
    Crypto: 0,
  },
  growth: {
    Stock: 50,
    'Mutual Fund': 25,
    ETF: 10,
    Crypto: 5,
    Other: 10,
    Bond: 0,
  },
  conservative: {
    Stock: 20,
    'Mutual Fund': 20,
    Bond: 35,
    Other: 20,
    ETF: 5,
    Crypto: 0,
  },
};

const DEFAULT_TARGETS: Record<AssetCategory, number> = PRESETS.balanced!;

export function PortfolioDiversificationReport() {
  const chartRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const { currency } = useCurrency();
  const { data: investments, isLoading, error } = useAllInvestmentLog();

  const storageKey = `kashmap_diversification_targets_${user?.id ?? 'guest'}`;

  const [targets, setTargets] = useState<Record<AssetCategory, number>>(() => {
    if (typeof window === 'undefined') return DEFAULT_TARGETS;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_TARGETS;
  });

  const saveTargets = (next: Record<AssetCategory, number>) => {
    setTargets(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // storage unavailable
    }
  };

  const { data: holdingRows } = useHoldings();

  const holdings = useMemo(() => {
    const livePriceOverrides = Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price]));
    return investments ? groupInvestmentsBySymbol(investments, livePriceOverrides) : [];
  }, [investments, holdingRows]);

  const totalPortfolioValue = useMemo(
    () => holdings.reduce((sum, h) => sum + (h.currentValue || 0), 0),
    [holdings]
  );

  const actualByAssetType = useMemo(() => {
    const totals: Record<AssetCategory, number> = {
      Stock: 0,
      'Mutual Fund': 0,
      ETF: 0,
      Other: 0,
      Bond: 0,
      Crypto: 0,
    };
    for (const h of holdings) {
      const type = (h.assetType as AssetCategory) || 'Stock';
      if (totals[type] !== undefined) {
        totals[type] += h.currentValue || 0;
      } else {
        totals.Other += h.currentValue || 0;
      }
    }
    return totals;
  }, [holdings]);

  const totalTargetPct = useMemo(
    () => Object.values(targets).reduce((sum, v) => sum + (Number(v) || 0), 0),
    [targets]
  );

  const assetAnalysis = useMemo(() => {
    return ASSET_CLASSES.map((asset) => {
      const actualValue = actualByAssetType[asset.key] || 0;
      const actualPct = totalPortfolioValue > 0 ? (actualValue / totalPortfolioValue) * 100 : 0;
      const targetPct = targets[asset.key] ?? 0;
      const targetValue = (targetPct / 100) * totalPortfolioValue;
      const driftPct = actualPct - targetPct;
      const valueDelta = targetValue - actualValue; // positive means need to buy, negative means overweight

      let status: 'balanced' | 'overweight' | 'underweight' = 'balanced';
      if (driftPct > 2) status = 'overweight';
      else if (driftPct < -2) status = 'underweight';

      return {
        ...asset,
        actualValue,
        actualPct,
        targetPct,
        targetValue,
        driftPct,
        valueDelta,
        status,
      };
    });
  }, [actualByAssetType, targets, totalPortfolioValue]);

  const maxDrift = useMemo(() => {
    let max = 0;
    let worstAsset = '';
    for (const a of assetAnalysis) {
      if (Math.abs(a.driftPct) > Math.abs(max)) {
        max = a.driftPct;
        worstAsset = a.label;
      }
    }
    return { max, worstAsset };
  }, [assetAnalysis]);

  const healthScore = useMemo(() => {
    const absDrift = Math.abs(maxDrift.max);
    if (absDrift <= 3) return { label: 'Well Balanced', tone: 'success' as const, desc: 'Portfolio closely adheres to your target model.' };
    if (absDrift <= 8) return { label: 'Moderate Drift', tone: 'warning' as const, desc: 'Some assets have drifted slightly from targets.' };
    return { label: 'Rebalance Needed', tone: 'destructive' as const, desc: 'Significant deviation from target allocation.' };
  }, [maxDrift]);

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ErrorState error={error} />;

  return (
    <ReportContainer
      title="Portfolio Diversification & Targets"
      description="Define ideal target allocation percentages per asset class, identify drift, and view disciplined rebalancing recommendations."
      excelSheets={[
        {
          name: 'Diversification Analysis',
          rows: assetAnalysis.map((a) => ({
            'Asset Class': a.label,
            'Actual Value': a.actualValue,
            'Actual %': Number(a.actualPct.toFixed(2)),
            'Target %': a.targetPct,
            'Target Value': Number(a.targetValue.toFixed(2)),
            'Drift %': Number(a.driftPct.toFixed(2)),
            'Rebalance Action (₹)': Number(a.valueDelta.toFixed(2)),
            Status: a.status.toUpperCase(),
          })),
        },
      ]}
      chartRef={chartRef}
    >
      <div className="space-y-6" ref={chartRef}>
        {/* KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Portfolio Value"
            value={formatCurrency(totalPortfolioValue, currency)}
            icon={Scale}
            tone="info"
          />
          <StatCard
            label="Diversification Health"
            value={healthScore.label}
            icon={healthScore.tone === 'success' ? CheckCircle2 : AlertTriangle}
            tone={healthScore.tone}
          />
          <StatCard
            label="Max Asset Drift"
            value={`${maxDrift.max >= 0 ? '+' : ''}${maxDrift.max.toFixed(1)}%`}
            icon={TrendingUp}
            tone={Math.abs(maxDrift.max) > 5 ? 'warning' : 'neutral'}
          />
          <StatCard
            label="Total Target Allocated"
            value={`${totalTargetPct}%`}
            icon={Target}
            tone={totalTargetPct === 100 ? 'success' : 'warning'}
          />
        </div>

        {/* Target Allocation Presets & Controls */}
        <div className="bg-card border-border/60 rounded-2xl border p-5 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-primary" />
                Target Allocation Model
              </h2>
              <p className="text-muted-foreground text-xs">
                Set how much of your total net investments should be allocated to each asset class (must sum to 100%).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground text-xs font-medium mr-1">Presets:</span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs rounded-lg"
                onClick={() => saveTargets(PRESETS.growth!)}
              >
                Growth (75/20/5)
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs rounded-lg"
                onClick={() => saveTargets(PRESETS.balanced!)}
              >
                Balanced (70/20/10)
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs rounded-lg"
                onClick={() => saveTargets(PRESETS.conservative!)}
              >
                Conservative
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground rounded-lg"
                onClick={() => saveTargets(DEFAULT_TARGETS)}
                title="Reset to default"
              >
                <RefreshCw className="size-3.5 mr-1" />
                Reset
              </Button>
            </div>
          </div>

          {/* Allocation Sliders */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-2">
            {assetAnalysis.map((asset) => (
              <div key={asset.key} className="bg-muted/30 border border-border/50 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: asset.color }} />
                    <span className="text-xs font-semibold">{asset.label}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={asset.targetPct}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                        saveTargets({ ...targets, [asset.key]: val });
                      }}
                      className="w-12 h-6 text-right font-mono text-xs bg-surface border border-input rounded px-1.5 focus:outline-none"
                    />
                    <span className="text-muted-foreground text-xs font-mono">%</span>
                  </div>
                </div>

                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={[asset.targetPct]}
                  onValueChange={([val]) => {
                    if (val !== undefined) saveTargets({ ...targets, [asset.key]: val });
                  }}
                  className="py-1"
                />

                <div className="flex justify-between items-center text-[11px] text-muted-foreground">
                  <span>Actual: {asset.actualPct.toFixed(1)}%</span>
                  <span>Target Val: {formatCompactCurrency(asset.targetValue, currency)}</span>
                </div>
              </div>
            ))}
          </div>

          {totalTargetPct !== 100 && (
            <div className="flex items-center gap-2 rounded-lg bg-warning/10 border border-warning/30 p-2.5 text-xs text-warning-foreground font-medium">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>
                Your target model adds up to {totalTargetPct}%. Adjust individual weights so the total equals 100% for optimal rebalancing.
              </span>
            </div>
          )}
        </div>

        {/* Allocation Comparison Table & Drift */}
        <div className="bg-card border-border/60 rounded-2xl border p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold">Actual vs Target Breakdown</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border/70 text-muted-foreground font-medium">
                  <th className="pb-2.5 pl-1">Asset Class</th>
                  <th className="pb-2.5 text-right">Current Value</th>
                  <th className="pb-2.5 text-right">Current %</th>
                  <th className="pb-2.5 text-right">Target %</th>
                  <th className="pb-2.5 px-4 min-w-[160px]">Allocation Comparison</th>
                  <th className="pb-2.5 text-center">Drift</th>
                  <th className="pb-2.5 pr-1 text-right">Rebalance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {assetAnalysis.map((asset) => (
                  <tr key={asset.key} className="hover:bg-muted/20 transition-colors">
                    <td className="py-3 pl-1 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full" style={{ backgroundColor: asset.color }} />
                        <span>{asset.label}</span>
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">
                      {formatCurrency(asset.actualValue, currency)}
                    </td>
                    <td className="py-3 text-right font-mono font-medium">
                      {asset.actualPct.toFixed(1)}%
                    </td>
                    <td className="py-3 text-right font-mono font-medium text-muted-foreground">
                      {asset.targetPct}%
                    </td>
                    <td className="py-3 px-4">
                      {/* Visual dual-progress bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-muted-foreground/80 leading-none">
                          <span>Actual</span>
                          <span>{asset.actualPct.toFixed(0)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted/60 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, asset.actualPct)}%`,
                              backgroundColor: asset.color,
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-muted-foreground/80 leading-none pt-0.5">
                          <span>Target</span>
                          <span>{asset.targetPct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-foreground/30 transition-all"
                            style={{ width: `${Math.min(100, asset.targetPct)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-center">
                      <StatusBadge
                        tone={
                          asset.status === 'balanced'
                            ? 'success'
                            : asset.status === 'overweight'
                              ? 'warning'
                              : 'info'
                        }
                      >
                        {asset.driftPct >= 0 ? `+${asset.driftPct.toFixed(1)}%` : `${asset.driftPct.toFixed(1)}%`}
                      </StatusBadge>
                    </td>
                    <td className="py-3 pr-1 text-right font-mono tabular-nums">
                      {asset.status === 'balanced' ? (
                        <span className="text-muted-foreground text-[11px] font-sans">On Target</span>
                      ) : asset.valueDelta > 0 ? (
                        <span className="text-info font-medium flex items-center justify-end gap-1">
                          <ArrowUpRight className="size-3.5" />
                          Invest +{formatCompactCurrency(asset.valueDelta, currency)}
                        </span>
                      ) : (
                        <span className="text-warning font-medium flex items-center justify-end gap-1">
                          <ArrowDownRight className="size-3.5" />
                          Over by {formatCompactCurrency(Math.abs(asset.valueDelta), currency)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actionable Rebalancing Plan */}
        <div className="bg-card border-border/60 rounded-2xl border p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="size-4 text-success" />
            Disciplined Rebalancing Guide
          </h2>
          <p className="text-muted-foreground text-xs">
            To align your portfolio with your target allocation without triggering unnecessary capital gains tax:
          </p>
          <div className="grid gap-3 sm:grid-cols-2 pt-1">
            <div className="bg-muted/20 border border-border/40 rounded-xl p-3.5 space-y-1.5">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-info" />
                Underweight Assets (Direct Next Inflows)
              </span>
              <p className="text-xs text-muted-foreground">
                Channel your upcoming monthly SIPs and fresh cash towards these underweight asset classes first:
              </p>
              <ul className="text-xs space-y-1 pt-1 list-disc pl-4 text-foreground/90 font-medium">
                {assetAnalysis
                  .filter((a) => a.valueDelta > 0 && a.status === 'underweight')
                  .map((a) => (
                    <li key={a.key}>
                      {a.label}: allocate approx. <span className="text-info font-bold">{formatCurrency(a.valueDelta, currency)}</span>
                    </li>
                  ))}
                {assetAnalysis.filter((a) => a.valueDelta > 0 && a.status === 'underweight').length === 0 && (
                  <li className="list-none -ml-4 text-muted-foreground">None — no assets are significantly underweight.</li>
                )}
              </ul>
            </div>

            <div className="bg-muted/20 border border-border/40 rounded-xl p-3.5 space-y-1.5">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-warning" />
                Overweight Assets (Pause or Trim)
              </span>
              <p className="text-xs text-muted-foreground">
                These asset classes currently exceed your target percentage. Pause new capital additions:
              </p>
              <ul className="text-xs space-y-1 pt-1 list-disc pl-4 text-foreground/90 font-medium">
                {assetAnalysis
                  .filter((a) => a.valueDelta < 0 && a.status === 'overweight')
                  .map((a) => (
                    <li key={a.key}>
                      {a.label}: currently overweight by <span className="text-warning font-bold">{formatCurrency(Math.abs(a.valueDelta), currency)}</span>
                    </li>
                  ))}
                {assetAnalysis.filter((a) => a.valueDelta < 0 && a.status === 'overweight').length === 0 && (
                  <li className="list-none -ml-4 text-muted-foreground">None — no assets are significantly overweight.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </ReportContainer>
  );
}
