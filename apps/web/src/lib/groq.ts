import Groq from 'groq-sdk';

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

/** Context window for the default Groq model (`openai/gpt-oss-120b` = 128K tokens). */
export const AI_CHAT_CONTEXT_WINDOW_TOKENS = 131_072;

/** ~60% of the model's context window reserved for retrieved tool data before truncation. */
export const AI_CHAT_TOKEN_BUDGET = Math.floor(AI_CHAT_CONTEXT_WINDOW_TOKENS * 0.6);

/** Hard per-call ceiling so a slow/hung upstream request fails fast with a clear error instead
 * of leaving the chat widget spinning indefinitely. */
export const AI_CHAT_TIMEOUT_MS = 25_000;
