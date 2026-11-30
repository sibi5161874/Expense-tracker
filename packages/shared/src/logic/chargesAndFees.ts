import { getFinancialYear } from './capitalGains';
import type { InvestmentAction } from '../types';

export type ChargeAction = InvestmentAction | 'BUY' | 'SELL' | 'SIP' | 'DIVIDEND' | 'BONUS' | 'SPLIT' | 'FEE';

export interface InvestmentLogTradeEntry {
  id?: string;
  date: string;
  symbol: string;
  exchange?: string;
  action: ChargeAction;
  quantity: number;
  price: number;
  fees?: number;
  asset_type?: string;
}

export interface ChargeTradeRow {
  id?: string;
  date: string;
  symbol: string;
  action: ChargeAction;
  quantity: number;
  price: number;
  grossAmount: number;
  fees: number;
  netAmount: number;
  financialYear: string;
}

export interface ChargesAndFeesSummary {
  financialYear: string;
  totalFees: number;
  buyFees: number;
  sellFees: number;
  turnover: number;
  feesPercentageOfTurnover: number;
  trades: ChargeTradeRow[];
  feesByMonth: Array<{ month: string; label: string; fees: number }>;
  feesBySymbol: Array<{ symbol: string; fees: number }>;
}

export interface ChargesAndFeesReportData {
  allTrades: ChargeTradeRow[];
  allTradesWithFees: ChargeTradeRow[];
  summariesByFY: Record<string, ChargesAndFeesSummary>;
  availableFYs: string[];
}

export function computeChargesAndFees(investments: InvestmentLogTradeEntry[]): ChargesAndFeesReportData {
  const allTrades: ChargeTradeRow[] = [];

  for (const entry of investments) {
    const fees = entry.fees ?? 0;
    const grossAmount =
      entry.action === 'DIVIDEND' && entry.quantity === 0
        ? entry.price
        : entry.quantity * entry.price;

    let netAmount = 0;
    if (entry.action === 'BUY' || entry.action === 'SIP') {
      netAmount = Math.round((grossAmount + fees) * 100) / 100;
    } else if (entry.action === 'SELL' || entry.action === 'DIVIDEND') {
      netAmount = Math.round((grossAmount - fees) * 100) / 100;
    }

    allTrades.push({
      id: entry.id,
      date: entry.date,
      symbol: entry.symbol,
      action: entry.action,
      quantity: entry.quantity,
      price: entry.price,
      grossAmount: Math.round(grossAmount * 100) / 100,
      fees: Math.round(fees * 100) / 100,
      netAmount,
      financialYear: getFinancialYear(entry.date),
    });
  }

  // Sort trades by date descending
  allTrades.sort((a, b) => b.date.localeCompare(a.date));

  const allTradesWithFees = allTrades.filter((t) => t.fees > 0);

  // Group by FY
  const tradesByFY = new Map<string, ChargeTradeRow[]>();
  for (const trade of allTrades) {
    const list = tradesByFY.get(trade.financialYear) ?? [];
    list.push(trade);
    tradesByFY.set(trade.financialYear, list);
  }

  const summariesByFY: Record<string, ChargesAndFeesSummary> = {};
  const availableFYs = Array.from(tradesByFY.keys()).sort().reverse();

  for (const fy of availableFYs) {
    const trades = tradesByFY.get(fy) ?? [];
    let totalFees = 0;
    let buyFees = 0;
    let sellFees = 0;
    let turnover = 0;

    const monthTotals = new Map<string, number>();
    const symbolTotals = new Map<string, number>();

    for (const t of trades) {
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
        monthTotals.set(month, (monthTotals.get(month) ?? 0) + t.fees);
        symbolTotals.set(t.symbol, (symbolTotals.get(t.symbol) ?? 0) + t.fees);
      }
    }

    totalFees = Math.round(totalFees * 100) / 100;
    buyFees = Math.round(buyFees * 100) / 100;
    sellFees = Math.round(sellFees * 100) / 100;
    turnover = Math.round(turnover * 100) / 100;
    const feesPercentageOfTurnover = turnover > 0 ? (totalFees / turnover) * 100 : 0;

    const feesByMonth = Array.from(monthTotals, ([month, fees]) => ({
      month,
      label: new Date(`${month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      fees: Math.round(fees * 100) / 100,
    })).sort((a, b) => a.month.localeCompare(b.month));

    const feesBySymbol = Array.from(symbolTotals, ([symbol, fees]) => ({
      symbol,
      fees: Math.round(fees * 100) / 100,
    })).sort((a, b) => b.fees - a.fees);

    summariesByFY[fy] = {
      financialYear: fy,
      totalFees,
      buyFees,
      sellFees,
      turnover,
      feesPercentageOfTurnover,
      trades: trades.filter((t) => t.fees > 0),
      feesByMonth,
      feesBySymbol,
    };
  }

  return {
    allTrades,
    allTradesWithFees,
    summariesByFY,
    availableFYs,
  };
}
