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

export interface FinancialTableConfig {
  /** Column to filter `start_date`/`end_date` against; omitted when the table has no date field. */
  dateColumn?: string;
  /** Numeric columns `query_financial_data` may aggregate (sum/avg/min/max). */
  numericColumns: readonly string[];
  /** Columns `query_financial_data` may exact-match filter or group by. */
  filterableColumns: readonly string[];
  description: string;
}

/**
 * Allowlist of user financial tables `query_financial_data` (the universal aggregation tool,
 * see route.ts) may read. Deliberately excludes `payment_events`, `user_profiles`,
 * `ai_rate_limit_state`, `monthly_email_logs`, and `archive_runs` (not user financial data, or
 * internal/billing state the model has no business reading), and `categories`/`contacts`/
 * `brokerage_profiles` (no aggregatable numeric columns worth exposing).
 */
export const FINANCIAL_DATA_TABLES: Record<string, FinancialTableConfig> = {
  transactions: {
    dateColumn: 'date',
    numericColumns: ['amount'],
    filterableColumns: ['type', 'category_id'],
    description: 'Income/expense/transfer ledger entries (date, type, amount, category_id, notes).',
  },
  investment_log: {
    dateColumn: 'date',
    numericColumns: ['quantity', 'price', 'fees', 'total_cashflow'],
    filterableColumns: ['symbol', 'exchange', 'action', 'asset_type'],
    description:
      'Buy/sell/SIP/dividend/bonus/split investment transactions (date, symbol, exchange, action, quantity, price, fees, total_cashflow, asset_type).',
  },
  cashbook: {
    dateColumn: 'date',
    numericColumns: ['amount'],
    filterableColumns: ['flow', 'counterparty'],
    description: 'Informal lending/borrowing ledger (date, counterparty, flow [Gave/Received], amount).',
  },
  budget_limits: {
    numericColumns: ['monthly_limit'],
    filterableColumns: ['category_id'],
    description: 'Per-category monthly budget ceilings (category_id, monthly_limit).',
  },
  goals: {
    dateColumn: 'target_date',
    numericColumns: ['target_amount', 'saved_amount'],
    filterableColumns: ['priority', 'category'],
    description: 'Savings goals (goal_name, category, target_amount, saved_amount, target_date, priority).',
  },
  accounts: {
    numericColumns: ['opening_balance'],
    filterableColumns: ['type', 'is_active'],
    description: 'Bank/cash/other accounts (name, type, opening_balance, currency, is_active).',
  },
  holdings: {
    numericColumns: ['live_price'],
    filterableColumns: ['symbol'],
    description: 'Cached live prices per holding symbol (symbol, display_name, live_price).',
  },
  net_worth_snapshots: {
    dateColumn: 'snapshot_date',
    numericColumns: [
      'cash_and_bank_total',
      'fixed_deposits_total',
      'gold_total',
      'epf_total',
      'nps_total',
      'ssy_total',
      'sgb_total',
      'ulip_total',
      'real_estate_total',
      'ppf_total',
      'recurring_deposits_total',
      'nsc_total',
      'vehicles_total',
      'portfolio_value',
      'liabilities_total',
      'net_worth',
    ],
    filterableColumns: [],
    description: 'Historical net-worth snapshots, one row per snapshot_date, with the same totals as the Net Worth report.',
  },
  insurance_policies: {
    dateColumn: 'premium_due_date',
    numericColumns: ['coverage_amount', 'premium_amount'],
    filterableColumns: ['policy_type', 'insurer'],
    description: 'Insurance policies (policy_type, insurer, coverage_amount, premium_amount, premium_due_date).',
  },
  recurring_transactions: {
    dateColumn: 'next_run_date',
    numericColumns: ['amount'],
    filterableColumns: ['type', 'frequency', 'is_active'],
    description: 'Scheduled recurring transactions (type, amount, frequency, next_run_date, is_active).',
  },
  assets_fixed_deposits: {
    dateColumn: 'maturity_date',
    numericColumns: ['principal', 'maturity_value', 'rate_pct'],
    filterableColumns: ['bank', 'withdrawn'],
    description: 'Fixed deposits (bank, principal, maturity_value, rate_pct, maturity_date, withdrawn).',
  },
  assets_gold: {
    numericColumns: ['grams', 'rate_per_gram', 'purchase_value'],
    filterableColumns: [],
    description: 'Physical gold holdings (description, grams, rate_per_gram, purchase_value).',
  },
  assets_loans_liabilities: {
    numericColumns: ['outstanding', 'emi', 'interest_rate_pct', 'months_left'],
    filterableColumns: ['lender'],
    description: 'Loans/liabilities owed by the user (lender, outstanding, emi, interest_rate_pct, months_left).',
  },
  assets_epf: {
    numericColumns: ['current_balance', 'monthly_contribution'],
    filterableColumns: ['employer_name'],
    description: 'EPF accounts (employer_name, current_balance, monthly_contribution).',
  },
  assets_nps: {
    numericColumns: ['current_value'],
    filterableColumns: ['tier'],
    description: 'NPS accounts (pran_number, current_value, tier).',
  },
  assets_ssy: {
    dateColumn: 'opening_date',
    numericColumns: ['current_balance'],
    filterableColumns: [],
    description: 'Sukanya Samriddhi Yojana accounts (account_holder_name, current_balance, opening_date).',
  },
  assets_sgb: {
    dateColumn: 'issue_date',
    numericColumns: ['units_held', 'issue_price', 'rate_per_gram'],
    filterableColumns: [],
    description: 'Sovereign Gold Bonds (units_held, issue_price, issue_date, rate_per_gram).',
  },
  assets_ulip: {
    dateColumn: 'maturity_date',
    numericColumns: ['sum_assured', 'current_fund_value', 'premium_amount'],
    filterableColumns: ['insurer', 'premium_frequency'],
    description:
      'ULIP policies (insurer, sum_assured, current_fund_value, premium_amount, premium_frequency, maturity_date).',
  },
  assets_real_estate: {
    dateColumn: 'purchase_date',
    numericColumns: ['purchase_value', 'current_value'],
    filterableColumns: ['property_type'],
    description: 'Real estate holdings (description, property_type, location, purchase_value, current_value, purchase_date).',
  },
  assets_ppf: {
    dateColumn: 'opening_date',
    numericColumns: ['current_balance', 'annual_contribution'],
    filterableColumns: [],
    description: 'PPF accounts (account_number, current_balance, annual_contribution, opening_date).',
  },
  assets_recurring_deposits: {
    dateColumn: 'start_date',
    numericColumns: ['monthly_installment', 'rate_pct', 'maturity_value'],
    filterableColumns: ['bank'],
    description: 'Recurring deposits (bank, monthly_installment, rate_pct, start_date, maturity_date, maturity_value).',
  },
  assets_nsc: {
    dateColumn: 'purchase_date',
    numericColumns: ['purchase_value', 'maturity_value', 'rate_pct'],
    filterableColumns: [],
    description: 'National Savings Certificates (certificate_number, purchase_value, maturity_value, rate_pct, purchase_date, maturity_date).',
  },
  assets_vehicles: {
    dateColumn: 'purchase_date',
    numericColumns: ['purchase_value', 'current_value'],
    filterableColumns: ['vehicle_type'],
    description: 'Vehicles (description, vehicle_type, purchase_value, current_value, purchase_date).',
  },
  assets_crypto: {
    dateColumn: 'purchase_date',
    numericColumns: ['quantity', 'buy_price', 'current_price'],
    filterableColumns: ['symbol', 'wallet_or_exchange'],
    description: 'Crypto holdings (symbol, quantity, buy_price, current_price, wallet_or_exchange, purchase_date).',
  },
};

