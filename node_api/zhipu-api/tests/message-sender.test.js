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
  })
}));

const { MessageSender } = await import('../request/message-sender.js');

describe('MessageSender', () => {
  it('should instantiate without error', () => {
    const sender = new MessageSender({ saveHistory: false });
    expect(sender).toBeInstanceOf(MessageSender);
    expect(sender.saveHistory).toBe(false);
  });

  it('should default saveHistory to true', () => {
    const sender = new MessageSender();
    expect(sender.saveHistory).toBe(true);
  });

  it('should have client instance', () => {
    const sender = new MessageSender({ saveHistory: false });
    expect(sender.client).toBeDefined();
    expect(sender.client.constructor.name).toBe('ZhipuClient');
  });
});
