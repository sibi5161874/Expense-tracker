import type { ParseResult } from '@repo/shared/schemas';
import type { TransactionInput, InvestmentLogInput, CashbookInput } from '@repo/shared/schemas';
import type { Category } from '@repo/shared/types';

/**
 * Maps a quick-add `ParseResult` onto the sheet's partial defaults. Mirrors web's
 * equivalent mapping in QuickAddInput.tsx — kept per-app rather than in packages/shared
 * because each app resolves `category_id` against its own live `useCategories()` list,
 * so the shared part (reading `candidate` fields) is a handful of lines either way.
 */
export function toTransactionDefaults(
  result: ParseResult,
  categories: Category[] | undefined
): Partial<TransactionInput> {
  const { candidate } = result;
  const catLower = candidate.category?.toLowerCase();
  const matched = catLower
    ? categories?.find(
        (c) => c.name.toLowerCase().includes(catLower) || catLower.includes(c.name.toLowerCase())
      )
    : undefined;

  return {
    type: candidate.type === 'income' ? 'Income' : candidate.type === 'transfer' ? 'Transfer' : 'Expense',
    amount: candidate.amount,
    category_id: matched?.id,
    notes: candidate.description,
    date: candidate.date,
  };
}

export function toInvestmentDefaults(result: ParseResult): Partial<InvestmentLogInput> {
  const { candidate } = result;
  return {
    action: candidate.action ?? 'BUY',
    asset_type: 'Stock',
    symbol: candidate.symbol,
    quantity: candidate.quantity,
    price: candidate.price,
    date: candidate.date,
  };
}

export function toCashbookDefaults(result: ParseResult): Partial<CashbookInput> {
  const { candidate } = result;
  return {
    flow: candidate.flow ?? 'Gave',
    amount: candidate.amount,
    counterparty: candidate.counterparty,
    notes: candidate.description,
    date: candidate.date,
  };
}
