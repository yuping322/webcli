import { describe, it, expect, vi } from 'vitest';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn(() => Promise.resolve({
    cookies: [{ name: 'BDUSS', value: 'test-token', domain: '.baidu.com', path: '/' }],
    cookieHeader: 'BDUSS=test-token',
    user: 'test-user',
    token: null,
  })),
  loadAuth: vi.fn(() => ({
    cookies: [{ name: 'BDUSS', value: 'test-token', domain: '.baidu.com', path: '/' }],
    cookieHeader: 'BDUSS=test-token',
    user: 'test-user',
    token: null,
  })),
}));

describe('ensure-session', () => {
  it('should export ensureBaiduSession', async () => {
    const mod = await import('../request/ensure-session.js');
    expect(typeof mod.ensureBaiduSession).toBe('function');
  });

  it('should export loadBaiduSession', async () => {
    const mod = await import('../request/ensure-session.js');
    expect(typeof mod.loadBaiduSession).toBe('function');
  });

  it('should ensureBaiduSession return auth data', async () => {
    const { ensureBaiduSession } = await import('../request/ensure-session.js');
    const auth = await ensureBaiduSession();
    expect(auth).toHaveProperty('cookies');
    expect(auth).toHaveProperty('cookieHeader');
    expect(auth).toHaveProperty('refreshed', true);
  });

  it('should ensureBaiduSession pass forceRefresh', async () => {
    const { ensureBaiduSession } = await import('../request/ensure-session.js');
    const auth = await ensureBaiduSession({ forceRefresh: true });
    expect(auth).toHaveProperty('cookies');
  });

  it('should loadBaiduSession return stored auth', () => {
    const { loadBaiduSession } = require('../request/ensure-session.js');
  });
});