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
          keyboard: { type: vi.fn().mockResolvedValue(undefined), press: vi.fn().mockResolvedValue(undefined) },
          locator: vi.fn().mockReturnValue({
            first: vi.fn().mockReturnValue({
              isVisible: vi.fn().mockResolvedValue(true),
              innerText: vi.fn().mockResolvedValue('Test response')
            }),
            all: vi.fn().mockResolvedValue([])
          }),
          evaluate: vi.fn().mockResolvedValue('Test response'),
          waitForFunction: vi.fn().mockResolvedValue(undefined),
          waitForSelector: vi.fn().mockResolvedValue({
            focus: vi.fn().mockResolvedValue(undefined),
            fill: vi.fn().mockResolvedValue(undefined),
            getAttribute: vi.fn().mockResolvedValue(null)
          })
        })
      }),
      close: vi.fn().mockResolvedValue(undefined)
    })
  }
}));

const { ChatGLMBrowserClient } = await import('../browser/chatglm-browser-client.js');

describe('ChatGLMBrowserClient', () => {
  it('should instantiate with default options', () => {
    const client = new ChatGLMBrowserClient();
    expect(client).toBeDefined();
    expect(client.headless).toBe(false);
    expect(client.model).toBe('glm-5.1');
  });

  it('should accept custom options', () => {
    const client = new ChatGLMBrowserClient({ headless: true, model: 'glm-4' });
    expect(client.headless).toBe(true);
    expect(client.model).toBe('glm-4');
  });

  it('should have required methods', () => {
    const client = new ChatGLMBrowserClient();
    expect(typeof client.launch).toBe('function');
    expect(typeof client.sendMessage).toBe('function');
    expect(typeof client.close).toBe('function');
    expect(typeof client.checkLogin).toBe('function');
  });
});
