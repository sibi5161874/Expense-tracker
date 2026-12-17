import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const { resolveRequestUserMock, enforceRateLimitMock } = vi.hoisted(() => ({
  resolveRequestUserMock: vi.fn(),
  enforceRateLimitMock: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/supabase/bearer', () => ({ resolveRequestUser: resolveRequestUserMock }));
vi.mock('@/lib/rateLimit', () => ({ enforceRateLimit: enforceRateLimitMock }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/requestId', () => ({ getRequestId: () => 'req_1' }));

function makeRequest() {
  return new Request('http://localhost/api/account/seed-demo', { method: 'POST' });
}

describe('POST /api/account/seed-demo', () => {
  beforeEach(() => {
    resolveRequestUserMock.mockReset().mockResolvedValue({ supabase: {}, user: null });
    enforceRateLimitMock.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 403 in production before resolving the user or touching the database', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const res = await POST(makeRequest());
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: 'Demo data is only available in development builds.',
    });
    expect(resolveRequestUserMock).not.toHaveBeenCalled();
    expect(enforceRateLimitMock).not.toHaveBeenCalled();
  });

  it('proceeds to the auth check outside production', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const res = await POST(makeRequest());
    expect(res.status).toBe(401);
    expect(resolveRequestUserMock).toHaveBeenCalledOnce();
  });
});
