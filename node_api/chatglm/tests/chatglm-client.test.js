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
              isVisible: vi.fn().mockResolvedValue(true)
            })
          })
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

const { ChatGLMClient } = await import('../src/chatglm-client.js');

describe('ChatGLMClient', () => {
  it('should instantiate with default options', () => {
    const client = new ChatGLMClient();
    expect(client).toBeDefined();
    expect(client.useBrowser).toBe(true);
  });

  it('should accept custom options', () => {
    const client = new ChatGLMClient({ useBrowser: false, headless: true });
    expect(client.useBrowser).toBe(false);
    expect(client.headless).toBe(true);
  });

  it('should have getModels method', () => {
    const client = new ChatGLMClient();
    expect(typeof client.getModels).toBe('function');
  });

  it('should return supported models', async () => {
    const client = new ChatGLMClient();
    const models = await client.getModels();
    expect(Array.isArray(models)).toBe(true);
    expect(models.length).toBeGreaterThan(0);
    expect(models[0]).toHaveProperty('slug');
    expect(models[0]).toHaveProperty('title');
  });
});
