import { QueryClient } from '@tanstack/react-query';
import { insertIntoMatchingListCaches } from './optimisticListCache';
import { transactionBelongsInCachedQuery } from '../hooks/useTransactions';
import { investmentLogBelongsInCachedQuery } from '../hooks/useInvestmentLog';
import { cashbookBelongsInCachedQuery } from '../hooks/useCashbook';

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

describe('insertIntoMatchingListCaches', () => {
  it('only patches queries the predicate accepts, leaving others untouched', () => {
    const client = makeClient();
    client.setQueryData(['things', 'a'], ['existing-a']);
    client.setQueryData(['things', 'b'], ['existing-b']);

    insertIntoMatchingListCaches(client, ['things'], 'new-item', (key) => key[1] === 'a');

    expect(client.getQueryData(['things', 'a'])).toEqual(['new-item', 'existing-a']);
    expect(client.getQueryData(['things', 'b'])).toEqual(['existing-b']);
  });

  it('leaves non-array cache entries (e.g. a count query) alone', () => {
    const client = makeClient();
    client.setQueryData(['things', 'count'], 5);

    insertIntoMatchingListCaches(client, ['things'], 'new-item', () => true);

    expect(client.getQueryData(['things', 'count'])).toBe(5);
  });
});

describe('transactionBelongsInCachedQuery — regression for the stale-filter bleed bug', () => {
  const newExpense = { type: 'Expense', amount: 100, date: '2026-01-15' } as const;

  it('does NOT accept a cached list keyed to a different type filter', () => {
    const key = ['transactions', 'u1', 'list', { type: 'Income' }, 0, 20];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(false);
  });

  it('accepts a cached list keyed to the matching type filter', () => {
    const key = ['transactions', 'u1', 'list', { type: 'Expense' }, 0, 20];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(true);
  });

  it('accepts a cached list keyed to "All" (no type filter)', () => {
    const key = ['transactions', 'u1', 'list', {}, 0, 20];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(true);
  });

  it('does NOT accept a page other than the first', () => {
    const key = ['transactions', 'u1', 'list', {}, 1, 20];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(false);
  });

  it('does NOT accept a cached list with an active search term', () => {
    const key = ['transactions', 'u1', 'list', { search: 'coffee' }, 0, 20];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(false);
  });

  it('does NOT accept a plain useTransactions(opts) query for a different month', () => {
    const key = ['transactions', 'u1', { page: 0, month: '2025-12' }];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(false);
  });

  it('accepts a plain useTransactions(opts) query for the matching month', () => {
    const key = ['transactions', 'u1', { page: 0, month: '2026-01' }];
    expect(transactionBelongsInCachedQuery(key, newExpense as never)).toBe(true);
  });

  it('end to end: an optimistic Expense insert reaches only the matching cached filters', () => {
    const client = makeClient();
    client.setQueryData(['transactions', 'u1', 'list', { type: 'Income' }, 0, 20], ['income-row']);
    client.setQueryData(['transactions', 'u1', 'list', {}, 0, 20], ['any-row']);
    client.setQueryData(['transactions', 'u1', 'list', { type: 'Expense' }, 0, 20], ['expense-row']);

    insertIntoMatchingListCaches(client, ['transactions', 'u1'], { id: 'temp-1', ...newExpense }, (key) =>
      transactionBelongsInCachedQuery(key, newExpense as never)
    );

    expect(client.getQueryData(['transactions', 'u1', 'list', { type: 'Income' }, 0, 20])).toEqual(['income-row']);
    expect(client.getQueryData(['transactions', 'u1', 'list', {}, 0, 20])).toEqual([
      { id: 'temp-1', ...newExpense },
      'any-row',
    ]);
    expect(client.getQueryData(['transactions', 'u1', 'list', { type: 'Expense' }, 0, 20])).toEqual([
      { id: 'temp-1', ...newExpense },
      'expense-row',
    ]);
  });
});

describe('investmentLogBelongsInCachedQuery', () => {
  const newBuy = { action: 'BUY', asset_type: 'Stock' } as const;

  it('always accepts the unpaginated allInvestmentLog cache', () => {
    expect(investmentLogBelongsInCachedQuery(['allInvestmentLog', 'u1'], newBuy as never)).toBe(true);
  });

  it('does NOT accept a cached list keyed to a different action filter', () => {
    const key = ['investmentLog', 'u1', 'list', { action: 'SELL' }, 0, 10];
    expect(investmentLogBelongsInCachedQuery(key, newBuy as never)).toBe(false);
  });

  it('accepts a cached list keyed to the matching action filter', () => {
    const key = ['investmentLog', 'u1', 'list', { action: 'BUY' }, 0, 10];
    expect(investmentLogBelongsInCachedQuery(key, newBuy as never)).toBe(true);
  });
});

describe('cashbookBelongsInCachedQuery', () => {
  const newGave = { flow: 'Gave' } as const;

  it('always accepts the unpaginated allCashbook cache', () => {
    expect(cashbookBelongsInCachedQuery(['allCashbook', 'u1'], newGave as never)).toBe(true);
  });

  it('does NOT accept a cached list keyed to a different flow filter', () => {
    const key = ['cashbook', 'u1', 'list', { flow: 'Received' }, 0, 10];
    expect(cashbookBelongsInCachedQuery(key, newGave as never)).toBe(false);
  });

  it('accepts a cached list keyed to the matching flow filter', () => {
    const key = ['cashbook', 'u1', 'list', { flow: 'Gave' }, 0, 10];
    expect(cashbookBelongsInCachedQuery(key, newGave as never)).toBe(true);
  });
});
