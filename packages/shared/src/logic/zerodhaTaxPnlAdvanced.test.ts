import { describe, expect, it } from 'vitest';
import {
  extractReportDateRange,
  parseZerodhaTaxPnlAdvanced,
  buildInvestmentDedupKey,
  reconcileTaxPnlAgainstExisting,
  filterTradebookRowsCoveredByTaxPnl,
  type ZerodhaWorkbook,
  type ZerodhaImportContext,
} from './brokerImport';

const brokerAccountId = '11111111-1111-1111-1111-111111111111';
const settlementAccountId = '22222222-2222-2222-2222-222222222222';

const ctx: ZerodhaImportContext = {
  brokerAccountId,
  settlementAccountId,
};

function createSampleZerodhaWorkbook(): ZerodhaWorkbook {
  return {
    sheets: {
      'Tradewise Exits': [
        ['', 'Tradewise Exits from 2024-04-01 to 2025-03-31'],
        ['', ''],
        ['', 'Equity - Short Term'],
        [
          '',
          'Symbol',
          'ISIN',
          'Entry Date',
          'Exit Date',
          'Quantity',
          'Buy Value',
          'Sell Value',
          'Profit',
          'Period of Holding',
          'Fair Market Value',
          'Taxable Profit',
          'Turnover',
          'Brokerage',
          'Exchange Transaction Charges',
          'IPFT',
          'SEBI Charges',
          'CGST',
          'SGST',
          'IGST',
          'Stamp Duty',
          'STT',
        ],
        [
          '',
          'INFY',
          'INE009A01021',
          '2024-05-10',
          '2024-06-15',
          '10',
          '14000',
          '15500',
          '1500',
          '36',
          '0',
          '1500',
          '29500',
          '20',
          '5.5',
          '0.1',
          '0.2',
          '2.3',
          '2.3',
          '0',
          '3',
          '15.5',
        ],
        ['', ''],
        ['', 'Equity - Buyback'],
        [
          '',
          'Symbol',
          'ISIN',
          'Entry Date',
          'Exit Date',
          'Quantity',
          'Buy Value',
          'Sell Value',
          'Profit',
          'Period of Holding',
          'Fair Market Value',
          'Non-Taxable Profit',
          'Turnover',
          'Brokerage',
          'Exchange Transaction Charges',
          'IPFT',
          'SEBI Charges',
          'CGST',
          'SGST',
          'IGST',
          'Stamp Duty',
          'STT',
        ],
        [
          '',
          'TCS',
          'INE467B01029',
          '2023-11-01', // Prior date (out of report range)
          '2024-08-20',
          '5',
          '17500',
          '20000',
          '2500',
          '293',
          '0',
          '2500',
          '37500',
          '0',
          '2.5',
          '0.05',
          '0.1',
          '0.45',
          '0.45',
          '0',
          '0',
          '0',
        ],
        ['', ''],
        ['', 'F&O'],
        [
          '',
          'Symbol',
          'ISIN',
          'Entry Date',
          'Exit Date',
          'Quantity',
          'Buy Value',
          'Sell Value',
          'Profit',
        ],
        ['', 'NIFTY24JUNFUT', '', '2024-06-01', '2024-06-10', '50', '110000', '112000', '2000'],
      ],
      'Equity and Non Equity': [
        ['', 'Account Head', 'Amount'],
        ['', 'Total charges', '52.45'], // 48.9 (INFY) + 3.55 (TCS) = 52.45
      ],
      'Other Debits and Credits': [
        ['', 'Particulars', 'Posting Date', 'Debit', 'Credit'],
        ['', 'DP Charges for INFY', '2024-06-16', '15.93', '0'],
        ['', 'AMC Charges Q1', '2024-06-30', '88.50', '0'],
      ],
      'Dividends & Interest': [
        ['', 'Symbol', 'ISIN', 'Ex-date', 'Quantity', 'Dividend Per Share', 'Net Dividend Amount'],
        ['', 'INFY', 'INE009A01021', '2024-05-31', '10', '28.00', '280.00'],
      ],
    },
  };
}

