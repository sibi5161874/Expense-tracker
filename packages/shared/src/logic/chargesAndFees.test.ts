import { describe, it, expect } from 'vitest';
import { computeChargesAndFees, type InvestmentLogTradeEntry } from './chargesAndFees';

describe('computeChargesAndFees', () => {
  const sampleTrades: InvestmentLogTradeEntry[] = [
    {
      id: 'trade-1',
      date: '2025-05-10',
      symbol: 'INFY',
      action: 'BUY',
      quantity: 10,
      price: 1500,
      fees: 25.5,
    },
    {
      id: 'trade-2',
      date: '2025-06-15',
      symbol: 'INFY',
      action: 'SELL',
      quantity: 5,
      price: 1600,
      fees: 20.0,
    },
    {
      id: 'trade-3',
      date: '2025-08-20',
      symbol: 'RELIANCE',
      action: 'BUY',
      quantity: 10,
      price: 2500,
      fees: 50.0,
    },
    {
      id: 'trade-4',
      date: '2024-11-10', // FY 2024-25
      symbol: 'TCS',
      action: 'BUY',
      quantity: 5,
      price: 3500,
      fees: 35.0,
    },
    {
      id: 'trade-5',
      date: '2025-09-01',
      symbol: 'HDFCBANK',
      action: 'BUY',
      quantity: 20,
      price: 1000,
      fees: 0, // 0 fees trade
    },
  ];

  it('correctly splits trades into available financial years', () => {
    const report = computeChargesAndFees(sampleTrades);
    expect(report.availableFYs).toEqual(['FY 2025-26', 'FY 2024-25']);
  });

  it('correctly computes FY totals for fees, buy fees, sell fees, and turnover', () => {
    const report = computeChargesAndFees(sampleTrades);
    const fy2526 = report.summariesByFY['FY 2025-26']!;
    expect(fy2526).toBeDefined();

    // Trades in FY 2025-26:
    // trade-1: BUY INFY 10@1500 (15000), fee 25.5
    // trade-2: SELL INFY 5@1600 (8000), fee 20.0
    // trade-3: BUY RELIANCE 10@2500 (25000), fee 50.0
    // trade-5: BUY HDFCBANK 20@1000 (20000), fee 0
    // Total fees: 25.5 + 20.0 + 50.0 = 95.5
    expect(fy2526.totalFees).toBe(95.5);
    expect(fy2526.buyFees).toBe(75.5);
    expect(fy2526.sellFees).toBe(20.0);

    // Turnover = 15000 + 8000 + 25000 + 20000 = 68000
    expect(fy2526.turnover).toBe(68000);
    expect(fy2526.feesPercentageOfTurnover).toBeCloseTo((95.5 / 68000) * 100, 4);
  });

  it('calculates net amount for BUY as gross + fees, and SELL as gross - fees', () => {
    const report = computeChargesAndFees(sampleTrades);
    const buyTrade = report.allTrades.find((t) => t.id === 'trade-1')!;
    expect(buyTrade.grossAmount).toBe(15000);
    expect(buyTrade.fees).toBe(25.5);
    expect(buyTrade.netAmount).toBe(15025.5);

    const sellTrade = report.allTrades.find((t) => t.id === 'trade-2')!;
    expect(sellTrade.grossAmount).toBe(8000);
    expect(sellTrade.fees).toBe(20.0);
    expect(sellTrade.netAmount).toBe(7980.0);
  });

  it('aggregates fees by month and by symbol in descending fee order', () => {
    const report = computeChargesAndFees(sampleTrades);
    const fy2526 = report.summariesByFY['FY 2025-26']!;

    // By symbol: RELIANCE (50), INFY (45.5)
    expect(fy2526.feesBySymbol[0]).toEqual({ symbol: 'RELIANCE', fees: 50.0 });
    expect(fy2526.feesBySymbol[1]).toEqual({ symbol: 'INFY', fees: 45.5 });

    // By month: 2025-05 (25.5), 2025-06 (20.0), 2025-08 (50.0)
    expect(fy2526.feesByMonth).toHaveLength(3);
    expect(fy2526.feesByMonth[0]!.fees).toBe(25.5);
    expect(fy2526.feesByMonth[1]!.fees).toBe(20.0);
    expect(fy2526.feesByMonth[2]!.fees).toBe(50.0);
  });

  it('handles empty trades list gracefully', () => {
    const report = computeChargesAndFees([]);
    expect(report.allTrades).toHaveLength(0);
    expect(report.allTradesWithFees).toHaveLength(0);
    expect(report.availableFYs).toHaveLength(0);
  });
});
