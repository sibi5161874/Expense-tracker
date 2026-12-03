import { describe, expect, it, vi, beforeEach } from 'vitest';
import { POST, applyTransactionTokenBudget, executeTool, AI_CHAT_SYSTEM_PROMPT } from './route';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@repo/shared/types';

const {
  getUserMock,
  enforceRateLimitMock,
  getGroqClientMock,
  createCompletionMock,
  getUserProfileMock,
  resolveEffectiveTierMock,
  isUnlimitedTierMock,
  computeUserNetWorthMock,
} = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  enforceRateLimitMock: vi.fn().mockResolvedValue(null),
  getGroqClientMock: vi.fn(),
  createCompletionMock: vi.fn(),
  getUserProfileMock: vi.fn(),
  resolveEffectiveTierMock: vi.fn().mockReturnValue('free'),
  isUnlimitedTierMock: vi.fn().mockReturnValue(false),
  computeUserNetWorthMock: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: getUserMock } }),
}));
vi.mock('@/lib/rateLimit', () => ({ enforceRateLimit: enforceRateLimitMock }));
vi.mock('@/lib/groq', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/groq')>();
  return {
    ...actual,
    getGroqClient: getGroqClientMock,
    AI_CHAT_MODEL: 'openai/gpt-oss-120b',
    AI_CHAT_MODELS: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Recommended)' },
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Fast)' },
    ],
    AI_CHAT_TIMEOUT_MS: 25_000,
    AI_CHAT_TOKEN_BUDGET: 78_643,
    AI_CHAT_TOOLS: [
      { type: 'function', function: { name: 'query_transactions', parameters: {} } },
      { type: 'function', function: { name: 'query_holdings', parameters: {} } },
      { type: 'function', function: { name: 'query_budgets', parameters: {} } },
      { type: 'function', function: { name: 'query_net_worth', parameters: {} } },
    ],
  };
});
vi.mock('@/lib/computeUserNetWorth', () => ({ computeUserNetWorth: computeUserNetWorthMock }));
vi.mock('@/lib/kvStore', () => ({ kvGet: vi.fn().mockResolvedValue(null) }));
vi.mock('@repo/shared/queries/profile', () => ({ getUserProfile: getUserProfileMock }));
vi.mock('@repo/shared/queries/transactions', () => ({
  getAllTransactionsForReports: vi.fn().mockResolvedValue([]),
  getMonthlyCategoryBreakdown: vi.fn().mockResolvedValue([]),
}));
vi.mock('@repo/shared/queries/investmentLog', () => ({ getAllInvestmentLog: vi.fn().mockResolvedValue([]) }));
vi.mock('@repo/shared/queries/holdings', () => ({ getHoldings: vi.fn().mockResolvedValue([]) }));
vi.mock('@repo/shared/queries/budgetLimits', () => ({ getBudgetLimits: vi.fn().mockResolvedValue([]) }));
vi.mock('@repo/shared/queries/goals', () => ({ getGoals: vi.fn().mockResolvedValue([]) }));
vi.mock('@repo/shared/queries/recurringTransactions', () => ({ getRecurringTransactions: vi.fn().mockResolvedValue([]) }));
vi.mock('@repo/shared/queries/insurance', () => ({ getInsurancePolicies: vi.fn().mockResolvedValue([]) }));
vi.mock('@repo/shared/logic', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@repo/shared/logic')>();
  return {
    ...actual,
    resolveEffectiveTier: resolveEffectiveTierMock,
    isUnlimitedTier: isUnlimitedTierMock,
  };
});