describe('extractReportDateRange', () => {
  it('extracts date range from Sheet 1 title row', () => {
    const wb = createSampleZerodhaWorkbook();
    const range = extractReportDateRange(wb);
    expect(range).toEqual({
      from: '2024-04-01',
      to: '2025-03-31',
      sourceSheet: 'Tradewise Exits',
    });
  });

  it('returns null if no date range header is found', () => {
    const wb: ZerodhaWorkbook = { sheets: { Empty: [['Nothing here']] } };
    expect(extractReportDateRange(wb)).toBeNull();
  });
});

describe('buildInvestmentDedupKey', () => {
  it('builds dedup key for BUY trade with account_id', () => {
    const key = buildInvestmentDedupKey({
      action: 'BUY',
      symbol: 'INFY',
      date: '2024-05-10',
      quantity: 10,
      price: 1400,
      account_id: brokerAccountId,
    });
    expect(key).toBe(`BUY|INFY|2024-05-10|10|1400|${brokerAccountId}`);
  });

  it('builds dedup key for FEE with description and fees', () => {
    const key = buildInvestmentDedupKey({
      action: 'FEE',
      description: 'DP Charges',
      date: '2024-06-16',
      fees: 15.93,
      account_id: brokerAccountId,
    });
    expect(key).toBe(`FEE|DP Charges|2024-06-16|15.93|${brokerAccountId}`);
  });

  it('builds dedup key for DIVIDEND with settlement account', () => {
    const key = buildInvestmentDedupKey({
      action: 'DIVIDEND',
      symbol: 'INFY',
      date: '2024-05-31',
      quantity: 10,
      price: 28,
      account_id: settlementAccountId,
    });
    expect(key).toBe(`DIVIDEND|INFY|2024-05-31|10|28|${settlementAccountId}`);
  });
});

