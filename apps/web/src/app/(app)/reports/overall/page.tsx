'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, TrendingUp, PieChart, Target, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { ProLockedButton } from '@/components/shared/ProGate';
import { useEntitlements } from '@/hooks/useEntitlements';
import { ReportEmbedContext, type ReportEmbedRegistry } from '@/components/shared/ReportContainer';
import type { ExcelSheet } from '@/lib/exportToExcel';
import { REPORTS } from '@/lib/reportsRegistry';
import { MonthlySummaryReport } from '@/components/reports/MonthlySummaryReport';
import { BudgetVsActualReport } from '@/components/reports/BudgetVsActualReport';
import { CategoryBreakdownReport } from '@/components/reports/CategoryBreakdownReport';
import { SpendingTrendReport } from '@/components/reports/SpendingTrendReport';
import { AccountFlowReport } from '@/components/reports/AccountFlowReport';
import { YearInReviewReport } from '@/components/reports/YearInReviewReport';
import { PortfolioSummaryReport } from '@/components/reports/PortfolioSummaryReport';
import { AssetAllocationReport } from '@/components/reports/AssetAllocationReport';
import { DividendIncomeReport } from '@/components/reports/DividendIncomeReport';
import { BestWorstPerformersReport } from '@/components/reports/BestWorstPerformersReport';
import { NetWorthReport } from '@/components/reports/NetWorthReport';
import { CashbookNetPositionReport } from '@/components/reports/CashbookNetPositionReport';
import { AssetMaturityCalendarReport } from '@/components/reports/AssetMaturityCalendarReport';
import { GoalProgressReport } from '@/components/reports/GoalProgressReport';
import { cn } from '@/lib/utils';

/**
 * Reports register as their data resolves, so registration order is whatever finishes
 * loading first. This pins the PDF to the registry's canonical order instead, so the
 * document reads the same every time regardless of network timing.
 */
const REPORT_ORDER = new Map(REPORTS.map((r, i) => [r.title, i]));

type DomainFilter = 'all' | 'cashflow' | 'wealth' | 'goals';

const SECTIONS = [
  { id: 'monthly-summary', title: 'Monthly Summary', domain: 'cashflow' },
  { id: 'budget-vs-actual', title: 'Budget vs Actual', domain: 'cashflow' },
  { id: 'category-breakdown', title: 'Category Breakdown', domain: 'cashflow' },
  { id: 'spending-trend', title: 'Spending Trend', domain: 'cashflow' },
  { id: 'account-wise-flow', title: 'Account Flow', domain: 'cashflow' },
  { id: 'year-in-review', title: 'Year in Review', domain: 'cashflow' },
  { id: 'net-worth-statement', title: 'Net Worth', domain: 'wealth' },
  { id: 'portfolio-summary', title: 'Portfolio Summary', domain: 'wealth' },
  { id: 'asset-allocation', title: 'Asset Allocation', domain: 'wealth' },
  { id: 'dividend-income', title: 'Dividend Income', domain: 'wealth' },
  { id: 'best-worst-performing-holdings', title: 'Best/Worst Holdings', domain: 'wealth' },
  { id: 'goal-progress', title: 'Goal Progress', domain: 'goals' },
  { id: 'cashbook-net-position', title: 'Cashbook Net Position', domain: 'goals' },
  { id: 'asset-maturity-calendar', title: 'Asset Maturity', domain: 'goals' },
];

