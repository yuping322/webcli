import { describe, it, expect, vi } from 'vitest';

vi.mock('playwright', () => ({
  chromium: {
    launch: vi.fn().mockResolvedValue({
      newContext: vi.fn().mockResolvedValue({
        newPage: vi.fn().mockResolvedValue({})
      }),
      close: vi.fn().mockResolvedValue(undefined)
    })
  }
}));

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [],
    cookieHeader: '',
    token: null
  }),
  loadAuth: vi.fn().mockReturnValue({
    cookies: [],
    cookieHeader: '',
    token: null
  })
}));

const { ensureZhipuSession, loadZhipuSession } = await import('../request/ensure-session.js');

describe('ensure-session', () => {
  it('should export ensureZhipuSession function', () => {
    expect(ensureZhipuSession).toBeDefined();
    expect(typeof ensureZhipuSession).toBe('function');
  });

  it('should export loadZhipuSession function', () => {
    expect(loadZhipuSession).toBeDefined();
    expect(typeof loadZhipuSession).toBe('function');
  });
});