function makeRequest(body: unknown) {
  return new Request('http://localhost/api/ai-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

type Delta = { content?: string; tool_calls?: Array<{ index: number; id?: string; function?: { name?: string; arguments?: string } }> };

/** A fake Groq streamed response: an async-iterable of chunks, one per delta given. */
function fakeStream(deltas: Delta[]) {
  return {
    [Symbol.asyncIterator]: async function* () {
      for (const delta of deltas) {
        yield { choices: [{ delta }] };
      }
    },
  };
}

/** Reads every SSE `data: {...}` event out of the route's streamed Response body. */
async function readEvents(res: Response): Promise<Array<Record<string, unknown>>> {
  const text = await res.text();
  return text
    .split('\n\n')
    .filter((chunk) => chunk.startsWith('data: '))
    .map((chunk) => JSON.parse(chunk.slice('data: '.length)));
}

const validBody = { messages: [{ role: 'user', content: 'What is my net worth?' }] };

describe('POST /api/ai-chat', () => {
  beforeEach(() => {
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: 'user_1' } } });
    enforceRateLimitMock.mockClear().mockResolvedValue(null);
    getGroqClientMock.mockReset().mockReturnValue({
      chat: {
        completions: {
          create: createCompletionMock,
        },
      },
    });
    createCompletionMock.mockReset();
    getUserProfileMock.mockReset().mockResolvedValue(null);
    resolveEffectiveTierMock.mockClear().mockReturnValue('free');
    isUnlimitedTierMock.mockClear().mockReturnValue(false);
    computeUserNetWorthMock.mockReset().mockResolvedValue({ netWorth: 100000, unconvertedCurrencies: [] });
  });

  it('returns 401 when there is no authenticated user', async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(401);
  });

  it('returns 503 when Groq is not configured', async () => {
    getGroqClientMock.mockReturnValue(null);
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(503);
  });

  it('returns 400 on an invalid body', async () => {
    const res = await POST(makeRequest({ messages: [] }));
    expect(res.status).toBe(400);
    expect(createCompletionMock).not.toHaveBeenCalled();
  });

  it('enforces the rate limit for a free-tier user', async () => {
    const limitedResponse = new Response(null, { status: 429 });
    enforceRateLimitMock.mockResolvedValue(limitedResponse);
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(429);
    expect(createCompletionMock).not.toHaveBeenCalled();
  });

  it('skips the rate limit entirely for a Pro/trial user', async () => {
    isUnlimitedTierMock.mockReturnValue(true);
    createCompletionMock.mockResolvedValue(fakeStream([{ content: 'You have no transactions yet.' }]));
    await POST(makeRequest(validBody));
    expect(enforceRateLimitMock).not.toHaveBeenCalled();
  });

  it('streams the final reply token by token when Groq answers without needing a tool', async () => {
    createCompletionMock.mockResolvedValue(
      fakeStream([{ content: 'Your net worth ' }, { content: 'is looking good.' }])
    );
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/event-stream');

    const events = await readEvents(res);
    // No tool use means no separate "thinking" phase to report — content streams immediately.
    expect(events.some((e) => e.type === 'step')).toBe(false);
    expect(events[0]).toEqual({ type: 'start' });
    expect(events.filter((e) => e.type === 'token').map((e) => e.text).join('')).toBe(
      'Your net worth is looking good.'
    );
    expect(events.at(-1)).toMatchObject({ type: 'done' });
  });

  it('runs the requested tool and feeds the result back before streaming the answer, with a step event per tool', async () => {
    createCompletionMock
      .mockResolvedValueOnce(
        fakeStream([
          {
            tool_calls: [
              { index: 0, id: 'call_1', function: { name: 'query_net_worth', arguments: '' } },
            ],
          },
          { tool_calls: [{ index: 0, function: { arguments: '{}' } }] },
        ])
      )
      .mockResolvedValueOnce(fakeStream([{ content: 'Your net worth is ₹1,00,000.' }]));

    const res = await POST(makeRequest(validBody));
    const events = await readEvents(res);

    expect(computeUserNetWorthMock).toHaveBeenCalledWith(expect.anything(), 'user_1', {});
    expect(createCompletionMock).toHaveBeenCalledTimes(2);
    const stepLabels = events.filter((e) => e.type === 'step').map((e) => e.label);
    expect(stepLabels).toEqual([expect.stringMatching(/^Thought for \d+s$/), 'Checked your net worth']);
    expect(events.filter((e) => e.type === 'token').map((e) => e.text).join('')).toBe(
      'Your net worth is ₹1,00,000.'
    );

    // The second call must include the tool response feeding the first call's result back in.
    const secondCallArgs = createCompletionMock.mock.calls[1]![0];
    const toolResultContent = secondCallArgs.messages.at(-1);
    expect(toolResultContent.role).toBe('tool');
    expect(toolResultContent.tool_call_id).toBe('call_1');
    expect(JSON.parse(toolResultContent.content)).toEqual({ netWorth: 100000, unconvertedCurrencies: [] });
  });

  it('emits an error event (still HTTP 200, since streaming already started) when the Groq call throws', async () => {
    createCompletionMock.mockRejectedValue(new Error('upstream down'));
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    const events = await readEvents(res);
    expect(events).toEqual([{ type: 'error', message: "Couldn't reach the AI assistant, please try again." }]);
  });

  it('emits a timeout-specific error event when the Groq call times out', async () => {
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';
    createCompletionMock.mockRejectedValue(abortError);
    const res = await POST(makeRequest(validBody));
    const events = await readEvents(res);
    expect(events).toEqual([{ type: 'error', message: "The assistant didn't respond in time — please try again." }]);
  });
});