export default function OverallReportPage() {
  const router = useRouter();
  const { hasFeature } = useEntitlements();
  const canExport = hasFeature('reportExport');
  const [isExporting, setIsExporting] = useState(false);
  const [activeDomain, setActiveDomain] = useState<DomainFilter>('all');

  // A ref, not state: registration happens during child effects on every render, and
  // writing to state there would re-render the children and loop.
  const sheetsRef = useRef(new Map<string, ExcelSheet[]>());

  const registry = useMemo<ReportEmbedRegistry>(
    () => ({
      register: (title, sheets) => {
        sheetsRef.current.set(title, sheets);
      },
    }),
    []
  );

  function goToUpgrade() {
    toast.info('Exporting reports is a Pro feature — start your free trial to unlock it.');
    router.push('/settings?tab=billing');
  }

  async function handleExport() {
    const collected = [...sheetsRef.current.entries()]
      .sort(([a], [b]) => (REPORT_ORDER.get(a) ?? Infinity) - (REPORT_ORDER.get(b) ?? Infinity))
      .flatMap(([reportTitle, sheets]) =>
        sheets.map((sheet) => ({
          ...sheet,
          name: sheets.length > 1 ? `${reportTitle} — ${sheet.name}` : reportTitle,
        }))
      );

    if (collected.length === 0) {
      toast.info('Nothing to export yet — add some transactions or assets first.');
      return;
    }

    setIsExporting(true);
    try {
      // Capture charts for key reports that have rendered SVG charts in the DOM
      const chartAttachments: Array<{
        sectionTitle: string;
        dataUrl: string;
        width: number;
        height: number;
      }> = [];

      try {
        const { rasterizeSvgToPng, pickChartSvg, pickAllChartSvgs } = await import('@/lib/exportChartReportToPdf');
        const chartSections = [
          { title: 'Monthly Summary', selector: '#monthly-summary' },
          { title: 'Budget vs Actual', selector: '#budget-vs-actual' },
          { title: 'Category Breakdown', selector: '#category-breakdown' },
          { title: 'Spending Trend', selector: '#spending-trend' },
          { title: 'Account-wise Flow', selector: '#account-wise-flow' },
        ];

        for (const item of chartSections) {
          const container = document.querySelector(item.selector) as HTMLElement | null;
          if (container) {
            const svg = pickChartSvg(container);
            if (svg) {
              const dataUrl = await rasterizeSvgToPng(svg, '#ffffff');
              const rect = svg.getBoundingClientRect();
              chartAttachments.push({
                sectionTitle: item.title,
                dataUrl,
                width: rect.width || 400,
                height: rect.height || 200,
              });
            }
          }
        }

        // Asset Allocation has two separate donut charts (By Asset Type, By Holding)
        const allocContainer = document.querySelector('#asset-allocation') as HTMLElement | null;
        if (allocContainer) {
          const allocSvgs = pickAllChartSvgs(allocContainer);
          const allocTitles = ['Asset Allocation — By Asset Type', 'Asset Allocation — By Holding'];
          for (let idx = 0; idx < Math.min(allocSvgs.length, allocTitles.length); idx++) {
            const svg = allocSvgs[idx]!;
            const dataUrl = await rasterizeSvgToPng(svg, '#ffffff');
            const rect = svg.getBoundingClientRect();
            chartAttachments.push({
              sectionTitle: allocTitles[idx]!,
              dataUrl,
              width: rect.width || 210,
              height: rect.height || 210,
            });
          }
        }
      } catch {
        // Continue even if chart rasterization fails
      }

      const { exportReportToPdf } = await import('@/lib/exportToPdf');
      exportReportToPdf(
        'Overall Financial Statement',
        'Consolidated executive financial statement across cash flow, investments, and net worth.',
        collected,
        'overall-financial-report',
        chartAttachments
      );
    } finally {
      setIsExporting(false);
    }
  }

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const visibleSections = useMemo(
    () => SECTIONS.filter((s) => activeDomain === 'all' || s.domain === activeDomain),
    [activeDomain]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overall Financial Report"
        description="A consolidated executive report spanning cash flow, portfolio allocation, net worth, and financial goals."
        action={
          canExport ? (
            <Button onClick={handleExport} disabled={isExporting} className="min-h-[44px]">
              <Download className="size-4 mr-2" />
              {isExporting ? 'Exporting...' : 'Download PDF'}
            </Button>
          ) : (
            <ProLockedButton label="Download PDF" onUpgradeClick={goToUpgrade} />
          )
        }
      />

      {/* Domain Navigation & Jump Pills */}
      <div className="bg-card/70 border border-border/70 rounded-2xl p-4 shadow-xs backdrop-blur-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveDomain('all')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors',
                activeDomain === 'all'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <Layers className="size-3.5" />
              All Reports
              <span className="opacity-70 text-[10px] ml-0.5">(14)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDomain('cashflow')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors',
                activeDomain === 'cashflow'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <TrendingUp className="size-3.5" />
              Cash Flow & Spending
              <span className="opacity-70 text-[10px] ml-0.5">(6)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDomain('wealth')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors',
                activeDomain === 'wealth'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <PieChart className="size-3.5" />
              Portfolio & Wealth
              <span className="opacity-70 text-[10px] ml-0.5">(5)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDomain('goals')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition-colors',
                activeDomain === 'goals'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <Target className="size-3.5" />
              Commitments & Goals
              <span className="opacity-70 text-[10px] ml-0.5">(3)</span>
            </button>
          </div>

          <div className="text-[11px] text-muted-foreground font-medium hidden sm:block">
            Quick jump to section
          </div>
        </div>

        {/* Section Jump Anchors */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          {visibleSections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className="text-muted-foreground hover:text-foreground bg-muted/30 hover:bg-accent border border-border/40 rounded-lg px-2.5 py-1 whitespace-nowrap text-[11px] transition-colors"
            >
              {sec.title}
            </button>
          ))}
        </div>
      </div>

      <ReportEmbedContext.Provider value={registry}>
        <div className="space-y-8">
          {/* Group 1: Cash Flow & Spending */}
          <div className={cn('space-y-4', activeDomain !== 'all' && activeDomain !== 'cashflow' && 'hidden')}>
            <div className="flex items-center gap-2 border-b border-border/60 pb-2">
              <TrendingUp className="text-primary size-4" />
              <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Cash Flow, Income & Spending
              </h2>
            </div>
            <div className="space-y-4">
              <MonthlySummaryReport />
              <BudgetVsActualReport />
              <CategoryBreakdownReport />
              <SpendingTrendReport />
              <AccountFlowReport />
              <YearInReviewReport />
            </div>
          </div>

          {/* Group 2: Portfolio & Wealth */}
          <div className={cn('space-y-4', activeDomain !== 'all' && activeDomain !== 'wealth' && 'hidden')}>
            <div className="flex items-center gap-2 border-b border-border/60 pb-2">
              <PieChart className="text-primary size-4" />
              <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Portfolio, Allocation & Wealth
              </h2>
            </div>
            <div className="space-y-4">
              <NetWorthReport />
              <PortfolioSummaryReport />
              <AssetAllocationReport />
              <DividendIncomeReport />
              <BestWorstPerformersReport />
            </div>
          </div>

          {/* Group 3: Commitments & Goals */}
          <div className={cn('space-y-4', activeDomain !== 'all' && activeDomain !== 'goals' && 'hidden')}>
            <div className="flex items-center gap-2 border-b border-border/60 pb-2">
              <Target className="text-primary size-4" />
              <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Commitments, Liquidity & Goals
              </h2>
            </div>
            <div className="space-y-4">
              <GoalProgressReport />
              <CashbookNetPositionReport />
              <AssetMaturityCalendarReport />
            </div>
          </div>
        </div>
      </ReportEmbedContext.Provider>
    </div>
  );
}
