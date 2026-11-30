import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types';
import { monthDateRange } from '../../utils/date';

export const TRANSACTIONS_PAGE_SIZE = 10;
const PAGE_SIZE = TRANSACTIONS_PAGE_SIZE;

export interface GetTransactionsOptions {
  month?: string;
  startDate?: string;
  endDate?: string;
  accountId?: string;
  page?: number;
  pageSize?: number;
  type?: 'Income' | 'Expense' | 'Transfer';
  category_id?: string;
  /** Free-text match against `notes` — combined with `categoryIds`/`accountIds` below via OR,
   * so a search box backed by this option matches on notes OR a matching category/account
   * name, without ever doing an embedded-table OR filter (PostgREST would require an inner
   * join for that, which would silently drop every transaction with no category assigned). */
  search?: string;
  /** Category ids whose name matched `search`, resolved client-side (categories are a small,
   * already-cached list) and passed in here rather than filtered via an embedded join. */
  categoryIds?: string[];
  /** Account ids whose name matched `search`, matched against either side of the transaction
   * (from_account_id or to_account_id) — same reasoning as categoryIds. */
  accountIds?: string[];
  /** Server-side sort — defaults to date desc. Whitelisted below since it's interpolated
   * straight into the query. */
  sortBy?: 'date' | 'amount';
  sortAscending?: boolean;
}

const SORTABLE_TRANSACTIONS_COLUMNS = new Set(['date', 'amount']);

/** Builds the shared `.or(...)` search clause so getTransactions and getTransactionsCount can
 * never drift apart on what "search" means. Returns null when there's nothing to search by. */
function buildSearchOrClause(opts: Pick<GetTransactionsOptions, 'search' | 'categoryIds' | 'accountIds'>): string | null {
  const clauses: string[] = [];
  const search = opts.search?.trim();
  if (search) {
    // Escape PostgREST's own special characters in an ilike pattern so a literal "%" or ","
    // typed by the user can't widen the match or break the filter string.
    const escaped = search.replace(/[%,()]/g, (c) => `\\${c}`);
    clauses.push(`notes.ilike.%${escaped}%`);
  }
  if (opts.categoryIds?.length) {
    clauses.push(`category_id.in.(${opts.categoryIds.join(',')})`);
  }
  if (opts.accountIds?.length) {
    const ids = opts.accountIds.join(',');
    clauses.push(`from_account_id.in.(${ids})`);
    clauses.push(`to_account_id.in.(${ids})`);
  }
  return clauses.length > 0 ? clauses.join(',') : null;
}

export async function getTransactions(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts: GetTransactionsOptions = {}
) {
  let query = supabase
    .from('transactions')
    .select(`
      *,
      from_account:accounts!transactions_from_account_id_fkey(id, name, type),
      to_account:accounts!transactions_to_account_id_fkey(id, name, type),
      category:categories(id, name, type)
    `)
    .eq('user_id', userId);

  if (opts.month) {
    const { from: monthStart, to: monthEnd } = monthDateRange(opts.month);
    query = query.gte('date', monthStart).lt('date', monthEnd);
  }

  if (opts.startDate) {
    query = query.gte('date', opts.startDate);
  }

  if (opts.endDate) {
    query = query.lte('date', opts.endDate);
  }

  if (opts.accountId) {
    query = query.or(`from_account_id.eq.${opts.accountId},to_account_id.eq.${opts.accountId}`);
  }

  if (opts.type) {
    query = query.eq('type', opts.type);
  }

  if (opts.category_id) {
    query = query.eq('category_id', opts.category_id);
  }

  const searchOr = buildSearchOrClause(opts);
  if (searchOr) {
    query = query.or(searchOr);
  }

  const page = opts.page ?? 0;
  const pageSize = opts.pageSize ?? PAGE_SIZE;
  const from = page * pageSize;
  const to = from + pageSize - 1;

  const sortBy = opts.sortBy && SORTABLE_TRANSACTIONS_COLUMNS.has(opts.sortBy) ? opts.sortBy : 'date';
  const sortAscending = opts.sortBy ? (opts.sortAscending ?? true) : false;

  query = query.order(sortBy, { ascending: sortAscending }).range(from, to);

  const { data, error } = await query;

  if (error) throw error;
  return data;
}

/** Row count for the same filters `getTransactions` applies — a separate `head: true` request
 * so paginated list views can render "Page X of Y" without widening the main query's payload
 * with a count on every page fetch. */