describe('applyTransactionTokenBudget', () => {
  it('returns rows newest-first and stops when token budget is reached', () => {
    const rows = [
      { id: 1, note: 'a'.repeat(40) },
      { id: 2, note: 'b'.repeat(40) },
      { id: 3, note: 'c'.repeat(40) },
    ];
    // Each row is ~60 chars (~15 tokens); budget of 30 tokens keeps newest 2 rows.
    const res = applyTransactionTokenBudget(rows, 2000, 30);
    expect(res.items.map((r) => r.id)).toEqual([3, 2]);
    expect(res.truncated).toBe(true);
    expect(res.reason).toBe('token_budget');
  });

  it('stops when row cap is reached even if token budget has headroom', () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({ id: i + 1 }));
    const res = applyTransactionTokenBudget(rows, 3, 100_000);
    expect(res.items.map((r) => r.id)).toEqual([5, 4, 3]);
    expect(res.truncated).toBe(true);
    expect(res.reason).toBe('row_cap');
  });
});

function makeMockSupabase(rows: unknown[] = [], authUserId = 'user_session_1') {
  const limitSpy = vi.fn();
  const builder: Record<string, unknown> = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: limitSpy,
    then: (resolve: (val: { data: unknown[]; error: null }) => unknown) =>
      Promise.resolve({ data: rows, error: null }).then(resolve),
  };
  limitSpy.mockReturnValue(builder);
  const fromSpy = vi.fn(() => builder);
  const getUserSpy = vi.fn().mockResolvedValue({ data: { user: { id: authUserId } }, error: null });
  const supabase = {
    auth: { getUser: getUserSpy },
    from: fromSpy,
  } as unknown as SupabaseClient<Database>;

  return {
    supabase,
    fromSpy,
    limitSpy,
    getUserSpy,
    builder: builder as {
      eq: ReturnType<typeof vi.fn>;
      gte: ReturnType<typeof vi.fn>;
      lte: ReturnType<typeof vi.fn>;
    },
  };
}

