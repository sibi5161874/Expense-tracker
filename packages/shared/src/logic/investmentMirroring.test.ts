import { describe, it, expect } from 'vitest';
import {
  buildInvestmentLogMirrorTransaction,
  DIVIDEND_INCOME_CATEGORY_NAME,
  INVESTMENT_EXPENSE_CATEGORY_NAME,
  INVESTMENT_INCOME_CATEGORY_NAME,
  INVESTMENT_CHARGES_CATEGORY_NAME,
} from './investmentMirroring';

const base = {
  date: '2026-01-05',
  symbol: 'RELIANCE',
  quantity: 10,
  price: 2500,
  fees: 20,
  linked_account_id: 'account-1',
};

describe('buildInvestmentLogMirrorTransaction', () => {
  it('mirrors a BUY as an Expense for quantity*price + fees', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'BUY' });
    expect(result).toEqual({
      date: '2026-01-05',
      type: 'Expense',
      amount: 25020,
      from_account_id: 'account-1',
      notes: 'Bought 10 RELIANCE @ ₹2500 via Investment Log',
      categoryName: INVESTMENT_EXPENSE_CATEGORY_NAME,
      categoryType: 'Expense',
    });
  });

  it('mirrors a SIP the same way as a BUY', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'SIP' });
    expect(result?.type).toBe('Expense');
    expect(result?.amount).toBe(25020);
  });

  it('mirrors a SELL as Income for quantity*price - fees', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'SELL' });
    expect(result).toEqual({
      date: '2026-01-05',
      type: 'Income',
      amount: 24980,
      from_account_id: 'account-1',
      notes: 'Sold 10 RELIANCE @ ₹2500 via Investment Log',
      categoryName: INVESTMENT_INCOME_CATEGORY_NAME,
      categoryType: 'Income',
    });
  });

  it('mirrors a DIVIDEND as Income under Dividend category', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'DIVIDEND' });
    expect(result?.type).toBe('Income');
    expect(result?.categoryName).toBe(DIVIDEND_INCOME_CATEGORY_NAME);
    expect(result?.notes).toContain('Received dividend on');
  });

  it('mirrors a DIVIDEND with quantity=0 using price as dividend amount', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'DIVIDEND', quantity: 0, price: 500, fees: 0 });
    expect(result).toEqual({
      date: '2026-01-05',
      type: 'Income',
      amount: 500,
      from_account_id: 'account-1',
      notes: 'Received dividend on RELIANCE @ ₹500 via Investment Log',
      categoryName: DIVIDEND_INCOME_CATEGORY_NAME,
      categoryType: 'Income',
    });
  });

  it('never mirrors a BONUS — no cash changes hands', () => {
    expect(buildInvestmentLogMirrorTransaction({ ...base, action: 'BONUS' })).toBeNull();
  });

  it('never mirrors a SPLIT — no cash changes hands', () => {
    expect(buildInvestmentLogMirrorTransaction({ ...base, action: 'SPLIT' })).toBeNull();
  });

  it('never mirrors when no account is linked', () => {
    expect(
      buildInvestmentLogMirrorTransaction({ ...base, action: 'BUY', linked_account_id: '' })
    ).toBeNull();
  });

  it('never mirrors a SELL/DIVIDEND whose fees would leave a non-positive amount', () => {
    expect(
      buildInvestmentLogMirrorTransaction({ ...base, action: 'SELL', quantity: 1, price: 10, fees: 50 })
    ).toBeNull();
  });

  it('mirrors a BUY with 0 fees as a strictly positive Expense', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'BUY', fees: 0 });
    expect(result).not.toBeNull();
    expect(result?.type).toBe('Expense');
    expect(result?.amount).toBe(25000);
    expect(result?.amount).toBeGreaterThan(0);
  });

  it('mirrors a SELL with 0 fees as a strictly positive Income', () => {
    const result = buildInvestmentLogMirrorTransaction({ ...base, action: 'SELL', fees: 0 });
    expect(result).not.toBeNull();
    expect(result?.type).toBe('Income');
    expect(result?.amount).toBe(25000);
    expect(result?.amount).toBeGreaterThan(0);
  });

  it('accurately rounds fractional quantities and decimal prices to 2 decimal places', () => {
    const result = buildInvestmentLogMirrorTransaction({
      ...base,
      action: 'BUY',
      quantity: 1.5,
      price: 333.333,
      fees: 1.25,
    });
    expect(result).not.toBeNull();
    // 1.5 * 333.333 = 499.9995; 499.9995 + 1.25 = 501.2495 -> rounds to 501.25
    expect(result?.amount).toBe(501.25);
    expect(result?.type).toBe('Expense');
  });

  it('returns null if gross + fees equals 0 or is negative', () => {
    expect(
      buildInvestmentLogMirrorTransaction({ ...base, action: 'BUY', quantity: 0, price: 0, fees: 0 })
    ).toBeNull();
  });

  it('mirrors a FEE as an Expense under Charges & Fees category', () => {
    const result = buildInvestmentLogMirrorTransaction({
      date: '2026-02-10',
      symbol: 'CHARGES',
      action: 'FEE',
      quantity: 0,
      price: 0,
      fees: 15.34,
      description: 'DP Charges',
      account_id: 'demat-acct',
    });
    expect(result).toEqual({
      date: '2026-02-10',
      type: 'Expense',
      amount: 15.34,
      from_account_id: 'demat-acct',
      notes: 'DP Charges via Investment Log',
      categoryName: INVESTMENT_CHARGES_CATEGORY_NAME,
      categoryType: 'Expense',
    });
  });

  it('prefers account_id over linked_account_id when both are present', () => {
    const result = buildInvestmentLogMirrorTransaction({
      ...base,
      action: 'BUY',
      account_id: 'broker-acct-custom',
      linked_account_id: 'default-acct',
    });
    expect(result?.from_account_id).toBe('broker-acct-custom');
  });

  it('routes DIVIDEND to the provided account_id (settlement bank account)', () => {
    const result = buildInvestmentLogMirrorTransaction({
      ...base,
      action: 'DIVIDEND',
      quantity: 50,
      price: 10,
      account_id: 'bank-savings-acct',
    });
    expect(result?.from_account_id).toBe('bank-savings-acct');
    expect(result?.type).toBe('Income');
    expect(result?.amount).toBe(480); // 500 gross - 20 fee
  });
});