export async function getTransactionsCount(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts: Pick<GetTransactionsOptions, 'month' | 'startDate' | 'endDate' | 'accountId' | 'type' | 'category_id' | 'search' | 'categoryIds' | 'accountIds'> = {}
) {
  let query = supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (opts.month) {
    const { from: monthStart, to: monthEnd } = monthDateRange(opts.month);
    query = query.gte('date', monthStart).lt('date', monthEnd);
  }

  if (opts.startDate) {
    query = query.gte('date', opts.startDate);
  }

  if (opts.endDate) {
    query = query.lte('date', opts.endDate);
  }

  if (opts.accountId) {
    query = query.or(`from_account_id.eq.${opts.accountId},to_account_id.eq.${opts.accountId}`);
  }

  if (opts.type) {
    query = query.eq('type', opts.type);
  }

  if (opts.category_id) {
    query = query.eq('category_id', opts.category_id);
  }

  const searchOr = buildSearchOrClause(opts);
  if (searchOr) {
    query = query.or(searchOr);
  }

  const { count, error } = await query;

  if (error) throw error;
  return count ?? 0;
}

export async function getTransactionById(
  supabase: SupabaseClient<Database>,
  userId: string,
  id: string
) {
  const { data, error } = await supabase
    .from('transactions')
    .select(`
      *,
      from_account:accounts!transactions_from_account_id_fkey(id, name, type),
      to_account:accounts!transactions_to_account_id_fkey(id, name, type),
      category:categories(id, name, type)
    `)
    .eq('user_id', userId)
    .eq('id', id)
    .single();

  if (error) throw error;
  return data;
}

/** Unpaginated fetch for aggregate calculations (dashboard/monthly totals) — never for list rendering. */
export async function getAllTransactionsForMonth(
  supabase: SupabaseClient<Database>,
  userId: string,
  month: string
) {
  const { from: monthStart, to: monthEnd } = monthDateRange(month);
  const { data, error } = await supabase
    .from('transactions')
    .select('id, date, type, amount, category_id, category:categories(name)')
    .eq('user_id', userId)
    .gte('date', monthStart)
    .lt('date', monthEnd);

  if (error) throw error;
  return data;
}

/**
 * Every transaction on one exact date, with the full account/category joins — for the
 * calendar view's date-detail page. Deliberately not `getTransactions({ month })` filtered
 * client-side to one day: that's paginated at 50/page ordered by date, so a month with more
 * than 50 transactions could silently drop the requested day's rows off the end of page 0.
 */
export async function getTransactionsForDate(supabase: SupabaseClient<Database>, userId: string, date: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select(`
      *,
      from_account:accounts!transactions_from_account_id_fkey(id, name, type),
      to_account:accounts!transactions_to_account_id_fkey(id, name, type),
      category:categories(id, name, type)
    `)
    .eq('user_id', userId)
    .eq('date', date);

  if (error) throw error;
  return data;
}

/**
 * Unpaginated fetch for report/aggregate calculations (net worth, year in review,
 * spending trend, account-wise flow) — never for list rendering. Omit `from`/`to`
 * to fetch all-time (capped at 20,000 rows as a safety limit).
 */
export async function getAllTransactionsForReports(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts: { from?: string; to?: string } = {}
) {
  let query = supabase
    .from('transactions')
    .select(
      'id, date, type, amount, category_id, from_account_id, to_account_id, category:categories(name), from_account:accounts!transactions_from_account_id_fkey(name), to_account:accounts!transactions_to_account_id_fkey(name)'
    )
    .eq('user_id', userId);

  if (opts.from) query = query.gte('date', opts.from);
  if (opts.to) query = query.lt('date', opts.to);

  const { data, error } = await query.order('date', { ascending: true }).limit(20000);

  if (error) throw error;
  return data;
}

/**
 * Rolling-window Expense fetch for the dashboard's coffee-spend insight — deliberately its
 * own minimal query (type/amount/notes/sub_category/category name only) rather than widening
 * getAllTransactionsForReports' select, which several reports already depend on the exact
 * shape of.
 */
export async function getRecentExpensesForInsight(supabase: SupabaseClient<Database>, userId: string, sinceDate: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select('type, amount, notes, sub_category, category:categories(name)')
    .eq('user_id', userId)
    .eq('type', 'Expense')
    .gte('date', sinceDate);

  if (error) throw error;
  return data;
}
