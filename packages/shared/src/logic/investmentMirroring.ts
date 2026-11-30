import type { InvestmentLogInput } from '../schemas';

export const INVESTMENT_EXPENSE_CATEGORY_NAME = 'Investments';
export const INVESTMENT_INCOME_CATEGORY_NAME = 'Investment Returns';
export const DIVIDEND_INCOME_CATEGORY_NAME = 'Dividend';
export const INVESTMENT_CHARGES_CATEGORY_NAME = 'Charges & Fees';

export interface InvestmentLogMirrorTransaction {
  date: string;
  type: 'Income' | 'Expense';
  amount: number;
  from_account_id: string;
  notes: string;
  /** Resolved to a real category id by the caller (find-or-create against the DB) — this pure
   * layer only decides which category name and type to use, since it has no DB access. */
  categoryName: string;
  categoryType: 'Income' | 'Expense';
}

/**
 * Decides the cash-side transaction (if any) that should mirror an investment_log entry. A
 * BUY/SELL/SIP/DIVIDEND genuinely moves money in or out of the linked account — without this,
 * net worth double-counts: portfolio value goes up on a BUY while the account's cash balance
 * stays put, as if the money was never spent. BONUS/SPLIT just issue new units with no cash
 * changing hands, so they never mirror.
 *
 * Returns null when there's nothing to record: no linked account, a non-cash action, or a
 * computed amount that isn't a real positive number (the `amount > 0` check constraint on
 * `transactions` would reject it anyway — e.g. a SELL/DIVIDEND whose fees exceed the proceeds).
 */
export interface InvestmentLogMirrorInput {
  date: string;
  symbol: string;
  action: string;
  quantity: number;
  price: number;
  fees?: number | null;
  linked_account_id?: string | null;
  account_id?: string | null;
  description?: string | null;
}

export function buildInvestmentLogMirrorTransaction(
  data: InvestmentLogMirrorInput
): InvestmentLogMirrorTransaction | null {
  const targetAccountId = data.account_id ?? data.linked_account_id;
  if (!targetAccountId) return null;

  const fees = data.fees ?? 0;
  const gross =
    data.action === 'DIVIDEND' && data.quantity === 0
      ? data.price
      : data.quantity * data.price;

  switch (data.action) {
    case 'BUY':
    case 'SIP': {
      const amount = Math.round((gross + fees) * 100) / 100;
      if (!(amount > 0)) return null;
      return {
        date: data.date,
        type: 'Expense',
        amount,
        from_account_id: targetAccountId,
        notes: `Bought ${data.quantity} ${data.symbol} @ ₹${data.price} via Investment Log`,
        categoryName: INVESTMENT_EXPENSE_CATEGORY_NAME,
        categoryType: 'Expense',
      };
    }
    case 'SELL': {
      const amount = Math.round((gross - fees) * 100) / 100;
      if (!(amount > 0)) return null;
      return {
        date: data.date,
        type: 'Income',
        amount,
        from_account_id: targetAccountId,
        notes: `Sold ${data.quantity} ${data.symbol} @ ₹${data.price} via Investment Log`,
        categoryName: INVESTMENT_INCOME_CATEGORY_NAME,
        categoryType: 'Income',
      };
    }
    case 'DIVIDEND': {
      const amount = Math.round((gross - fees) * 100) / 100;
      if (!(amount > 0)) return null;
      return {
        date: data.date,
        type: 'Income',
        amount,
        from_account_id: targetAccountId,
        notes:
          data.action === 'DIVIDEND' && data.quantity === 0
            ? `Received dividend on ${data.symbol} @ ₹${data.price} via Investment Log`
            : `Received dividend on ${data.quantity} ${data.symbol} @ ₹${data.price} via Investment Log`,
        categoryName: DIVIDEND_INCOME_CATEGORY_NAME,
        categoryType: 'Income',
      };
    }
    case 'FEE': {
      const amount = Math.round(fees * 100) / 100;
      if (!(amount > 0)) return null;
      return {
        date: data.date,
        type: 'Expense',
        amount,
        from_account_id: targetAccountId,
        notes: data.description
          ? `${data.description} via Investment Log`
          : `Investment charges via Investment Log`,
        categoryName: INVESTMENT_CHARGES_CATEGORY_NAME,
        categoryType: 'Expense',
      };
    }
    case 'BONUS':
    case 'SPLIT':
      return null;
    default:
      return null;
  }
}
