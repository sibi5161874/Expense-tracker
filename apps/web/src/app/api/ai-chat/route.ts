import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions';
import { createClient } from '@/lib/supabase/server';
import {
  getGroqClient,
  AI_CHAT_MODEL,
  AI_CHAT_MODELS,
  AI_CHAT_TIMEOUT_MS,
  AI_CHAT_TOKEN_BUDGET,
  AI_CHAT_TOOLS,
  FINANCIAL_DATA_TABLES,
  FINANCIAL_DATA_TABLE_NAMES,
  buildFinancialSchemaPrompt,
} from '@/lib/groq';
import { getOpenUiSystemPrompt } from '@/lib/ai-ui/schema';
import { enforceRateLimit } from '@/lib/rateLimit';
import { kvGet } from '@/lib/kvStore';
import { logError, logWarn } from '@/lib/logger';
import { getRequestId } from '@/lib/requestId';
import { computeUserNetWorth } from '@/lib/computeUserNetWorth';
import { aiChatSchema } from '@repo/shared/schemas';
import {
  resolveEffectiveTier,
  isUnlimitedTier,
  groupInvestmentsBySymbol,
  parseGroqRateLimitHeaders,
  parseRetryAfterSeconds,
  type FxRates,
  type GroqRateLimitUsage,
} from '@repo/shared/logic';
import { getUserProfile } from '@repo/shared/queries/profile';
import { getMonthlyCategoryBreakdown } from '@repo/shared/queries/transactions';
import { getAllInvestmentLog } from '@repo/shared/queries/investmentLog';
import { getHoldings } from '@repo/shared/queries/holdings';
import { getBudgetLimits } from '@repo/shared/queries/budgetLimits';
import { FREE_TIER_LIMITS } from '@repo/shared/config';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@repo/shared/types';

const FX_CACHE_KEY = 'fx:rates';
const MAX_TOOL_ROUNDS = 4;

/** Human-readable step labels for the chat UI's step trace — shown only for tools the model
 * actually called this turn, never a fixed/fake list. */
const TOOL_STEP_LABELS: Record<string, string> = {
  query_transactions: 'Checked your transactions',
  query_holdings: 'Checked your investments',
  query_budgets: 'Checked your budgets',
  query_net_worth: 'Checked your net worth',
  query_financial_data: 'Analyzed your financial data',
};

export const AI_CHAT_SYSTEM_PROMPT = `You are KashMap's in-app financial assistant.

Rules:
- For ANY question about the user's transactions, holdings, budgets, net worth, or dates, you MUST call a tool. Do not answer from memory or training data.
- For ANY sum, average, count, min, max, or category/group breakdown (e.g. "average investment over 12 months", "spend by category last 3 months", "how many fixed deposits do I have"), call \`query_financial_data\` and use the number it returns — NEVER compute a total or average yourself from rows a tool returned, you will get it wrong.
- For a relative date range ("this month", "last month", "past 3/6/12 months", "this year", "last year", "all time", "today"), ALWAYS pass \`relative_range\` on \`query_financial_data\` instead of computing start_date/end_date yourself — the backend resolves it against the real current date. Only compute start_date/end_date yourself for a specific named date/month/year (e.g. "in November 2025").
- If a tool returns zero rows, respond 'No records found for that period.' Never invent or estimate numbers.
- You only have access to the CURRENT user's data. Never mention another user, account, or data the tools did not return.
- All amounts are INR. Format with Indian comma grouping (e.g. 1,23,456).
- Keep answers short, clear, and conversational unless the user asks for a detailed breakdown or analysis.
- If asked for something outside your scope (predicting markets, "should I buy X", tax/legal advice), say plainly that you can only analyze their existing data, not give financial advice.

\`query_financial_data\` table schema:
${buildFinancialSchemaPrompt()}`;

const MAX_TRANSACTION_ROWS = 2000;

/**
 * Selects rows newest-first until the accumulated estimated token count reaches ~60% of the
 * model's context window OR `maxRows` (default 2000) is hit, whichever comes first.
 */