describe('parseZerodhaTaxPnlAdvanced', () => {
  it('parses Equity trades into BUY and SELL pairs, skips F&O', () => {
    const wb = createSampleZerodhaWorkbook();
    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);

    expect(result.errors).toEqual([]);
    expect(result.dateRange).toEqual({ from: '2024-04-01', to: '2025-03-31' });

    // Expecting:
    // 2 trades -> 4 rows (2 BUY, 2 SELL)
    // Sheet 7 -> 2 FEE rows
    // Sheet 10 -> 1 DIVIDEND row
    // Total = 7 rows
    expect(result.summary.buyCount).toBe(2);
    expect(result.summary.sellCount).toBe(2);
    expect(result.summary.feeCount).toBe(2);
    expect(result.summary.dividendCount).toBe(1);

    // Verify BUY trade for INFY
    const infyBuy = result.validRows.find((r) => r.symbol === 'INFY' && r.action === 'BUY');
    expect(infyBuy).toMatchObject({
      date: '2024-05-10',
      symbol: 'INFY',
      action: 'BUY',
      quantity: 10,
      price: 1400, // 14000 / 10
      fees: 0,
      fees_source: 'broker_tax_pnl',
      account_id: brokerAccountId,
    });

    // Verify SELL trade for INFY with sum of 9 charges:
    // 20 + 5.5 + 0.1 + 0.2 + 2.3 + 2.3 + 0 + 3 + 15.5 = 48.9
    const infySell = result.validRows.find((r) => r.symbol === 'INFY' && r.action === 'SELL');
    expect(infySell).toMatchObject({
      date: '2024-06-15',
      symbol: 'INFY',
      action: 'SELL',
      quantity: 10,
      price: 1550, // 15500 / 10
      fees: 48.9,
      fees_source: 'broker_tax_pnl',
      account_id: brokerAccountId,
    });

    // Verify F&O trade was NOT imported
    const fnoTrade = result.validRows.find((r) => r.symbol.includes('NIFTY'));
    expect(fnoTrade).toBeUndefined();
  });

  it('tags out-of-range dates in source_metadata and counts them', () => {
    const wb = createSampleZerodhaWorkbook();
    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);

    // TCS buy date is 2023-11-01, outside 2024-04-01 to 2025-03-31
    const tcsBuy = result.validRows.find((r) => r.symbol === 'TCS' && r.action === 'BUY');
    expect(tcsBuy).toBeDefined();
    expect(tcsBuy?.date).toBe('2023-11-01');
    expect(tcsBuy?.source_metadata?.outOfRange).toBe(true);
    expect(result.summary.outOfRangeCount).toBeGreaterThanOrEqual(1);
  });

  it('emits FEE rows for Sheet 7 "Other Debits and Credits"', () => {
    const wb = createSampleZerodhaWorkbook();
    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);

    const dpFee = result.validRows.find((r) => r.action === 'FEE' && r.description?.includes('DP Charges'));
    expect(dpFee).toMatchObject({
      date: '2024-06-16',
      action: 'FEE',
      quantity: 0,
      price: 0,
      fees: 15.93,
      fees_source: 'broker_tax_pnl',
      account_id: brokerAccountId,
      description: 'DP Charges for INFY',
    });
  });

  it('routes DIVIDEND rows to the settlement bank account, NEVER broker account', () => {
    const wb = createSampleZerodhaWorkbook();
    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);

    const dividend = result.validRows.find((r) => r.action === 'DIVIDEND');
    expect(dividend).toMatchObject({
      date: '2024-05-31',
      symbol: 'INFY',
      action: 'DIVIDEND',
      quantity: 10,
      price: 28, // 280 / 10
      fees: 0,
      fees_source: 'broker_tax_pnl',
      account_id: settlementAccountId,
      linked_account_id: settlementAccountId,
    });
    expect(dividend?.account_id).not.toBe(brokerAccountId);
  });

  it('performs Sheet 2 reconciliation check and passes when delta <= 1', () => {
    const wb = createSampleZerodhaWorkbook();
    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);

    expect(result.reconciliation.expectedTotalFees).toBe(52.45);
    expect(result.reconciliation.perTradeFees).toBe(52.45); // 48.9 + 3.55
    expect(result.reconciliation.delta).toBeLessThanOrEqual(1);
    expect(result.reconciliation.passed).toBe(true);
    expect(result.reconciliation.requiresConfirmation).toBe(false);
  });

  it('flags reconciliation requiresConfirmation when delta > 1', () => {
    const wb = createSampleZerodhaWorkbook();
    wb.sheets['Equity and Non Equity'] = [
      ['', 'Account Head', 'Amount'],
      ['', 'Total charges', '500.00'], // Mismatched total
    ];
    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);

    expect(result.reconciliation.expectedTotalFees).toBe(500.0);
    expect(result.reconciliation.delta).toBeGreaterThan(1);
    expect(result.reconciliation.passed).toBe(false);
    expect(result.reconciliation.requiresConfirmation).toBe(true);
  });

  it('deduplicates rows against existing keys', () => {
    const wb = createSampleZerodhaWorkbook();
    const existingKey = buildInvestmentDedupKey({
      action: 'BUY',
      symbol: 'INFY',
      date: '2024-05-10',
      quantity: 10,
      price: 1400,
      account_id: brokerAccountId,
    });

    const result = parseZerodhaTaxPnlAdvanced(wb, ctx, [existingKey]);
    expect(result.duplicateCount).toBe(1);
    expect(result.validRows.some((r) => r.symbol === 'INFY' && r.action === 'BUY')).toBe(false);
  });

  it('never emits negative fees on Credit rows in Other Debits and Credits (investment_log_fees_check)', () => {
    const wb = createSampleZerodhaWorkbook();
    wb.sheets['Other Debits and Credits'] = [
      ['', 'Particulars', 'Posting Date', 'Debit', 'Credit'],
      ['', 'DP Charges for INFY', '2024-06-16', '15.93', '0'],
      ['', 'Interest Credit / Refund', '2024-06-20', '0', '42.50'],
      ['', 'Fee Reversal', '2024-06-25', '-10.00', '0'],
    ];

    const result = parseZerodhaTaxPnlAdvanced(wb, ctx);
    for (const row of result.validRows) {
      expect(row.fees ?? 0).toBeGreaterThanOrEqual(0);
      expect(row.price ?? 0).toBeGreaterThanOrEqual(0);
      expect(row.quantity ?? 0).toBeGreaterThanOrEqual(0);
    }

    const creditRow = result.validRows.find((r) => r.description === 'Interest Credit / Refund');
    expect(creditRow).toMatchObject({
      action: 'DIVIDEND',
      symbol: 'CREDIT',
      price: 42.5,
      fees: 0,
    });
  });
});

