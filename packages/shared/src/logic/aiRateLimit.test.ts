import { describe, expect, it } from 'vitest';
import {
  parseGroqResetDurationSeconds,
  parseGroqRateLimitHeaders,
  parseRetryAfterSeconds,
  estimatePromptTokens,
  shouldWarnTokenLimit,
} from './aiRateLimit';

describe('aiRateLimit', () => {
  it('parses Groq rate-limit headers cleanly', () => {
    const headers = new Headers({
      'x-ratelimit-limit-requests': '14400',
      'x-ratelimit-remaining-requests': '14398',
      'x-ratelimit-reset-requests': '1m30s',
      'x-ratelimit-limit-tokens': '6000',
      'x-ratelimit-remaining-tokens': '4200',
      'x-ratelimit-reset-tokens': '12.4s',
    });

    expect(parseGroqRateLimitHeaders(headers)).toEqual({
      requests_limit: 14400,
      requests_remaining: 14398,
      requests_reset_seconds: 90,
      tokens_limit: 6000,
      tokens_remaining: 4200,
      tokens_reset_seconds: 13,
    });
  });

  it('returns null fields when headers are missing without crashing', () => {
    expect(parseGroqRateLimitHeaders(new Headers())).toEqual({
      requests_limit: null,
      requests_remaining: null,
      requests_reset_seconds: null,
      tokens_limit: null,
      tokens_remaining: null,
      tokens_reset_seconds: null,
    });
    expect(parseGroqRateLimitHeaders(null)).toEqual({
      requests_limit: null,
      requests_remaining: null,
      requests_reset_seconds: null,
      tokens_limit: null,
      tokens_remaining: null,
      tokens_reset_seconds: null,
    });
  });

  it('parses retry-after and reset durations', () => {
    expect(parseGroqResetDurationSeconds('500ms')).toBe(1);
    expect(parseGroqResetDurationSeconds('1h2m3s')).toBe(3723);
    expect(parseRetryAfterSeconds(new Headers({ 'retry-after': '17' }))).toBe(17);
  });

  it('warns when tokens_remaining is below prompt estimate', () => {
    const estimate = estimatePromptTokens([{ content: 'a'.repeat(400) }], 800);
    expect(estimate).toBe(300);
    expect(shouldWarnTokenLimit(250, estimate)).toBe(true);
    expect(shouldWarnTokenLimit(500, estimate)).toBe(false);
    expect(shouldWarnTokenLimit(null, estimate)).toBe(false);
  });
});