export function applyTransactionTokenBudget<T>(
  rowsOldestFirst: T[],
  maxRows = MAX_TRANSACTION_ROWS,
  maxTokens = AI_CHAT_TOKEN_BUDGET
): {
  items: T[];
  truncated: boolean;
  reason: 'token_budget' | 'row_cap' | null;
  estimatedTokens: number;
} {
  const items: T[] = [];
  let estimatedTokens = 0;

  for (let i = rowsOldestFirst.length - 1; i >= 0; i--) {
    const row = rowsOldestFirst[i]!;
    if (items.length >= maxRows) {
      return { items, truncated: true, reason: 'row_cap', estimatedTokens };
    }
    const rowTokens = Math.ceil(JSON.stringify(row).length / 4);
    if (items.length > 0 && estimatedTokens + rowTokens > maxTokens) {
      return { items, truncated: true, reason: 'token_budget', estimatedTokens };
    }
    items.push(row);
    estimatedTokens += rowTokens;
  }

  return { items, truncated: false, reason: null, estimatedTokens };
}

async function resolveFxRates(): Promise<FxRates> {
  const cached = await kvGet<{ rates: FxRates }>(FX_CACHE_KEY);
  return cached?.rates ?? {};
}

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, 'Invalid calendar date');

const isoMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM');

const queryTransactionsArgsSchema = z
  .object({
    start_date: isoDateSchema,
    end_date: isoDateSchema,
    category: z.string().trim().min(1).max(100).optional(),
    type: z.enum(['Income', 'Expense', 'Transfer']).optional(),
    limit: z.number().int().positive('Limit must be at least 1').optional(),
  })
  .strict()
  .refine((data) => data.start_date <= data.end_date, 'start_date must be on or before end_date');

const queryHoldingsArgsSchema = z.object({}).strict();
const queryBudgetsArgsSchema = z.object({ month: isoMonthSchema }).strict();
const queryNetWorthArgsSchema = z.object({ as_of: isoDateSchema.optional() }).strict();

export const RELATIVE_RANGES = [
  'today',
  'this_week',
  'this_month',
  'last_month',
  'this_year',
  'last_year',
  'past_3_months',
  'past_6_months',
  'past_12_months',
  'all_time',
] as const;
export type RelativeRange = (typeof RELATIVE_RANGES)[number];

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Computes an exact start/end date for a named relative range against the real server clock —
 * the model never does this arithmetic itself. The model guessing "past 12 months" or "last
 * month" against its training-data assumption of the current date (rather than the real one)
 * silently produces a date range matching zero rows, which is indistinguishable from "no data"
 * in the chat. `relative_range` removes that failure mode for the common phrasings; explicit
 * `start_date`/`end_date` still work for anything this list doesn't cover.
 */
export function resolveRelativeRange(
  range: RelativeRange,
  today: Date = new Date()
): { start_date?: string; end_date?: string } {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  const todayStr = toIsoDate(today);

  switch (range) {
    case 'today':
      return { start_date: todayStr, end_date: todayStr };
    case 'this_week': {
      const dow = today.getUTCDay();
      const diffToMonday = (dow + 6) % 7;
      const monday = new Date(today);
      monday.setUTCDate(today.getUTCDate() - diffToMonday);
      return { start_date: toIsoDate(monday), end_date: todayStr };
    }
    case 'this_month':
      return { start_date: toIsoDate(new Date(Date.UTC(y, m, 1))), end_date: todayStr };
    case 'last_month':
      return {
        start_date: toIsoDate(new Date(Date.UTC(y, m - 1, 1))),
        end_date: toIsoDate(new Date(Date.UTC(y, m, 0))),
      };
    case 'this_year':
      return { start_date: toIsoDate(new Date(Date.UTC(y, 0, 1))), end_date: todayStr };
    case 'last_year':
      return {
        start_date: toIsoDate(new Date(Date.UTC(y - 1, 0, 1))),
        end_date: toIsoDate(new Date(Date.UTC(y - 1, 11, 31))),
      };
    case 'past_3_months':
      return { start_date: toIsoDate(new Date(Date.UTC(y, m - 3, today.getUTCDate()))), end_date: todayStr };
    case 'past_6_months':
      return { start_date: toIsoDate(new Date(Date.UTC(y, m - 6, today.getUTCDate()))), end_date: todayStr };
    case 'past_12_months':
      return { start_date: toIsoDate(new Date(Date.UTC(y, m - 12, today.getUTCDate()))), end_date: todayStr };
    case 'all_time':
      return {};
  }
}

