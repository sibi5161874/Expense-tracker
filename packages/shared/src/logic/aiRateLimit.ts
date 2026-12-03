export interface GroqRateLimitUsage {
  requests_limit: number | null;
  requests_remaining: number | null;
  requests_reset_seconds: number | null;
  tokens_limit: number | null;
  tokens_remaining: number | null;
  tokens_reset_seconds: number | null;
}

type HeaderSource =
  | { get(name: string): string | null | undefined }
  | Record<string, string | undefined>
  | null
  | undefined;

function readHeader(source: HeaderSource, name: string): string | null {
  if (!source) return null;
  if (typeof (source as { get?: unknown }).get === 'function') {
    return (source as { get(n: string): string | null | undefined }).get(name) ?? null;
  }
  const record = source as Record<string, string | undefined>;
  return record[name] ?? record[name.toLowerCase()] ?? null;
}

function parseIntOrNull(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw.trim());
  return Number.isFinite(n) ? Math.floor(n) : null;
}

/**
 * Parses Groq's `x-ratelimit-reset-*` header values (e.g. `"1s"`, `"2m30s"`, `"1h5m"`, `"500ms"`, `"42"`)
 * into whole seconds, or returns `null` when missing/unparseable.
 */
export function parseGroqResetDurationSeconds(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.ceil(Number(trimmed));
  }

  let totalSeconds = 0;
  let matched = false;
  const partRegex = /(\d+(?:\.\d+)?)(ms|h|m|s)/g;
  let match: RegExpExecArray | null;
  while ((match = partRegex.exec(trimmed)) !== null) {
    matched = true;
    const val = Number(match[1]);
    const unit = match[2];
    if (unit === 'h') totalSeconds += val * 3600;
    else if (unit === 'm') totalSeconds += val * 60;
    else if (unit === 's') totalSeconds += val;
    else if (unit === 'ms') totalSeconds += val / 1000;
  }

  if (!matched) return null;
  return Math.ceil(totalSeconds);
}

/**
 * Extracts Groq's two-dimension rate-limit headers (`requests` and `tokens`).
 * Never fabricates missing values — returns `null` for any absent header.
 */
export function parseGroqRateLimitHeaders(headers: HeaderSource): GroqRateLimitUsage {
  return {
    requests_limit: parseIntOrNull(readHeader(headers, 'x-ratelimit-limit-requests')),
    requests_remaining: parseIntOrNull(readHeader(headers, 'x-ratelimit-remaining-requests')),
    requests_reset_seconds: parseGroqResetDurationSeconds(readHeader(headers, 'x-ratelimit-reset-requests')),
    tokens_limit: parseIntOrNull(readHeader(headers, 'x-ratelimit-limit-tokens')),
    tokens_remaining: parseIntOrNull(readHeader(headers, 'x-ratelimit-remaining-tokens')),
    tokens_reset_seconds: parseGroqResetDurationSeconds(readHeader(headers, 'x-ratelimit-reset-tokens')),
  };
}

export function parseRetryAfterSeconds(headers: HeaderSource): number | null {
  const retryAfter = parseIntOrNull(readHeader(headers, 'retry-after'));
  if (retryAfter !== null && retryAfter >= 0) return retryAfter;
  const usage = parseGroqRateLimitHeaders(headers);
  return usage.tokens_reset_seconds ?? usage.requests_reset_seconds ?? null;
}

export function estimatePromptTokens(
  messages: Array<{ content: string }>,
  systemPromptChars = 2500
): number {
  const messageChars = messages.reduce((sum, m) => sum + (m.content?.length ?? 0), 0);
  return Math.ceil((systemPromptChars + messageChars) / 4);
}

export function shouldWarnTokenLimit(
  tokensRemaining: number | null | undefined,
  estimatedTokens: number
): boolean {
  if (tokensRemaining === null || tokensRemaining === undefined) return false;
  return tokensRemaining < estimatedTokens;
}
