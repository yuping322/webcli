import { describe, it, expect, vi } from 'vitest';

vi.mock('playwright', () => ({
  chromium: {
    launch: vi.fn().mockResolvedValue({
      newContext: vi.fn().mockResolvedValue({
        cookies: vi.fn().mockResolvedValue([]),
        newPage: vi.fn().mockResolvedValue({
          goto: vi.fn().mockResolvedValue(undefined),
          url: vi.fn().mockReturnValue('https://chatglm.cn/chat'),
          waitForTimeout: vi.fn().mockResolvedValue(undefined),
          locator: vi.fn().mockReturnValue({
            first: vi.fn().mockReturnValue({
              isVisible: vi.fn().mockResolvedValue(true),
              innerText: vi.fn().mockResolvedValue('Test response'),
              click: vi.fn().mockResolvedValue(undefined)
            }),
            all: vi.fn().mockResolvedValue([])
          }),
          evaluate: vi.fn().mockResolvedValue('Test response'),
          keyboard: {
            type: vi.fn().mockResolvedValue(undefined),
            press: vi.fn().mockResolvedValue(undefined)
          },
          waitForFunction: vi.fn().mockResolvedValue(undefined),
          waitForSelector: vi.fn().mockResolvedValue({
            focus: vi.fn().mockResolvedValue(undefined),
            fill: vi.fn().mockResolvedValue(undefined),
            getAttribute: vi.fn().mockResolvedValue(null)
          }),
          reload: vi.fn().mockResolvedValue(undefined)
        })
      }),
      close: vi.fn().mockResolvedValue(undefined)
    })
  }
}));

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [{ name: 'test', value: 'value' }],
    cookieHeader: 'test=value',
    token: null,
    sessionFile: '/tmp/session.json'
  })
}));

describe('Integration Tests', () => {
  it('should have all required exports', async () => {
    const { ChatGLMClient } = await import('../src/chatglm-client.js');
    const { ChatGLMBrowserClient } = await import('../browser/chatglm-browser-client.js');
    const { MessageSender } = await import('../request/message-sender.js');
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const { ensureZhipuSession } = await import('../request/ensure-session.js');
    const { startServer } = await import('../src/index.js');

    expect(ChatGLMClient).toBeDefined();
    expect(ChatGLMBrowserClient).toBeDefined();
    expect(MessageSender).toBeDefined();
    expect(MultiAccountManager).toBeDefined();
    expect(ensureChatGLMSession).toBeDefined();
    expect(startServer).toBeDefined();
  });

  it('should support all supported models', async () => {
    const { ChatGLMClient } = await import('../src/chatglm-client.js');
    const client = new ChatGLMClient();
    const models = await client.getModels();

    expect(models.length).toBeGreaterThanOrEqual(5);
    expect(models.some(m => m.slug === 'glm-5.1')).toBe(true);
    expect(models.some(m => m.slug === 'glm-5')).toBe(true);
  });
});
