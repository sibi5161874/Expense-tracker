import { toTransactionDefaults, toInvestmentDefaults, toCashbookDefaults } from './quickAddDefaults';
import type { ParseResult } from '@repo/shared/schemas';
import type { Category } from '@repo/shared/types';

function makeResult(candidate: ParseResult['candidate'], kind: ParseResult['kind'] = 'transaction'): ParseResult {
  return {
    kind,
    candidate,
    confidence: 0.9,
    sourceSpans: {},
    missing: [],
    ambiguities: [],
    source: 'local',
    sourceText: 'test',
  };
}

const categories = [
  { id: 'cat-1', name: 'Food & Dining' },
  { id: 'cat-2', name: 'Transportation' },
] as unknown as Category[];

describe('toTransactionDefaults', () => {
  it('maps type/amount/notes/date and resolves the category id by name match', () => {
    const result = makeResult({ type: 'expense', amount: 40, description: 'lunch', category: 'Food & Dining', date: '2026-01-05' });
    const defaults = toTransactionDefaults(result, categories);
    expect(defaults).toEqual({
      type: 'Expense',
      amount: 40,
      category_id: 'cat-1',
      notes: 'lunch',
      date: '2026-01-05',
    });
  });

  it('defaults to Expense when no type was parsed', () => {
    const result = makeResult({ amount: 40, description: 'puffs' });
    expect(toTransactionDefaults(result, categories).type).toBe('Expense');
  });

  it('maps income candidates to the Income type', () => {
    const result = makeResult({ type: 'income', amount: 5000, description: 'salary' });
    expect(toTransactionDefaults(result, categories).type).toBe('Income');
  });

  it('leaves category_id undefined when nothing matches', () => {
    const result = makeResult({ amount: 40, category: 'Nonexistent Category' });
    expect(toTransactionDefaults(result, categories).category_id).toBeUndefined();
  });
});

describe('toInvestmentDefaults', () => {
  it('maps action/symbol/quantity/price/date, defaulting action to BUY and asset_type to Stock', () => {
    const result = makeResult({ action: 'SELL', symbol: 'INFY', quantity: 5, price: 1800, date: '2026-01-05' }, 'investment');
    expect(toInvestmentDefaults(result)).toEqual({
      action: 'SELL',
      asset_type: 'Stock',
      symbol: 'INFY',
      quantity: 5,
      price: 1800,
      date: '2026-01-05',
    });
  });

  it('defaults action to BUY when none was parsed', () => {
    const result = makeResult({ symbol: 'TCS' }, 'investment');
    expect(toInvestmentDefaults(result).action).toBe('BUY');
  });
});

describe('toCashbookDefaults', () => {
  it('maps flow/amount/counterparty/notes/date, defaulting flow to Gave', () => {
    const result = makeResult({ flow: 'Received', amount: 500, counterparty: 'Priya', description: 'borrowed' }, 'cashbook');
    expect(toCashbookDefaults(result)).toEqual({
      flow: 'Received',
      amount: 500,
      counterparty: 'Priya',
      notes: 'borrowed',
      date: undefined,
    });
  });

  it('defaults flow to Gave when none was parsed', () => {
    const result = makeResult({ amount: 500 }, 'cashbook');
    expect(toCashbookDefaults(result).flow).toBe('Gave');
  });
});