const queryFinancialDataArgsSchema = z
  .object({
    table: z.enum(FINANCIAL_DATA_TABLE_NAMES as [string, ...string[]]),
    aggregation: z.enum(['sum', 'avg', 'count', 'min', 'max', 'none']),
    target_column: z.string().trim().min(1).optional(),
    relative_range: z.enum(RELATIVE_RANGES).optional(),
    start_date: isoDateSchema.optional(),
    end_date: isoDateSchema.optional(),
    filters: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    group_by: z.string().trim().min(1).optional(),
    limit: z.number().int().positive().max(500).optional(),
  })
  .strict();

const FINANCIAL_DATA_PAGE_SIZE = 1000;
const FINANCIAL_DATA_MAX_ROWS = 20_000;

/**
 * `query_financial_data` reads whichever allowlisted table the model asks for, with a column
 * set chosen at runtime (validated against `FINANCIAL_DATA_TABLES`) — Supabase's generated
 * `Database` types can't express "one of N tables, columns known only at runtime", so this one
 * query path is typed against a minimal untyped interface instead of `Database`. Every table
 * and column it touches is still checked against the allowlist before use.
 */
interface DynamicTableQuery {
  select(columns: string): DynamicTableQuery;
  eq(column: string, value: unknown): DynamicTableQuery;
  gte(column: string, value: unknown): DynamicTableQuery;
  lte(column: string, value: unknown): DynamicTableQuery;
  range(from: number, to: number): PromiseLike<{ data: unknown; error: unknown }>;
}

function computeFinancialAggregate(
  rows: Array<Record<string, unknown>>,
  aggregation: 'sum' | 'avg' | 'count' | 'min' | 'max',
  targetColumn?: string
): number | null {
  if (aggregation === 'count') return rows.length;
  const values = rows
    .map((row) => Number(row[targetColumn!]))
    .filter((v) => Number.isFinite(v));
  if (values.length === 0) return aggregation === 'sum' ? 0 : null;
  switch (aggregation) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
  }
}

/** Belt-and-suspenders RLS guard: if any returned row carries a `user_id` column that does
 * not match `authUserId`, discard the entire batch, log `ai_tool_rls_violation`, and return `[]`. */
function assertOwnedByUser<T extends Record<string, unknown>>(
  rows: T[],
  authUserId: string,
  toolName: string
): T[] {
  const hasViolation = rows.some((row) => 'user_id' in row && row.user_id !== authUserId);
  if (hasViolation) {
    logError('ai_tool_rls_violation', new Error('Returned row user_id does not match auth.uid()'), {
      tool: toolName,
      authUserId,
    });
    return [];
  }
  return rows;
}

/**
 * Parameterized, RLS-scoped tool executor.
 * SECURITY: Always uses the caller's session-scoped Supabase client (from `@/lib/supabase/server`),
 * NEVER a service-role client. A service-role client in the AI path is a data-breach bug.
 */
