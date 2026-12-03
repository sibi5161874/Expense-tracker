import Groq from 'groq-sdk';
import type { ChatCompletionTool } from 'groq-sdk/resources/chat/completions';

/**
 * Server-only Groq client, same lazy-init/env-gated shape as getResendClient in resend.ts.
 * Groq over Claude/OpenAI/Gemini here — it provides ultra-fast inference and a genuinely free
 * tier (no credit card required to generate an API key, high rate limits), along with OpenAI-compatible
 * tool/function calling to query the user's live financial data.
 * The AI chat route returns a clear 503 when this is null rather than crashing.
 */
let client: Groq | null = null;

export function getGroqClient(apiKeyOverride?: string | null): Groq | null {
  if (apiKeyOverride?.trim()) {
    return new Groq({ apiKey: apiKeyOverride.trim() });
  }

  if (client) return client;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  client = new Groq({ apiKey });
  return client;
}

/** High-accuracy model with function calling supported on Groq. */
export const AI_CHAT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

export const AI_CHAT_MODELS = [
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Recommended)' },
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Fast)' },
] as const;

/** Context window for the default Groq model (`openai/gpt-oss-120b` = 128K tokens). */
export const AI_CHAT_CONTEXT_WINDOW_TOKENS = 131_072;

/** ~60% of the model's context window reserved for retrieved tool data before truncation. */
export const AI_CHAT_TOKEN_BUDGET = Math.floor(AI_CHAT_CONTEXT_WINDOW_TOKENS * 0.6);

/** Hard per-call ceiling so a slow/hung upstream request fails fast with a clear error instead
 * of leaving the chat widget spinning indefinitely. */
export const AI_CHAT_TIMEOUT_MS = 25_000;

/**
 * Parameterized read-only tools exposed to Groq function calling.
 * No free-form SQL and no `user_id` parameter — the user is always resolved server-side
 * from `auth.uid()` via the cookie/session-scoped Supabase client (RLS enforced).
 */
export const AI_CHAT_TOOLS: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'query_transactions',
      description:
        "Query the current user's transactions (income, expense, transfer) within an explicit YYYY-MM-DD date range, newest first.",
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          start_date: { type: 'string', description: 'Inclusive start date in YYYY-MM-DD format.' },
          end_date: { type: 'string', description: 'Inclusive end date in YYYY-MM-DD format.' },
          category: { type: 'string', description: 'Optional category name filter (case-insensitive).' },
          type: { type: 'string', enum: ['Income', 'Expense', 'Transfer'], description: 'Optional transaction type.' },
          limit: { type: 'number', description: 'Maximum rows to return (1 to 2000, default 200).' },
        },
        required: ['start_date', 'end_date'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'query_holdings',
      description:
        "Query the current user's current stock, ETF, and mutual fund holdings with units, average buy price, live price, current value, and unrealized P&L.",
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {},
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'query_budgets',
      description:
        "Query the current user's monthly budget limits alongside actual spending in each category for a given YYYY-MM month.",
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          month: { type: 'string', description: 'Target month in YYYY-MM format (e.g. 2025-01).' },
        },
        required: ['month'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'query_net_worth',
      description:
        "Query the current user's total net worth broken down by cash & bank, fixed deposits, gold, EPF, NPS, SSY, SGB, ULIP, real estate, PPF, recurring deposits, NSC, vehicles, investment portfolio, and liabilities.",
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          as_of: { type: 'string', description: 'Optional YYYY-MM-DD reference date.' },
        },
        required: [],
      },
    },
  },
];