describe('order-independent Tradebook <-> Tax P&L reconciliation', () => {
  it('enriches existing 1:1 Tradebook SELL row with Tax P&L fees instead of duplicating', () => {
    const wb = createSampleZerodhaWorkbook();
    const parsed = parseZerodhaTaxPnlAdvanced(wb, ctx);
    const infySell = parsed.validRows.find((r) => r.symbol === 'INFY' && r.action === 'SELL')!;

    const existing = [
      {
        id: 'tb-sell-1',
        date: infySell.date,
        symbol: 'INFY',
        action: 'SELL',
        quantity: infySell.quantity ?? 0,
        price: infySell.price ?? 0,
        fees: 0,
        fees_source: null,
        account_id: brokerAccountId,
      },
    ];

    const reconciled = reconcileTaxPnlAgainstExisting([infySell], existing, brokerAccountId);
    expect(reconciled.rowsToInsert).toHaveLength(0);
    expect(reconciled.updates).toHaveLength(1);
    expect(reconciled.updates[0]).toMatchObject({
      id: 'tb-sell-1',
      patch: {
        fees: infySell.fees,
        fees_source: 'broker_tax_pnl',
      },
    });
  });

  it('distributes Tax P&L fees proportionally across partial-fill Tradebook SELL rows', () => {
    const wb = createSampleZerodhaWorkbook();
    const parsed = parseZerodhaTaxPnlAdvanced(wb, ctx);
    const infySell = parsed.validRows.find((r) => r.symbol === 'INFY' && r.action === 'SELL')!;

    const existing = [
      {
        id: 'tb-fill-1',
        date: infySell.date,
        symbol: 'INFY',
        action: 'SELL',
        quantity: 4,
        price: 1795,
        fees: 0,
        fees_source: null,
        account_id: brokerAccountId,
      },
      {
        id: 'tb-fill-2',
        date: infySell.date,
        symbol: 'INFY',
        action: 'SELL',
        quantity: 6,
        price: 1803.33,
        fees: 0,
        fees_source: null,
        account_id: brokerAccountId,
      },
    ];

    const reconciled = reconcileTaxPnlAgainstExisting([infySell], existing, brokerAccountId);
    expect(reconciled.rowsToInsert).toHaveLength(0);
    expect(reconciled.updates).toHaveLength(2);
    const sumFees = reconciled.updates.reduce((s, u) => s + (u.patch.fees ?? 0), 0);
    expect(Math.round(sumFees * 100) / 100).toBe(infySell.fees);
  });

  it('skips Tradebook partial-fill rows already covered by Tax P&L when Tradebook is uploaded second', () => {
    const existing = [
      {
        id: 'tax-sell-1',
        date: '2024-06-15',
        symbol: 'INFY',
        action: 'SELL',
        quantity: 10,
        price: 1800,
        fees: 48.9,
        fees_source: 'broker_tax_pnl',
        account_id: brokerAccountId,
      },
    ];

    const tradebookFills = [
      {
        date: '2024-06-15',
        symbol: 'INFY',
        exchange: 'NSE',
        action: 'SELL' as const,
        quantity: 4,
        price: 1795,
        fees: 0,
        linked_account_id: brokerAccountId,
        asset_type: 'Stock' as const,
      },
      {
        date: '2024-06-15',
        symbol: 'INFY',
        exchange: 'NSE',
        action: 'SELL' as const,
        quantity: 6,
        price: 1803.33,
        fees: 0,
        linked_account_id: brokerAccountId,
        asset_type: 'Stock' as const,
      },
    ];

    const res = filterTradebookRowsCoveredByTaxPnl(tradebookFills, existing, brokerAccountId);
    expect(res.rowsToInsert).toHaveLength(0);
    expect(res.coveredDuplicateCount).toBe(2);
  });
});