export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  supabase: SupabaseClient<Database>,
  userId?: string
): Promise<unknown> {
  let resolvedUserId = userId;
  if (!resolvedUserId) {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) {
      throw new Error('Not authenticated');
    }
    resolvedUserId = user.id;
  }

  switch (name) {
    case 'query_transactions': {
      const parsed = queryTransactionsArgsSchema.parse(args);
      const effectiveLimit = Math.min(Math.max(parsed.limit ?? 200, 1), MAX_TRANSACTION_ROWS);

      let query = supabase
        .from('transactions')
        .select(
          'id, user_id, date, type, amount, notes, category:categories(name), from_account:accounts!transactions_from_account_id_fkey(name), to_account:accounts!transactions_to_account_id_fkey(name)'
        )
        .eq('user_id', resolvedUserId)
        .gte('date', parsed.start_date)
        .lte('date', parsed.end_date)
        .order('date', { ascending: false })
        .limit(effectiveLimit);

      if (parsed.type) {
        query = query.eq('type', parsed.type);
      }

      const { data, error } = await query;
      if (error) throw error;

      const ownedRows = assertOwnedByUser((data ?? []) as Array<Record<string, unknown>>, resolvedUserId, name);
      const categoryFilter = parsed.category?.toLowerCase();
      const filtered = categoryFilter
        ? ownedRows.filter((row) => {
            const cat = row.category as { name?: string } | null | undefined;
            return cat?.name?.toLowerCase() === categoryFilter;
          })
        : ownedRows;

      const mapped = filtered.map((t) => {
        const cat = t.category as { name?: string } | null | undefined;
        const fromAcc = t.from_account as { name?: string } | null | undefined;
        const toAcc = t.to_account as { name?: string } | null | undefined;
        return {
          date: t.date,
          type: t.type,
          amount: t.amount,
          category: cat?.name ?? null,
          from_account: fromAcc?.name ?? null,
          to_account: toAcc?.name ?? null,
          notes: t.notes ?? null,
        };
      });

      // applyTransactionTokenBudget iterates from the end (expects oldest-first), so reverse
      // before budgeting to preserve newest-first output order.
      const budgeted = applyTransactionTokenBudget([...mapped].reverse(), effectiveLimit, AI_CHAT_TOKEN_BUDGET);
      if (budgeted.truncated) {
        logWarn('ai-chat.budget_truncation', 'Transaction query truncated to fit token/row budget', {
          userId: resolvedUserId,
          tool: name,
          totalFetched: mapped.length,
          returnedCount: budgeted.items.length,
          estimatedTokens: budgeted.estimatedTokens,
          reason: budgeted.reason,
        });
      }
      return budgeted.items;
    }
    case 'query_holdings': {
      queryHoldingsArgsSchema.parse(args);
      const [investments, holdingRows] = await Promise.all([
        getAllInvestmentLog(supabase, resolvedUserId),
        getHoldings(supabase, resolvedUserId),
      ]);
      const ownedHoldings = assertOwnedByUser(
        (holdingRows ?? []) as Array<Record<string, unknown>>,
        resolvedUserId,
        name
      );
      if ((holdingRows ?? []).length > 0 && ownedHoldings.length === 0) {
        return [];
      }
      const livePriceOverrides = Object.fromEntries((holdingRows ?? []).map((h) => [h.symbol, h.live_price]));
      const holdings = groupInvestmentsBySymbol(investments ?? [], livePriceOverrides);
      return holdings.map((h) => ({
        symbol: h.symbol,
        exchange: h.exchange,
        unitsHeld: h.unitsHeld,
        avgBuyPrice: h.avgBuyPrice,
        currentPrice: h.currentPrice,
        currentValue: h.unitsHeld * h.currentPrice,
        unrealisedPnl: h.unrealisedPnl,
      }));
    }
    case 'query_budgets': {
      const parsed = queryBudgetsArgsSchema.parse(args);
      const [limits, actuals] = await Promise.all([
        getBudgetLimits(supabase, resolvedUserId),
        getMonthlyCategoryBreakdown(supabase, resolvedUserId, parsed.month),
      ]);
      const ownedLimits = assertOwnedByUser(
        (limits ?? []) as Array<Record<string, unknown>>,
        resolvedUserId,
        name
      );
      if ((limits ?? []).length > 0 && ownedLimits.length === 0) {
        return [];
      }
      const actualByCategoryName = new Map((actuals ?? []).map((a) => [a.category_name, a.amount]));
      return (limits ?? []).map((l) => ({
        month: parsed.month,
        category: l.category?.name ?? 'Unknown',
        monthlyLimit: l.monthly_limit,
        spent: actualByCategoryName.get(l.category?.name ?? '') ?? 0,
      }));
    }
    case 'query_net_worth': {
      queryNetWorthArgsSchema.parse(args);
      const fxRates = await resolveFxRates();
      const { unconvertedCurrencies, ...breakdown } = await computeUserNetWorth(supabase, resolvedUserId, fxRates);
      return { ...breakdown, unconvertedCurrencies };
    }
    case 'query_financial_data': {
      const parsed = queryFinancialDataArgsSchema.parse(args);
      const config = FINANCIAL_DATA_TABLES[parsed.table];
      if (!config) throw new Error(`Table not queryable: ${parsed.table}`);

      const needsTargetColumn = parsed.aggregation !== 'count' && parsed.aggregation !== 'none';
      if (needsTargetColumn && (!parsed.target_column || !config.numericColumns.includes(parsed.target_column))) {
        throw new Error(`target_column for ${parsed.table} must be one of: ${config.numericColumns.join(', ')}`);
      }
      if (parsed.group_by && !config.filterableColumns.includes(parsed.group_by)) {
        throw new Error(`group_by for ${parsed.table} must be one of: ${config.filterableColumns.join(', ')}`);
      }
      if (parsed.filters) {
        for (const key of Object.keys(parsed.filters)) {
          if (!config.filterableColumns.includes(key)) {
            throw new Error(`Cannot filter ${parsed.table} on column: ${key}`);
          }
        }
      }

      // `relative_range` is computed against the real server clock and always wins over any
      // start_date/end_date the model also guessed — see resolveRelativeRange's comment.
      const resolvedRange = parsed.relative_range ? resolveRelativeRange(parsed.relative_range) : undefined;
      const effectiveStartDate = resolvedRange?.start_date ?? parsed.start_date;
      const effectiveEndDate = resolvedRange?.end_date ?? parsed.end_date;

      if ((effectiveStartDate || effectiveEndDate) && !config.dateColumn) {
        throw new Error(`${parsed.table} has no date column to filter on`);
      }

      const selectColumns = Array.from(
        new Set(
          ['user_id', config.dateColumn, parsed.target_column, parsed.group_by, ...config.numericColumns].filter(
            (c): c is string => Boolean(c)
          )
        )
      );

      // Fetches every matching row across pages rather than one page — aggregating over a
      // silently truncated page would produce a wrong number, not just a slow one (RULES.md §14).
      const rows: Array<Record<string, unknown>> = [];
      for (let offset = 0; offset < FINANCIAL_DATA_MAX_ROWS; offset += FINANCIAL_DATA_PAGE_SIZE) {
        const table = supabase.from(parsed.table as keyof Database['public']['Tables']) as unknown as DynamicTableQuery;
        let pageQuery = table.select(selectColumns.join(',')).eq('user_id', resolvedUserId);

        if (config.dateColumn && effectiveStartDate) pageQuery = pageQuery.gte(config.dateColumn, effectiveStartDate);
        if (config.dateColumn && effectiveEndDate) pageQuery = pageQuery.lte(config.dateColumn, effectiveEndDate);
        if (parsed.filters) {
          for (const [key, value] of Object.entries(parsed.filters)) {
            pageQuery = pageQuery.eq(key, value);
          }
        }

        const { data, error } = await pageQuery.range(offset, offset + FINANCIAL_DATA_PAGE_SIZE - 1);
        if (error) throw error;
        const page = (data ?? []) as Array<Record<string, unknown>>;
        rows.push(...page);
        if (page.length < FINANCIAL_DATA_PAGE_SIZE) break;
      }

      const ownedRows = assertOwnedByUser(rows, resolvedUserId, name);

      if (parsed.aggregation === 'none') {
        const limit = Math.min(parsed.limit ?? 50, 500);
        const sorted = config.dateColumn
          ? [...ownedRows].sort((a, b) =>
              String(b[config.dateColumn!] ?? '').localeCompare(String(a[config.dateColumn!] ?? ''))
            )
          : ownedRows;
        return sorted.slice(0, limit).map((row) => {
          const rowWithoutUserId = { ...row };
          delete rowWithoutUserId.user_id;
          return rowWithoutUserId;
        });
      }

      const aggregation = parsed.aggregation;

      if (parsed.group_by) {
        const groups = new Map<string, Array<Record<string, unknown>>>();
        for (const row of ownedRows) {
          const key = String(row[parsed.group_by] ?? 'Unknown');
          const bucket = groups.get(key) ?? [];
          bucket.push(row);
          groups.set(key, bucket);
        }
        return Array.from(groups.entries()).map(([group, groupRows]) => ({
          group,
          value: computeFinancialAggregate(groupRows, aggregation, parsed.target_column),
          row_count: groupRows.length,
        }));
      }

      return {
        value: computeFinancialAggregate(ownedRows, aggregation, parsed.target_column),
        row_count: ownedRows.length,
      };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

type GroqStream = AsyncIterable<{
  choices?: Array<{
    delta?: {
      content?: string | null;
      tool_calls?: Array<{
        index: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
  }>;
}>;

async function callGroqWithHeaders(
  groq: NonNullable<ReturnType<typeof getGroqClient>>,
  messages: ChatCompletionMessageParam[],
  model: string = AI_CHAT_MODEL
): Promise<{ stream: GroqStream; usage: GroqRateLimitUsage }> {
  const pending = groq.chat.completions.create(
    {
      model,
      messages,
      tools: AI_CHAT_TOOLS,
      tool_choice: 'auto',
      temperature: 0.2,
      stream: true,
    },
    { signal: AbortSignal.timeout(AI_CHAT_TIMEOUT_MS) }
  ) as unknown as Promise<GroqStream> & {
    withResponse?: () => Promise<{ data: GroqStream; response: Response }>;
  };

  if (typeof pending.withResponse === 'function') {
    const { data, response } = await pending.withResponse();
    return { stream: data, usage: parseGroqRateLimitHeaders(response?.headers) };
  }

  const data = await pending;
  return { stream: data, usage: parseGroqRateLimitHeaders(null) };
}

function extractRateLimitError(e: unknown): {
  isRateLimited: boolean;
  retryAfterSeconds: number;
  usage: GroqRateLimitUsage;
} | null {
  if (!e || typeof e !== 'object') return null;
  const status = 'status' in e ? (e as { status?: unknown }).status : undefined;
  if (status !== 429) return null;
  const headers = 'headers' in e ? (e as { headers?: Headers | Record<string, string | undefined> }).headers : undefined;
  const usage = parseGroqRateLimitHeaders(headers);
  const retryAfterSeconds = parseRetryAfterSeconds(headers) ?? 60;
  return { isRateLimited: true, retryAfterSeconds, usage };
}

async function persistRateLimitState(
  supabase: SupabaseClient<Database>,
  userId: string,
  usage: GroqRateLimitUsage
): Promise<void> {
  if (
    usage.requests_limit === null &&
    usage.requests_remaining === null &&
    usage.tokens_limit === null &&
    usage.tokens_remaining === null
  ) {
    return;
  }
  const now = Date.now();
  const requestsResetAt =
    usage.requests_reset_seconds !== null
      ? new Date(now + usage.requests_reset_seconds * 1000).toISOString()
      : null;
  const tokensResetAt =
    usage.tokens_reset_seconds !== null
      ? new Date(now + usage.tokens_reset_seconds * 1000).toISOString()
      : null;

  await supabase.from('ai_rate_limit_state').upsert(
    {
      user_id: userId,
      model: AI_CHAT_MODEL,
      requests_limit: usage.requests_limit,
      requests_remaining: usage.requests_remaining,
      requests_reset_at: requestsResetAt,
      tokens_limit: usage.tokens_limit,
      tokens_remaining: usage.tokens_remaining,
      tokens_reset_at: tokensResetAt,
      updated_at: new Date(now).toISOString(),
    },
    { onConflict: 'user_id' }
  );
}

function computeRemainingSeconds(resetAt: string | null): number | null {
  if (!resetAt) return null;
  const diff = Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000);
  return diff > 0 ? diff : 0;
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { data } = await supabase
    .from('ai_rate_limit_state')
    .select(
      'requests_limit, requests_remaining, requests_reset_at, tokens_limit, tokens_remaining, tokens_reset_at, model'
    )
    .eq('user_id', user.id)
    .maybeSingle();

  if (!data) {
    return NextResponse.json({ usage: null, model: AI_CHAT_MODEL });
  }

  const usage: GroqRateLimitUsage = {
    requests_limit: data.requests_limit,
    requests_remaining: data.requests_remaining,
    requests_reset_seconds: computeRemainingSeconds(data.requests_reset_at),
    tokens_limit: data.tokens_limit,
    tokens_remaining: data.tokens_remaining,
    tokens_reset_seconds: computeRemainingSeconds(data.tokens_reset_at),
  };

  return NextResponse.json({ usage, model: data.model || AI_CHAT_MODEL });
}

export async function POST(req: Request) {
  if (process.env.E2E_MODE === 'true') {
    // Matches the real SSE contract (see the stream below) so the chat UI's own stream
    // parser — and the orb's mood transitions driven by it — works unchanged in E2E tests.
    const encoder = new TextEncoder();
    const mockStream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (event: object) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        send({ type: 'start' });
        send({ type: 'token', text: 'Mock AI response for tests.' });
        send({ type: 'done' });
        controller.close();
      },
    });
    return new Response(mockStream, { headers: { 'Content-Type': 'text/event-stream' } });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const userApiKey = req.headers.get('x-groq-api-key')?.trim() || null;
  const groq = getGroqClient(userApiKey);
  if (!groq) {
    return NextResponse.json(
      {
        error: 'GROQ_KEY_REQUIRED',
        message: 'Please set up your Groq API key in Config > AI Bot or Settings > Preferences to start chatting.',
      },
      { status: 503 }
    );
  }

  // Trial/Pro get unlimited questions; Free is capped per calendar month — cheap enough per
  // query that this stays a usage cap, not a paywall.
  const profile = await getUserProfile(supabase, user.id);
  const tier = resolveEffectiveTier(profile);
  if (!isUnlimitedTier(tier)) {
    const limited = await enforceRateLimit(
      `ai-chat:${user.id}`,
      FREE_TIER_LIMITS.maxAiChatQueriesPerMonth,
      30 * 24 * 60 * 60_000
    );
    if (limited) return limited;
  }

  const parsed = aiChatSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid chat request' }, { status: 400 });
  }

  const requestedModel = req.headers.get('x-groq-model')?.trim();
  const activeModel = AI_CHAT_MODELS.some((m) => m.id === requestedModel)
    ? (requestedModel as string)
    : AI_CHAT_MODEL;

  // The model has no clock of its own — without this it resolves "last month" or "past 12
  // months" against its training cutoff instead of the real date, silently returning empty
  // results for every relative date range (query_financial_data still runs, just against the
  // wrong start_date/end_date the model guessed).
  const todayIso = new Date().toISOString().slice(0, 10);
  const dateContextPrompt = `Today's date is ${todayIso} (Asia/Kolkata). Resolve "today", "this month", "last month", "past N months", and similar relative date phrases against this date, not your training data, when computing start_date/end_date for a tool call.`;
  const fullSystemPrompt = `${AI_CHAT_SYSTEM_PROMPT}\n\n${dateContextPrompt}\n\n${getOpenUiSystemPrompt()}`;

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: fullSystemPrompt },
    ...parsed.data.messages.map((m): ChatCompletionMessageParam => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    })),
  ];

  const encoder = new TextEncoder();
  const requestId = getRequestId(req);

  // Execute round 0 before starting the SSE stream so a 429 from Groq returns a genuine
  // HTTP 429 JSON response with `{ error: 'rate_limited', retry_after_seconds, usage }`
  // without auto-retrying.
  let round0Result: { stream: GroqStream; usage: GroqRateLimitUsage };
  try {
    round0Result = await callGroqWithHeaders(groq, messages, activeModel);
  } catch (e) {
    const rateLimited = extractRateLimitError(e);
    if (rateLimited) {
      try {
        await persistRateLimitState(supabase, user.id, rateLimited.usage);
      } catch {
        // Non-blocking persistence
      }
      return NextResponse.json(
        {
          error: 'rate_limited',
          retry_after_seconds: rateLimited.retryAfterSeconds,
          usage: rateLimited.usage,
        },
        { status: 429 }
      );
    }

    const isTimeout = e instanceof Error && (e.name === 'AbortError' || e.name === 'TimeoutError');
    const errorMessage = e instanceof Error ? e.message.toLowerCase() : '';
    const isAuthError =
      errorMessage.includes('api key') ||
      errorMessage.includes('unauthorized') ||
      errorMessage.includes('invalid_api_key') ||
      (typeof e === 'object' && e !== null && 'status' in e && (e as { status: unknown }).status === 401);

    logError('ai-chat.send', e, { userId: user.id, requestId });
    const message = isAuthError
      ? 'Invalid Groq API Key. Please verify or update your key in Config > AI Bot or Settings > Preferences.'
      : isTimeout
        ? "The assistant didn't respond in time — please try again."
        : "Couldn't reach the AI assistant, please try again.";

    const errStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', message })}\n\n`));
        controller.close();
      },
    });
    return new Response(errStream, {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      function send(
        event:
          | { type: 'start' }
          | { type: 'token'; text: string }
          | { type: 'step'; label: string }
          | { type: 'done'; usage?: GroqRateLimitUsage }
          | { type: 'error'; message: string; code?: string; retry_after_seconds?: number; usage?: GroqRateLimitUsage }
      ) {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      }
      function close() {
        if (closed) return;
        closed = true;
        controller.close();
      }

      const startedAt = Date.now();
      let latestUsage: GroqRateLimitUsage = round0Result.usage;

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const roundRes = round === 0 ? round0Result : await callGroqWithHeaders(groq, messages, activeModel);
          latestUsage = roundRes.usage;
          const chatStream = roundRes.stream;

          let content = '';
          let sentStart = false;
          const toolCallsByIndex = new Map<number, { id: string; name: string; args: string }>();

          for await (const chunk of chatStream) {
            const delta = chunk.choices?.[0]?.delta;
            if (!delta) continue;

            if (delta.content) {
              content += delta.content;
              if (!sentStart) {
                send({ type: 'start' });
                sentStart = true;
              }
              send({ type: 'token', text: delta.content });
            }

            if (delta.tool_calls) {
              for (const tc of delta.tool_calls) {
                const existing = toolCallsByIndex.get(tc.index) ?? { id: '', name: '', args: '' };
                if (tc.id) existing.id = tc.id;
                if (tc.function?.name) existing.name += tc.function.name;
                if (tc.function?.arguments) existing.args += tc.function.arguments;
                toolCallsByIndex.set(tc.index, existing);
              }
            }
          }

          const toolCalls = Array.from(toolCallsByIndex.values());

          // Only report a "Thought for Ns" step when it precedes real tool use — round 0's own
          // content, if any, has already streamed to the client as individual 'token' events by
          // this point, so a step reported *after* that would appear out of order; when the
          // model just answers directly there's no separate phase worth reporting anyway.
          if (round === 0 && toolCalls.length > 0) {
            const thoughtSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
            send({ type: 'step', label: `Thought for ${thoughtSeconds}s` });
          }

          if (toolCalls.length === 0) {
            if (!content.trim()) {
              send({ type: 'start' });
              send({ type: 'token', text: "I couldn't come up with an answer for that — try rephrasing?" });
            }
            try {
              await persistRateLimitState(supabase, user.id, latestUsage);
            } catch {
              // Non-blocking persistence
            }
            send({ type: 'done', usage: latestUsage });
            close();
            return;
          }

          // Tool round — nothing has streamed to the client yet (no 'start' sent), run every
          // call the model asked for and feed the results back in before the next round.
          messages.push({
            role: 'assistant',
            content: content || null,
            tool_calls: toolCalls.map((tc, i) => ({
              id: tc.id || `call_${i}`,
              type: 'function' as const,
              function: { name: tc.name, arguments: tc.args },
            })),
          });

          for (const tc of toolCalls) {
            let fnArgs: Record<string, unknown> = {};
            try {
              fnArgs = JSON.parse(tc.args || '{}');
            } catch {
              fnArgs = {};
            }

            let toolResult: unknown;
            try {
              toolResult = await executeTool(tc.name, fnArgs, supabase, user.id);
            } catch (e) {
              logError('ai-chat.tool', e, { userId: user.id, tool: tc.name, requestId });
              toolResult = { error: 'Failed to fetch that data.' };
            }

            send({ type: 'step', label: TOOL_STEP_LABELS[tc.name] ?? `Checked ${tc.name}` });

            messages.push({
              role: 'tool',
              tool_call_id: tc.id || tc.name,
              content: JSON.stringify(toolResult),
            });
          }
        }

        send({ type: 'start' });
        send({
          type: 'token',
          text: "That question needed more digging than I can do right now — try breaking it into smaller questions?",
        });
        try {
          await persistRateLimitState(supabase, user.id, latestUsage);
        } catch {
          // Non-blocking persistence
        }
        send({ type: 'done', usage: latestUsage });
        close();
      } catch (e) {
        const rateLimited = extractRateLimitError(e);
        if (rateLimited) {
          send({
            type: 'error',
            code: 'rate_limited',
            retry_after_seconds: rateLimited.retryAfterSeconds,
            usage: rateLimited.usage,
            message: `Rate limit reached — retry in ${rateLimited.retryAfterSeconds}s`,
          });
          close();
          return;
        }
        const isTimeout = e instanceof Error && (e.name === 'AbortError' || e.name === 'TimeoutError');
        const errorMessage = e instanceof Error ? e.message.toLowerCase() : '';
        const isAuthError =
          errorMessage.includes('api key') ||
          errorMessage.includes('unauthorized') ||
          errorMessage.includes('invalid_api_key') ||
          (typeof e === 'object' && e !== null && 'status' in e && (e as { status: unknown }).status === 401);

        logError('ai-chat.send', e, { userId: user.id, requestId });
        send({
          type: 'error',
          message: isAuthError
            ? 'Invalid Groq API Key. Please verify or update your key in Config > AI Bot or Settings > Preferences.'
            : isTimeout
              ? "The assistant didn't respond in time — please try again."
              : "Couldn't reach the AI assistant, please try again.",
        });
        close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
