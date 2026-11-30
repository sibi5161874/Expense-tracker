import { SupabaseClient } from '@supabase/supabase-js';
import type { Database, InvestmentAction } from '../../types';

export const INVESTMENT_LOG_PAGE_SIZE = 10;
const PAGE_SIZE = INVESTMENT_LOG_PAGE_SIZE;

export interface GetInvestmentLogOptions {
  symbol?: string;
  startDate?: string;
  endDate?: string;
  accountId?: string;
  page?: number;
  pageSize?: number;
  action?: InvestmentAction;
  asset_type?: 'Stock' | 'ETF' | 'Mutual Fund' | 'Crypto' | 'Bond' | 'Other';
  /** Free-text match against `symbol` — OR'd with `symbols`/`accountIds` below. A fund's
   * display name (e.g. "Parag Parikh Flexi Cap") isn't a column here, only its AMFI scheme
   * code is, so the caller resolves a display-name match to symbols client-side (from the
   * holdings list it already loads) and passes them in `symbols`; account-name matches are
   * resolved the same way. Same embedded-join-drops-null-rows reasoning as getTransactions. */
  search?: string;
  symbols?: string[];
  accountIds?: string[];
  /** Server-side sort — defaults to date desc. Whitelisted below since it's interpolated
   * straight into the query; `total` (quantity*price+fees) isn't here because it's derived
   * client-side and has no backing column to sort by across pages. */
  sortBy?: 'date' | 'quantity' | 'price';
  sortAscending?: boolean;
}

const SORTABLE_INVESTMENT_LOG_COLUMNS = new Set(['date', 'quantity', 'price']);

function buildSearchOrClause(opts: Pick<GetInvestmentLogOptions, 'search' | 'symbols' | 'accountIds'>): string | null {
  const clauses: string[] = [];
  const search = opts.search?.trim();
  if (search) {
    const escaped = search.replace(/[%,()]/g, (c) => `\\${c}`);
    clauses.push(`symbol.ilike.%${escaped}%`);
  }
  if (opts.symbols?.length) {
    clauses.push(`symbol.in.(${opts.symbols.join(',')})`);
  }
  if (opts.accountIds?.length) {
    clauses.push(`linked_account_id.in.(${opts.accountIds.join(',')})`);
  }
  return clauses.length > 0 ? clauses.join(',') : null;
}

export async function getInvestmentLog(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts: GetInvestmentLogOptions = {}
) {
  let query = supabase
    .from('investment_log')
    .select(`
      *,
      linked_account:accounts!investment_log_linked_account_id_fkey(id, name, type)
    `)
    .eq('user_id', userId);

  if (opts.symbol) {
    query = query.eq('symbol', opts.symbol);
  }

  if (opts.action) {
    query = query.eq('action', opts.action);
  }

  if (opts.asset_type) {
    query = query.eq('asset_type', opts.asset_type);
  }

  if (opts.startDate) {
    query = query.gte('date', opts.startDate);
  }

  if (opts.endDate) {
    query = query.lte('date', opts.endDate);
  }

  if (opts.accountId) {
    query = query.or(`linked_account_id.eq.${opts.accountId},account_id.eq.${opts.accountId}`);
  }

  const searchOr = buildSearchOrClause(opts);
  if (searchOr) {
    query = query.or(searchOr);
  }

  const page = opts.page ?? 0;
  const pageSize = opts.pageSize ?? PAGE_SIZE;
  const from = page * pageSize;
  const to = from + pageSize - 1;

  const sortBy = opts.sortBy && SORTABLE_INVESTMENT_LOG_COLUMNS.has(opts.sortBy) ? opts.sortBy : 'date';
  const sortAscending = opts.sortBy ? (opts.sortAscending ?? true) : false;

  query = query.order(sortBy, { ascending: sortAscending }).range(from, to);

  const { data, error } = await query;

  if (error) throw error;
  return data;
}

/** Row count for the same filters `getInvestmentLog` applies — a separate `head: true`
 * request so paginated views can render "Page X of Y" without widening the main query. */
export async function getInvestmentLogCount(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts: Pick<GetInvestmentLogOptions, 'symbol' | 'startDate' | 'endDate' | 'accountId' | 'action' | 'asset_type' | 'search' | 'symbols' | 'accountIds'> = {}
) {
  let query = supabase
    .from('investment_log')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (opts.symbol) query = query.eq('symbol', opts.symbol);
  if (opts.action) query = query.eq('action', opts.action);
  if (opts.asset_type) query = query.eq('asset_type', opts.asset_type);
  if (opts.startDate) query = query.gte('date', opts.startDate);
  if (opts.endDate) query = query.lte('date', opts.endDate);
  if (opts.accountId) query = query.or(`linked_account_id.eq.${opts.accountId},account_id.eq.${opts.accountId}`);

  const searchOr = buildSearchOrClause(opts);
  if (searchOr) {
    query = query.or(searchOr);
  }

  const { count, error } = await query;

  if (error) throw error;
  return count ?? 0;
}

export async function getInvestmentLogById(
  supabase: SupabaseClient<Database>,
  userId: string,
  id: string
) {
  const { data, error } = await supabase
    .from('investment_log')
    .select(`
      *,
      linked_account:accounts!investment_log_linked_account_id_fkey(id, name, type)
    `)
    .eq('user_id', userId)
    .eq('id', id)
    .single();

  if (error) throw error;
  return data;
}

const ALL_INVESTMENT_LOG_BATCH_SIZE = 1000;

/**
 * Unpaginated fetch for portfolio aggregation (units held, avg cost, P&L) — never
 * for list rendering. RULES.md §14 says this aggregation should ultimately move to
 * a SQL view (Phase 3); this is the interim fix for computing it over the full
 * dataset instead of silently truncating to one page of 50 rows.
 *
 * Pages through the table in batches rather than a single `.limit()` call — a fixed
 * limit silently truncates (and therefore silently corrupts) portfolio math for any
 * user whose investment log grows past that cap, with no error to signal it happened.
 */
export async function getAllInvestmentLog(supabase: SupabaseClient<Database>, userId: string) {
  const all: NonNullable<
    Awaited<ReturnType<typeof fetchInvestmentLogBatch>>
  > = [];

  for (let from = 0; ; from += ALL_INVESTMENT_LOG_BATCH_SIZE) {
    const batch = await fetchInvestmentLogBatch(supabase, userId, from, from + ALL_INVESTMENT_LOG_BATCH_SIZE - 1);
    all.push(...batch);
    if (batch.length < ALL_INVESTMENT_LOG_BATCH_SIZE) break;
  }

  return all;
}

function fetchInvestmentLogBatch(supabase: SupabaseClient<Database>, userId: string, from: number, to: number) {
  return supabase
    .from('investment_log')
    .select('id, date, symbol, exchange, action, quantity, price, fees, asset_type')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .range(from, to)
    .then(({ data, error }) => {
      if (error) throw error;
      return data ?? [];
    });
}