export const FINANCIAL_DATA_TABLE_NAMES = Object.keys(FINANCIAL_DATA_TABLES) as Array<
  keyof typeof FINANCIAL_DATA_TABLES
>;

/** Renders `FINANCIAL_DATA_TABLES` into the compact per-table schema block the system prompt
 * injects, so the model sees real table/column names instead of guessing them. */
export function buildFinancialSchemaPrompt(): string {
  const lines = Object.entries(FINANCIAL_DATA_TABLES).map(([table, config]) => {
    const parts = [`- ${table}: ${config.description}`];
    parts.push(`Aggregatable columns: ${config.numericColumns.length ? config.numericColumns.join(', ') : 'none'}.`);
    parts.push(`Filter/group columns: ${config.filterableColumns.length ? config.filterableColumns.join(', ') : 'none'}.`);
    if (config.dateColumn) parts.push(`Date column: ${config.dateColumn}.`);
    return parts.join(' ');
  });
  return lines.join('\n');
}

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
  {
    type: 'function',
    function: {
      name: 'query_financial_data',
      description:
        "Universal aggregation tool for the current user's financial data — use this for ANY sum, average, count, min, max, or category/group breakdown that the other query_* tools don't directly return (e.g. 'average investment over 12 months', 'total spend by category last 3 months', 'how many fixed deposits do I have'). The backend computes the math; never compute an aggregate yourself from raw rows.",
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          table: { type: 'string', enum: FINANCIAL_DATA_TABLE_NAMES, description: 'Which table to read. See the schema list in the system prompt for columns.' },
          aggregation: {
            type: 'string',
            enum: ['sum', 'avg', 'count', 'min', 'max', 'none'],
            description: "'none' returns raw rows (e.g. 'show me my last 5 cashbook entries') instead of a computed number.",
          },
          target_column: { type: 'string', description: 'Numeric column to aggregate. Required unless aggregation is "count" or "none".' },
          relative_range: {
            type: 'string',
            enum: ['today', 'this_week', 'this_month', 'last_month', 'this_year', 'last_year', 'past_3_months', 'past_6_months', 'past_12_months', 'all_time'],
            description:
              'Preferred way to express a date range relative to today — the backend computes the exact dates against the real current date, so use this instead of calculating start_date/end_date yourself whenever the user\'s phrasing matches one of these (e.g. "last month", "past 12 months", "this year", "all time"). Takes priority over start_date/end_date if both are given.',
          },
          start_date: { type: 'string', description: 'Inclusive YYYY-MM-DD start of the date range. Only compute this yourself for a specific date/month/year the user named (e.g. "in November 2025") that relative_range does not cover — otherwise prefer relative_range.' },
          end_date: { type: 'string', description: 'Inclusive YYYY-MM-DD end of the date range. Same rule as start_date — prefer relative_range when it applies.' },
          filters: {
            type: 'object',
            description: 'Exact-match filters, e.g. { "type": "Expense" }. Keys must be one of that table\'s filter/group columns.',
            additionalProperties: { type: ['string', 'number', 'boolean'] },
          },
          group_by: { type: 'string', description: 'Column to group the aggregation by, for a category/type breakdown.' },
          limit: { type: 'number', description: 'Max rows to return when aggregation is "none" (1-500, default 50).' },
        },
        required: ['table', 'aggregation'],
      },
    },
  },
];
