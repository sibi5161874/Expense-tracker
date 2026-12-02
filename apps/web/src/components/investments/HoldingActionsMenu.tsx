'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MoreVertical, ListOrdered, Coins, LineChart, ExternalLink } from 'lucide-react';
import type { SymbolHolding } from '@repo/shared/logic';
import { formatINR } from '@repo/shared/utils/currency';
import { formatDisplayDate } from '@repo/shared/utils';
import { useAllInvestmentLog } from '@/hooks/useInvestmentLog';
import { investmentActionTone } from '@/lib/badgeTones';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { AmountText } from '@/components/shared/AmountText';

interface HoldingActionsMenuProps {
  holding: SymbolHolding;
  displayName?: string;
  tradingViewUrl?: string;
}

type ModalMode = 'breakdown' | 'dividends' | null;

export function HoldingActionsMenu({
  holding,
  displayName,
  tradingViewUrl,
}: HoldingActionsMenuProps) {
  const router = useRouter();
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const { data: allInvestments } = useAllInvestmentLog();

  const { lots, dividends, totalDividends } = useMemo(() => {
    const sym = holding.symbol.trim().toUpperCase();
    const matching = (allInvestments ?? [])
      .filter((inv) => inv.symbol.trim().toUpperCase() === sym)
      .sort((a, b) => b.date.localeCompare(a.date));

    const divRows = matching.filter((inv) => inv.action === 'DIVIDEND');
    const lotRows = matching.filter((inv) => inv.action !== 'DIVIDEND');
    const divTotal = divRows.reduce((sum, d) => sum + Number(d.price || 0), 0);

    return { lots: lotRows, dividends: divRows, totalDividends: divTotal };
  }, [allInvestments, holding.symbol]);

  const titleName = displayName ? `${displayName} (${holding.symbol})` : holding.symbol;
  const dividendYieldPct = holding.invested > 0 ? (totalDividends / holding.invested) * 100 : 0;

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className="inline-flex items-center"
      >
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                aria-label={`Options for ${holding.symbol}`}
              />
            }
          >
            <MoreVertical className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => setModalMode('breakdown')}>
              <ListOrdered className="size-4 mr-2 text-muted-foreground" />
              View breakdown
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setModalMode('dividends')}>
              <Coins className="size-4 mr-2 text-muted-foreground" />
              View dividends
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push(`/portfolio/${encodeURIComponent(holding.symbol)}`)}>
              <LineChart className="size-4 mr-2 text-muted-foreground" />
              View fundamentals
            </DropdownMenuItem>
            {tradingViewUrl && (
              <DropdownMenuItem
                onClick={() => window.open(tradingViewUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="size-4 mr-2 text-muted-foreground" />
                Open TradingView
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={modalMode !== null} onOpenChange={(open) => !open && setModalMode(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {modalMode === 'breakdown'
                ? `${titleName} — Purchase Breakdown`
                : `${titleName} — Dividend History`}
            </DialogTitle>
            <DialogDescription>
              {modalMode === 'breakdown'
                ? 'Every buy, SIP, bonus, split, and sell lot recorded for this holding.'
                : 'All dividend payouts logged for this holding.'}
            </DialogDescription>
          </DialogHeader>

          {modalMode === 'breakdown' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-muted/40 border border-border/60 p-3.5 text-xs">
                <div>
                  <span className="text-muted-foreground block">Units held</span>
                  <span className="font-mono font-semibold text-sm tabular-nums text-foreground">
                    {holding.unitsHeld}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Avg cost (WAC)</span>
                  <span className="font-mono font-semibold text-sm tabular-nums text-foreground">
                    {formatINR(holding.avgBuyPrice)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Invested</span>
                  <span className="font-mono font-semibold text-sm tabular-nums text-foreground">
                    {formatINR(holding.invested)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Unrealised P&amp;L</span>
                  <AmountText value={holding.unrealisedPnl} className="font-mono font-semibold text-sm" />
                </div>
              </div>

              {lots.length === 0 ? (
                <p className="text-muted-foreground py-8 text-center text-sm">
                  No purchase or sale lots found for {holding.symbol}.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 border-b border-border/60 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">Date</th>
                        <th className="px-3 py-2.5 font-medium">Action</th>
                        <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                        <th className="px-3 py-2.5 text-right font-medium">Price</th>
                        <th className="px-3 py-2.5 text-right font-medium">Fees</th>
                        <th className="px-3 py-2.5 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {lots.map((lot) => {
                        const total = Number(lot.quantity) * Number(lot.price) + Number(lot.fees || 0);
                        return (
                          <tr key={lot.id} className="hover:bg-muted/30">
                            <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground tabular-nums">
                              {formatDisplayDate(lot.date)}
                            </td>
                            <td className="px-3 py-2.5">
                              <StatusBadge tone={investmentActionTone(lot.action)}>
                                {lot.action}
                              </StatusBadge>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              {lot.quantity}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              {formatINR(lot.price)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                              {lot.fees ? formatINR(lot.fees) : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-medium tabular-nums">
                              {formatINR(total)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {modalMode === 'dividends' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/40 border border-border/60 p-3.5 text-xs">
                <div>
                  <span className="text-muted-foreground block">Total received</span>
                  <span className="font-mono font-semibold text-sm tabular-nums text-success">
                    {formatINR(totalDividends)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Payouts</span>
                  <span className="font-mono font-semibold text-sm tabular-nums text-foreground">
                    {dividends.length}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Yield on cost</span>
                  <span className="font-mono font-semibold text-sm tabular-nums text-foreground">
                    {dividendYieldPct.toFixed(2)}%
                  </span>
                </div>
              </div>

              {dividends.length === 0 ? (
                <p className="text-muted-foreground py-8 text-center text-sm">
                  No dividend payouts logged for {holding.symbol} yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 border-b border-border/60 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">Date</th>
                        <th className="px-3 py-2.5 text-right font-medium">Payout</th>
                        <th className="px-3 py-2.5 font-medium">Exchange</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {dividends.map((d) => (
                        <tr key={d.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatDisplayDate(d.date)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-success tabular-nums">
                            +{formatINR(d.price)}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {d.exchange}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
