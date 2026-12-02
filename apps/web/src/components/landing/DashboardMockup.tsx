'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  ShieldCheck,
  ChevronDown,
  FolderLock,
} from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { usePrefersReducedMotion } from '@/lib/animate';

type RangeKey = '1Y' | '3Y' | '5Y' | 'Max';

const RANGE_DATA: Record<
  RangeKey,
  {
    deltaLabel: string;
    path: string;
    areaPath: string;
    tooltip: string;
    xirr: string;
  }
> = {
  '1Y': {
    deltaLabel: '+14.2% YoY (₹18,54,200)',
    path: 'M 0 170 Q 60 160 110 145 T 220 130 T 330 110 T 440 90 T 550 50 L 650 35',
    areaPath: 'M 0 170 Q 60 160 110 145 T 220 130 T 330 110 T 440 90 T 550 50 L 650 35 L 650 180 L 0 180 Z',
    tooltip: 'Oct 2024: ₹1.48 Cr',
    xirr: '14.20%',
  },
  '3Y': {
    deltaLabel: '+58.4% 3Y (₹54,90,000)',
    path: 'M 0 175 Q 70 165 130 155 T 250 120 T 370 105 T 490 70 T 550 50 L 650 35',
    areaPath: 'M 0 175 Q 70 165 130 155 T 250 120 T 370 105 T 490 70 T 550 50 L 650 35 L 650 180 L 0 180 Z',
    tooltip: '3Y CAGR: ₹1.48 Cr',
    xirr: '18.64%',
  },
  '5Y': {
    deltaLabel: '+124.8% 5Y (₹82,65,000)',
    path: 'M 0 178 Q 80 172 150 150 T 280 135 T 390 95 T 490 65 T 550 50 L 650 35',
    areaPath: 'M 0 178 Q 80 172 150 150 T 280 135 T 390 95 T 490 65 T 550 50 L 650 35 L 650 180 L 0 180 Z',
    tooltip: '5Y Growth: ₹1.48 Cr',
    xirr: '17.58%',
  },
  Max: {
    deltaLabel: '+212.0% All-time (₹1,01,20,000)',
    path: 'M 0 179 Q 90 174 170 158 T 300 128 T 410 92 T 500 62 T 550 50 L 650 35',
    areaPath: 'M 0 179 Q 90 174 170 158 T 300 128 T 410 92 T 500 62 T 550 50 L 650 35 L 650 180 L 0 180 Z',
    tooltip: 'Since 2019: ₹1.48 Cr',
    xirr: '19.12%',
  },
};