describe('executeTool (Feature 2)', () => {
  it('validates args and runs parameterized query_transactions using the user session client', async () => {
    const { supabase, fromSpy, limitSpy, getUserSpy, builder } = makeMockSupabase([
      {
        id: 'tx_1',
        user_id: 'user_session_1',
        date: '2025-01-15',
        type: 'Expense',
        amount: 1200,
        notes: 'Lunch',
        category: { name: 'Food' },
        from_account: { name: 'HDFC' },
        to_account: null,
      },
    ]);

    const result = await executeTool(
      'query_transactions',
      { start_date: '2025-01-01', end_date: '2025-01-31', type: 'Expense', limit: 50 },
      supabase
    );

    expect(getUserSpy).toHaveBeenCalledTimes(1);
    expect(fromSpy).toHaveBeenCalledWith('transactions');
    expect(builder.eq).toHaveBeenCalledWith('user_id', 'user_session_1');
    expect(builder.gte).toHaveBeenCalledWith('date', '2025-01-01');
    expect(builder.lte).toHaveBeenCalledWith('date', '2025-01-31');
    expect(limitSpy).toHaveBeenCalledWith(50);
    expect(result).toEqual([
      {
        date: '2025-01-15',
        type: 'Expense',
        amount: 1200,
        category: 'Food',
        from_account: 'HDFC',
        to_account: null,
        notes: 'Lunch',
      },
    ]);
  });

  it('throws before querying on bad date string', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool('query_transactions', { start_date: '2025-02-31', end_date: '2025-03-01' }, supabase, 'user_1')
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('clamps limit=99999 to 2000', async () => {
    const { supabase, limitSpy } = makeMockSupabase([]);
    await executeTool(
      'query_transactions',
      { start_date: '2025-01-01', end_date: '2025-01-31', limit: 99999 },
      supabase,
      'user_1'
    );
    expect(limitSpy).toHaveBeenCalledWith(2000);
  });

  it('throws when limit is negative (limit=-1)', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool(
        'query_transactions',
        { start_date: '2025-01-01', end_date: '2025-01-31', limit: -1 },
        supabase,
        'user_1'
      )
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('rejects unknown fields in args', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool(
        'query_transactions',
        { start_date: '2025-01-01', end_date: '2025-01-31', user_id: 'other_user' },
        supabase,
        'user_1'
      )
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('discards rows and returns empty array if user_id does not match auth.uid()', async () => {
    const { supabase } = makeMockSupabase([
      {
        id: 'tx_leak',
        user_id: 'user_b',
        date: '2025-01-15',
        type: 'Expense',
        amount: 999,
        notes: null,
        category: null,
        from_account: null,
        to_account: null,
      },
    ]);
    const result = await executeTool(
      'query_transactions',
      { start_date: '2025-01-01', end_date: '2025-01-31' },
      supabase,
      'user_a'
    );
    expect(result).toEqual([]);
  });

  it('system prompt contains mandatory tool-calling and INR guardrails', () => {
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('MUST call a tool');
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('No records found for that period.');
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('CURRENT user');
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('1,23,456');
  });
});

describe('executeTool query_financial_data (universal aggregation tool)', () => {
  it('computes a server-side sum over the user-session-scoped client, never service_role', async () => {
    const { supabase, fromSpy, builder } = makeMockSupabase([
      { user_id: 'user_1', date: '2025-01-05', amount: 500 },
      { user_id: 'user_1', date: '2025-01-20', amount: 700 },
    ]);

    const result = await executeTool(
      'query_financial_data',
      { table: 'transactions', aggregation: 'sum', target_column: 'amount', start_date: '2025-01-01', end_date: '2025-01-31' },
      supabase,
      'user_1'
    );

    expect(fromSpy).toHaveBeenCalledWith('transactions');
    expect(builder.eq).toHaveBeenCalledWith('user_id', 'user_1');
    expect(builder.gte).toHaveBeenCalledWith('date', '2025-01-01');
    expect(builder.lte).toHaveBeenCalledWith('date', '2025-01-31');
    expect(result).toEqual({ value: 1200, row_count: 2 });
  });

  it('computes an average, e.g. "average investment over 12 months"', async () => {
    const { supabase } = makeMockSupabase([
      { user_id: 'user_1', quantity: 10 },
      { user_id: 'user_1', quantity: 20 },
      { user_id: 'user_1', quantity: 30 },
    ]);

    const result = await executeTool(
      'query_financial_data',
      { table: 'investment_log', aggregation: 'avg', target_column: 'quantity' },
      supabase,
      'user_1'
    );

    expect(result).toEqual({ value: 20, row_count: 3 });
  });

  it('breaks an aggregate down per group_by value', async () => {
    const { supabase } = makeMockSupabase([
      { user_id: 'user_1', type: 'Expense', amount: 100 },
      { user_id: 'user_1', type: 'Expense', amount: 50 },
      { user_id: 'user_1', type: 'Income', amount: 1000 },
    ]);

    const result = await executeTool(
      'query_financial_data',
      { table: 'transactions', aggregation: 'sum', target_column: 'amount', group_by: 'type' },
      supabase,
      'user_1'
    );

    expect(result).toEqual(
      expect.arrayContaining([
        { group: 'Expense', value: 150, row_count: 2 },
        { group: 'Income', value: 1000, row_count: 1 },
      ])
    );
  });

  it('returns raw rows, newest first and without user_id, for aggregation "none"', async () => {
    const { supabase } = makeMockSupabase([
      { user_id: 'user_1', date: '2025-01-01', counterparty: 'Alice', amount: 500 },
      { user_id: 'user_1', date: '2025-02-01', counterparty: 'Bob', amount: 700 },
    ]);

    const result = await executeTool(
      'query_financial_data',
      { table: 'cashbook', aggregation: 'none', limit: 5 },
      supabase,
      'user_1'
    );

    expect(result).toEqual([
      { date: '2025-02-01', counterparty: 'Bob', amount: 700 },
      { date: '2025-01-01', counterparty: 'Alice', amount: 500 },
    ]);
  });

  it('counts rows without requiring a target_column', async () => {
    const { supabase } = makeMockSupabase([{ user_id: 'user_1' }, { user_id: 'user_1' }]);
    const result = await executeTool('query_financial_data', { table: 'assets_fixed_deposits', aggregation: 'count' }, supabase, 'user_1');
    expect(result).toEqual({ value: 2, row_count: 2 });
  });

  it('rejects a table outside the allowlist', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool('query_financial_data', { table: 'payment_events', aggregation: 'sum', target_column: 'amount_paise' }, supabase, 'user_1')
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('rejects a target_column not in that table\'s numeric column allowlist', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool('query_financial_data', { table: 'transactions', aggregation: 'sum', target_column: 'notes' }, supabase, 'user_1')
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('rejects filtering on a column not in that table\'s filterable allowlist', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool(
        'query_financial_data',
        { table: 'transactions', aggregation: 'count', filters: { id: 'tx_1' } },
        supabase,
        'user_1'
      )
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('rejects a date range against a table with no date column', async () => {
    const { supabase, fromSpy } = makeMockSupabase();
    await expect(
      executeTool(
        'query_financial_data',
        { table: 'assets_gold', aggregation: 'sum', target_column: 'grams', start_date: '2025-01-01', end_date: '2025-01-31' },
        supabase,
        'user_1'
      )
    ).rejects.toThrow();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('discards rows and returns a zero sum if a returned row user_id does not match auth.uid()', async () => {
    const { supabase } = makeMockSupabase([{ user_id: 'user_b', amount: 999 }]);
    const result = await executeTool(
      'query_financial_data',
      { table: 'transactions', aggregation: 'sum', target_column: 'amount' },
      supabase,
      'user_a'
    );
    expect(result).toEqual({ value: 0, row_count: 0 });
  });

  it('lists every table in the schema prompt injected into the system prompt', () => {
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('query_financial_data');
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('transactions:');
    expect(AI_CHAT_SYSTEM_PROMPT).toContain('assets_crypto:');
  });
});

describe('POST /api/ai-chat rate-limit headers (Feature 3)', () => {
  beforeEach(() => {
    getUserMock.mockReset().mockResolvedValue({ data: { user: { id: 'user_1' } } });
    enforceRateLimitMock.mockClear().mockResolvedValue(null);
    getGroqClientMock.mockReset().mockReturnValue({
      chat: { completions: { create: createCompletionMock } },
    });
    createCompletionMock.mockReset();
    getUserProfileMock.mockReset().mockResolvedValue(null);
    resolveEffectiveTierMock.mockClear().mockReturnValue('free');
    isUnlimitedTierMock.mockClear().mockReturnValue(false);
  });

  it('parses Groq x-ratelimit-* headers from withResponse() into the done event usage object', async () => {
    createCompletionMock.mockReturnValue({
      withResponse: async () => ({
        data: fakeStream([{ content: 'Done.' }]),
        response: new Response(null, {
          headers: {
            'x-ratelimit-limit-requests': '14400',
            'x-ratelimit-remaining-requests': '14399',
            'x-ratelimit-reset-requests': '1m',
            'x-ratelimit-limit-tokens': '6000',
            'x-ratelimit-remaining-tokens': '5400',
            'x-ratelimit-reset-tokens': '8s',
          },
        }),
      }),
    });

    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    const events = await readEvents(res);
    expect(events.at(-1)).toEqual({
      type: 'done',
      usage: {
        requests_limit: 14400,
        requests_remaining: 14399,
        requests_reset_seconds: 60,
        tokens_limit: 6000,
        tokens_remaining: 5400,
        tokens_reset_seconds: 8,
      },
    });
  });

  it('returns HTTP 429 with rate_limited, retry_after_seconds, and usage on Groq 429', async () => {
    const err429 = Object.assign(new Error('Too Many Requests'), {
      status: 429,
      headers: new Headers({
        'retry-after': '22',
        'x-ratelimit-limit-requests': '14400',
        'x-ratelimit-remaining-requests': '0',
        'x-ratelimit-reset-requests': '22s',
      }),
    });
    createCompletionMock.mockRejectedValue(err429);

    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body).toEqual({
      error: 'rate_limited',
      retry_after_seconds: 22,
      usage: {
        requests_limit: 14400,
        requests_remaining: 0,
        requests_reset_seconds: 22,
        tokens_limit: null,
        tokens_remaining: null,
        tokens_reset_seconds: null,
      },
    });
  });

  it('returns null usage fields when headers are missing without crashing', async () => {
    createCompletionMock.mockResolvedValue(fakeStream([{ content: 'Hi' }]));
    const res = await POST(makeRequest(validBody));
    const events = await readEvents(res);
    expect(events.at(-1)).toEqual({
      type: 'done',
      usage: {
        requests_limit: null,
        requests_remaining: null,
        requests_reset_seconds: null,
        tokens_limit: null,
        tokens_remaining: null,
        tokens_reset_seconds: null,
      },
    });
  });
});
