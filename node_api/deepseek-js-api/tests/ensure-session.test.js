import { describe, it, expect, vi } from 'vitest';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn(() => Promise.resolve({
    cookies: [{ name: 'test', value: 'value' }],
    cookieHeader: 'test=value',
    token: 'mock-token',
    user: 'test-user'
  })),
  loadAuth: vi.fn(() => ({
    cookies: [{ name: 'test', value: 'value' }],
    cookieHeader: 'test=value',
    token: 'mock-token',
    user: 'test-user'
  }))
}));

describe('ensure-session', () => {
  it('should export ensureDeepSeekSession', async () => {
    const mod = await import('../request/ensure-session.js');
    expect(mod.ensureDeepSeekSession).toBeDefined();
    expect(typeof mod.ensureDeepSeekSession).toBe('function');
  });

  it('should export loadDeepSeekSession', async () => {
    const mod = await import('../request/ensure-session.js');
    expect(mod.loadDeepSeekSession).toBeDefined();
    expect(typeof mod.loadDeepSeekSession).toBe('function');
  });

  it('should ensureDeepSeekSession return auth data', async () => {
    const { ensureDeepSeekSession } = await import('../request/ensure-session.js');
    const auth = await ensureDeepSeekSession();
    expect(auth).toHaveProperty('cookies');
    expect(auth).toHaveProperty('cookieHeader');
    expect(auth).toHaveProperty('refreshed', true);
  });

  it('should ensureDeepSeekSession pass forceRefresh', async () => {
    const { ensureDeepSeekSession } = await import('../request/ensure-session.js');
    const auth = await ensureDeepSeekSession({ forceRefresh: true });
    expect(auth).toHaveProperty('cookies');
  });

  it('should loadDeepSeekSession return stored auth', async () => {
    const { loadDeepSeekSession } = await import('../request/ensure-session.js');
    const auth = loadDeepSeekSession();
    expect(auth).toHaveProperty('user', 'test-user');
  });
});