export function DashboardMockup() {
  const [selectedRange, setSelectedRange] = useState<RangeKey>('3Y');
  const prefersReduced = usePrefersReducedMotion();
  const active = RANGE_DATA[selectedRange];

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, scale: 0.98, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: prefersReduced ? 0 : 0.65, ease: [0.22, 1, 0.36, 1], delay: prefersReduced ? 0 : 0.1 }}
      className="relative w-full"
    >
      <div className="glass-surface-strong rounded-2xl overflow-hidden text-foreground">
        {/* Header: account selector + sync status */}
        <div className="px-4 py-3 border-b border-border/50 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background/80 border border-border/60 text-foreground font-medium text-xs">
            <FolderLock className="size-3.5 text-primary" />
            <span>Combined Family Wealth</span>
            <ChevronDown className="size-3 text-muted-foreground" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-subtle text-success font-medium text-[11px]">
            <span className="size-1.5 rounded-full bg-success motion-safe:animate-pulse" />
            Synced 2m ago
          </span>
        </div>

        {/* Dashboard Canvas */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Primary Net Worth Hero */}
            <div className="lg:col-span-8 p-5 rounded-2xl bg-muted/20 border border-border/60 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Total net worth</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-subtle text-success text-xs font-mono font-semibold tabular-nums">
                    <TrendingUp className="size-3.5" />
                    {active.deltaLabel}
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-3">
                  <span className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight text-foreground tabular-nums break-all sm:break-normal">
                    ₹1,48,92,450
                  </span>
                  <span className="text-xs text-muted-foreground">INR consolidated</span>
                </div>
              </div>

              {/* Sub-Metrics Strip */}
              <div className="mt-5 pt-4 grid grid-cols-2 gap-3 border-t border-border/50">
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Liquid capital</p>
                  <p className="font-mono text-sm sm:text-base font-semibold text-foreground tabular-nums mt-0.5">₹26,40,000</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Invested capital</p>
                  <p className="font-mono text-sm sm:text-base font-semibold text-foreground tabular-nums mt-0.5">₹1,22,52,450</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Total liabilities</p>
                  <p className="font-mono text-sm sm:text-base font-semibold text-warning tabular-nums mt-0.5">
                    ₹14,20,000
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">XIRR trailing {selectedRange}</p>
                  <p className="font-mono text-sm sm:text-base font-semibold text-success tabular-nums mt-0.5">
                    {active.xirr}
                  </p>
                </div>
              </div>
            </div>

            {/* Diagnostic Health Snapshot */}
            <div className="lg:col-span-4 p-5 rounded-2xl bg-muted/20 border border-border/60 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Financial pulse</span>
                <span className="px-2 py-0.5 rounded-md bg-success text-success-foreground font-mono text-xs font-semibold tabular-nums">
                  88 / 100
                </span>
              </div>

              <div className="space-y-3.5 my-4">
                <div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Emergency runway</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">14.8 mo</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 mt-1.5 overflow-hidden">
                    <div className="bg-success h-full rounded-full w-[85%]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Debt-to-asset ratio</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">8.7%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 mt-1.5 overflow-hidden">
                    <div className="bg-warning h-full rounded-full w-[15%]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Tax-loss harvest</span>
                    <span className="font-mono font-semibold text-success tabular-nums">₹42,500</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 mt-1.5 overflow-hidden">
                    <div className="bg-success h-full rounded-full w-[65%]" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-success font-medium">
                <ShieldCheck className="size-4 shrink-0" />
                <span>Zero structural gaps</span>
              </div>
            </div>
          </div>

          {/* Middle Section: Trajectory Chart & Asset Allocation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Trailing Growth SVG Chart */}
            <div className="lg:col-span-8 p-5 rounded-2xl bg-muted/20 border border-border/60 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Portfolio trajectory</h3>
                  <p className="text-xs text-muted-foreground">Consolidated rupee value over past reporting cycles</p>
                </div>
                <ToggleGroup
                  value={selectedRange}
                  onValueChange={(v) => setSelectedRange(v as RangeKey)}
                  size="sm"
                  aria-label="Trajectory time range"
                >
                  {(['1Y', '3Y', '5Y', 'Max'] as const).map((range) => (
                    <ToggleGroupItem key={range} value={range}>
                      {range}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              {/* Vector Chart with Area Gradient */}
              <div className="relative w-full h-48 pt-2">
                <svg
                  className="w-full h-full overflow-visible"
                  preserveAspectRatio="none"
                  viewBox="0 0 650 200"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="landingChartGrad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {/* Grid Lines */}
                  <line x1="0" x2="650" y1="30" y2="30" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
                  <line x1="0" x2="650" y1="80" y2="80" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
                  <line x1="0" x2="650" y1="130" y2="130" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
                  <line x1="0" x2="650" y1="180" y2="180" stroke="currentColor" strokeOpacity="0.15" />

                  {/* Filled Area */}
                  <path d={active.areaPath} fill="url(#landingChartGrad)" />
                  {/* Smooth Curve Line */}
                  <path
                    d={active.path}
                    fill="none"
                    stroke="var(--primary)"
                    strokeLinecap="round"
                    strokeWidth="2.5"
                  />
                  {/* Active Pin Point */}
                  <circle cx="550" cy="50" r="5" fill="var(--primary)" stroke="var(--background)" strokeWidth="2" />
                  <line x1="550" x2="550" y1="50" y2="180" stroke="var(--primary)" strokeDasharray="2 2" strokeWidth="1.5" />
                </svg>

                {/* Tooltip Float */}
                <div className="absolute top-2 left-[80%] -translate-x-1/2 px-2.5 py-1 rounded-md bg-foreground text-background text-[11px] font-mono tabular-nums pointer-events-none whitespace-nowrap">
                  {active.tooltip}
                </div>
              </div>

              {/* Asset Pills Breakdown */}
              <div className="pt-4 flex flex-wrap items-center justify-between gap-3 text-xs border-t border-border/50">
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--chart-1)] inline-block" />
                  <span className="text-muted-foreground font-medium tabular-nums">Equities (₹65.5L)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--chart-2)] inline-block" />
                  <span className="text-muted-foreground font-medium tabular-nums">Real estate (₹25.3L)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--chart-4)] inline-block" />
                  <span className="text-muted-foreground font-medium tabular-nums">EPF / PPF (₹23.8L)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--chart-3)] inline-block" />
                  <span className="text-muted-foreground font-medium tabular-nums">SGBs &amp; 24K (₹26.8L)</span>
                </div>
              </div>
            </div>

            {/* Asset Allocation Donut */}
            <div className="lg:col-span-4 p-5 rounded-2xl bg-muted/20 border border-border/60 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Asset allocation</h3>
                <p className="text-xs text-muted-foreground">Target balance across 13 native classes</p>
              </div>

              <div className="flex items-center justify-center my-4 relative">
                <svg className="size-32 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="38" fill="none" stroke="var(--chart-1)" strokeWidth="12" strokeDasharray="105 133" strokeDashoffset="0" />
                  <circle cx="50" cy="50" r="38" fill="none" stroke="var(--chart-3)" strokeWidth="12" strokeDasharray="43 195" strokeDashoffset="-105" />
                  <circle cx="50" cy="50" r="38" fill="none" stroke="var(--chart-4)" strokeWidth="12" strokeDasharray="38 200" strokeDashoffset="-148" />
                  <circle cx="50" cy="50" r="38" fill="none" stroke="var(--chart-2)" strokeWidth="12" strokeDasharray="40 198" strokeDashoffset="-186" />
                  <circle cx="50" cy="50" r="38" fill="none" stroke="var(--chart-5)" strokeWidth="12" strokeDasharray="12 226" strokeDashoffset="-226" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-2xl font-bold leading-none text-foreground tabular-nums">13</span>
                  <span className="text-[10px] text-muted-foreground mt-0.5">Classes</span>
                </div>
              </div>

              {/* Key Holdings Snippet */}
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 rounded-lg bg-background/80 border border-border/40 text-xs">
                  <span className="font-medium text-foreground truncate max-w-[130px]">Parag Parikh Flexi Cap</span>
                  <span className="font-mono text-success font-semibold tabular-nums">₹18,45,200</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-background/80 border border-border/40 text-xs">
                  <span className="font-medium text-foreground truncate max-w-[130px]">SGB Nov 2030 (RBI)</span>
                  <span className="font-mono text-success font-semibold tabular-nums">₹12,80,000</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-background/80 border border-border/40 text-xs">
                  <span className="font-medium text-foreground truncate max-w-[130px]">EPFO Passbook UAN</span>
                  <span className="font-mono text-muted-foreground tabular-nums">₹14,92,100</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
