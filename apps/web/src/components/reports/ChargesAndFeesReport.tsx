'use client';

import { useMemo, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ReceiptText, ArrowDownLeft, ArrowUpRight, Percent, Building2 } from 'lucide-react';
import { useAllInvestmentLog } from '@/hooks/useInvestmentLog';
import { computeChargesAndFees, type ChargeTradeRow } from '@repo/shared/logic';
import { formatINR } from '@repo/shared/utils/currency';
import { ReportContainer } from '@/components/shared/ReportContainer';
import { StatCard } from '@/components/shared/StatCard';
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable';
import { ErrorState } from '@/components/shared/QueryState';
import { ReportSkeleton } from '@/components/shared/ReportSkeleton';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';

const MONTH_CHART_CONFIG: ChartConfig = {
  fees: { label: 'Charges & Fees', color: 'var(--primary)' },
};

const SYMBOL_CHART_CONFIG: ChartConfig = {
  fees: { label: 'Fees Paid', color: 'var(--warning)' },
};

export function ChargesAndFeesReport() {
  const chartRef = useRef<HTMLDivElement>(null);
  const { data: investments, isLoading, error } = useAllInvestmentLog();
  const [selectedFY, setSelectedFY] = useState<string>('all');
  const [onlyShowWithFees, setOnlyShowWithFees] = useState<boolean>(true);

  const report = useMemo(() => {
    return computeChargesAndFees(investments ?? []);
  }, [investments]);

  const { filteredTrades, activeSummary } = useMemo(() => {
    if (selectedFY === 'all') {
      let totalFees = 0;
      let buyFees = 0;
      let sellFees = 0;
      let turnover = 0;

      const monthMap = new Map<string, number>();
      const symbolMap = new Map<string, number>();

      for (const t of report.allTrades) {
        totalFees += t.fees;
        if (t.action === 'BUY' || t.action === 'SIP') {
          buyFees += t.fees;
          turnover += t.grossAmount;
        } else if (t.action === 'SELL') {
          sellFees += t.fees;
          turnover += t.grossAmount;
        }

        if (t.fees > 0) {
          const month = t.date.slice(0, 7);
          monthMap.set(month, (monthMap.get(month) ?? 0) + t.fees);
          symbolMap.set(t.symbol, (symbolMap.get(t.symbol) ?? 0) + t.fees);
        }
      }

      totalFees = Math.round(totalFees * 100) / 100;
      buyFees = Math.round(buyFees * 100) / 100;
      sellFees = Math.round(sellFees * 100) / 100;
      turnover = Math.round(turnover * 100) / 100;
      const feesPercentageOfTurnover = turnover > 0 ? (totalFees / turnover) * 100 : 0;

      const feesByMonth = Array.from(monthMap, ([month, fees]) => ({
        month,
        label: new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        fees: Math.round(fees * 100) / 100,
      })).sort((a, b) => a.month.localeCompare(b.month));

      const feesBySymbol = Array.from(symbolMap, ([symbol, fees]) => ({
        symbol,
        fees: Math.round(fees * 100) / 100,
      })).sort((a, b) => b.fees - a.fees);

      const trades = onlyShowWithFees ? report.allTradesWithFees : report.allTrades;

      return {
        filteredTrades: trades,
        activeSummary: {
          financialYear: 'All Years',
          totalFees,
          buyFees,
          sellFees,
          turnover,
          feesPercentageOfTurnover,
          trades: report.allTradesWithFees,
          feesByMonth,
          feesBySymbol,
        },
      };
    }

    const s = report.summariesByFY[selectedFY];
    const fyTrades = s
      ? onlyShowWithFees
        ? s.trades
        : report.allTrades.filter((t) => t.financialYear === selectedFY)
      : [];

    return {
      filteredTrades: fyTrades,
      activeSummary: s ?? {
        financialYear: selectedFY,
        totalFees: 0,
        buyFees: 0,
        sellFees: 0,
        turnover: 0,
        feesPercentageOfTurnover: 0,
        trades: [],
        feesByMonth: [],
        feesBySymbol: [],
      },
    };
  }, [report, selectedFY, onlyShowWithFees]);

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ErrorState error={error} />;

  const columns: DataTableColumn<ChargeTradeRow>[] = [
    {
      id: 'date',
      header: 'Date',
      cell: (t) => <span className="text-xs">{t.date}</span>,
      sortValue: (t) => t.date,
    },
    {
      id: 'symbol',
      header: 'Security',
      cell: (t) => (
        <div className="flex items-center gap-1.5 font-medium">
          <Building2 className="text-muted-foreground h-3.5 w-3.5" />
          <span>{t.symbol}</span>
        </div>
      ),
      sortValue: (t) => t.symbol,
    },
    {
      id: 'action',
      header: 'Action',
      cell: (t) => {
        const isBuy = t.action === 'BUY' || t.action === 'SIP';
        const isSell = t.action === 'SELL';
        return (
          <Badge variant={isBuy ? 'default' : isSell ? 'secondary' : 'outline'} className="text-xs">
            {t.action}
          </Badge>
        );
      },
      sortValue: (t) => t.action,
    },
    {
      id: 'quantity_price',
      header: 'Qty × Price',
      className: 'text-right',
      cell: (t) => (
        <div className="text-right text-xs">
          <div>{t.quantity} shares</div>
          <div className="text-muted-foreground">@{formatINR(t.price)}</div>
        </div>
      ),
      sortValue: (t) => t.grossAmount,
    },
    {
      id: 'gross',
      header: 'Gross Value',
      className: 'text-right',
      cell: (t) => <span className="font-medium">{formatINR(t.grossAmount)}</span>,
      sortValue: (t) => t.grossAmount,
    },
    {
      id: 'fees',
      header: 'Charges / Fees',
      className: 'text-right',
      cell: (t) => (
        <span className={`font-semibold ${t.fees > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
          {formatINR(t.fees)}
        </span>
      ),
      sortValue: (t) => t.fees,
    },
    {
      id: 'net',
      header: 'Net Cashflow',
      className: 'text-right',
      cell: (t) => {
        const isOutflow = t.action === 'BUY' || t.action === 'SIP';
        return (
          <div className="text-right">
            <span className={`font-semibold ${isOutflow ? 'text-foreground' : 'text-success'}`}>
              {isOutflow ? '-' : '+'}{formatINR(t.netAmount)}
            </span>
          </div>
        );
      },
      sortValue: (t) => t.netAmount,
    },
  ];

  const topFeeSymbols = activeSummary.feesBySymbol.slice(0, 8);

  return (
    <ReportContainer
      title="Charges & Fees Report"
      description="Brokerage, STT, GST, and exchange fees breakdown across trades and financial years."
      chartRef={chartRef}
      excelSheets={[
        {
          name: 'Charges & Fees',
          rows: filteredTrades.map((t) => ({
            Date: t.date,
            Symbol: t.symbol,
            Action: t.action,
            Quantity: t.quantity,
            Price: t.price,
            GrossAmount: t.grossAmount,
            FeesPaid: t.fees,
            NetAmount: t.netAmount,
            FinancialYear: t.financialYear,
          })),
        },
      ]}
    >
      {/* Financial Year Selector & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Financial Year:</span>
          <Select value={selectedFY} onValueChange={(val) => { if (val) setSelectedFY(val); }}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Select FY" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Financial Years</SelectItem>
              {report.availableFYs.map((fy) => (
                <SelectItem key={fy} value={fy}>
                  {fy}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={onlyShowWithFees}
              onChange={(e) => setOnlyShowWithFees(e.target.checked)}
              className="accent-primary rounded"
            />
            Show trades with fees only
          </label>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Charges & Fees"
          value={formatINR(activeSummary.totalFees)}
          icon={ReceiptText}
          tone="destructive"
        />
        <StatCard
          label="Fees on Purchases (Buys)"
          value={formatINR(activeSummary.buyFees)}
          icon={ArrowDownLeft}
          tone="neutral"
        />
        <StatCard
          label="Fees on Sells (Deducted)"
          value={formatINR(activeSummary.sellFees)}
          icon={ArrowUpRight}
          tone="neutral"
        />
        <StatCard
          label="Fees % of Turnover"
          value={`${activeSummary.feesPercentageOfTurnover.toFixed(2)}%`}
          icon={Percent}
          tone="info"
        />
      </div>

      {/* Visual Charts */}
      <div ref={chartRef} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Fees by Month */}
        <div className="bg-card border-border/60 rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold">Charges & Fees by Month</h2>
          {activeSummary.feesByMonth.length === 0 ? (
            <div className="text-muted-foreground flex h-[240px] items-center justify-center text-xs">
              No fees recorded in this period.
            </div>
          ) : (
            <ChartContainer
              config={MONTH_CHART_CONFIG}
              height={240}
              chart={
                <BarChart data={activeSummary.feesByMonth} barGap={4}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
                    width={40}
                  />
                  <ChartTooltip
                    cursor={{ fill: 'var(--muted)' }}
                    content={<ChartTooltipContent formatter={formatINR} />}
                  />
                  <Bar
                    dataKey="fees"
                    name="Charges & Fees"
                    fill="var(--primary)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              }
            />
          )}
        </div>

        {/* Fees by Holding / Symbol */}
        <div className="bg-card border-border/60 rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold">Top Charges by Security</h2>
          {topFeeSymbols.length === 0 ? (
            <div className="text-muted-foreground flex h-[240px] items-center justify-center text-xs">
              No security-level fees in this period.
            </div>
          ) : (
            <ChartContainer
              config={SYMBOL_CHART_CONFIG}
              height={240}
              chart={
                <BarChart data={topFeeSymbols} barGap={4}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                  <XAxis
                    dataKey="symbol"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
                    width={40}
                  />
                  <ChartTooltip
                    cursor={{ fill: 'var(--muted)' }}
                    content={<ChartTooltipContent formatter={formatINR} />}
                  />
                  <Bar
                    dataKey="fees"
                    name="Fees Paid"
                    fill="var(--warning)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              }
            />
          )}
        </div>
      </div>

      {/* Trades Table */}
      <div className="bg-card border-border/60 rounded-2xl border p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Trade Breakdown & Net Proceed Reconciliation</h2>
          <span className="text-muted-foreground text-xs">
            {filteredTrades.length} trade{filteredTrades.length === 1 ? '' : 's'}
          </span>
        </div>
        <DataTable
          data={filteredTrades}
          columns={columns}
          getRowId={(t) => `${t.id || t.symbol}-${t.date}-${t.action}-${t.price}`}
          searchPlaceholder="Search by symbol or action..."
          searchableText={(t) => `${t.symbol} ${t.action} ${t.date}`}
          emptyMessage="No trades with charges found in this period."
        />
      </div>
    </ReportContainer>
  );
}
