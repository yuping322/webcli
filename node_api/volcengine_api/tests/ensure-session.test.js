import { describe, it, expect, vi } from 'vitest';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user',
    sessionFile: '/tmp/session.json'
  }),
  loadAuth: vi.fn().mockReturnValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user',
    sessionFile: '/tmp/session.json'
  })
}));

describe('ensure-session', () => {
  it('should export ensureVolcengineSession function', async () => {
    const mod = await import('../request/ensure-session.js');
    expect(mod.ensureVolcengineSession).toBeDefined();
    expect(typeof mod.ensureVolcengineSession).toBe('function');
  });

  it('should export loadVolcengineSession function', async () => {
    const mod = await import('../request/ensure-session.js');
    expect(mod.loadVolcengineSession).toBeDefined();
    expect(typeof mod.loadVolcengineSession).toBe('function');
  });

  it('ensureVolcengineSession should return auth with refreshed flag', async () => {
    const mod = await import('../request/ensure-session.js');
    const result = await mod.ensureVolcengineSession();
    expect(result).toHaveProperty('refreshed', true);
    expect(result).toHaveProperty('cookies');
    expect(result.cookies[0].name).toBe('session');
  });

  it('loadVolcengineSession should return cached auth', async () => {
    const mod = await import('../request/ensure-session.js');
    const result = mod.loadVolcengineSession();
    expect(result).toHaveProperty('user', 'test-user');
  });
});
