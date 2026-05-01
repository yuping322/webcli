import { describe, it, expect, vi, beforeEach } from 'vitest';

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
    cookies: [{ name: 'test', value: 'test' }],
    cookieHeader: 'test=value',
    token: null,
    user: 'test_user'
  })
}));

const { ZhipuApiClient, createClient, sendMessage, sendBatchMessages } = await import('../request/client.js');

describe('ZhipuApiClient', () => {
  let client;

  beforeEach(() => {
    client = new ZhipuApiClient({ useMultiAccount: false });
  });

  it('should instantiate without error', () => {
    expect(client).toBeInstanceOf(ZhipuApiClient);
  });

  it('should have default options', () => {
    expect(client.options.model).toBe('glm-5.1');
    expect(client.options.temperature).toBe(1.0);
    expect(client.options.max_tokens).toBe(1024);
    expect(client.options.useMultiAccount).toBe(false);
  });

  it('should accept custom options', () => {
    const customClient = new ZhipuApiClient({
      model: 'glm-4',
      temperature: 0.5,
      max_tokens: 2048
    });
    expect(customClient.options.model).toBe('glm-4');
    expect(customClient.options.temperature).toBe(0.5);
    expect(customClient.options.max_tokens).toBe(2048);
  });

  it('should have init method', () => {
    expect(typeof client.init).toBe('function');
  });

  it('should have sendMessage method', () => {
    expect(typeof client.sendMessage).toBe('function');
  });

  it('should have sendBatch method', () => {
    expect(typeof client.sendBatch).toBe('function');
  });

  it('should have getModels method', () => {
    expect(typeof client.getModels).toBe('function');
  });

  it('should have getAccountInfo method', () => {
    expect(typeof client.getAccountInfo).toBe('function');
  });

  it('should have getHistory method', () => {
    expect(typeof client.getHistory).toBe('function');
  });

  it('should have getConversation method', () => {
    expect(typeof client.getConversation).toBe('function');
  });

  it('should have deleteConversation method', () => {
    expect(typeof client.deleteConversation).toBe('function');
  });

  it('should have renameConversation method', () => {
    expect(typeof client.renameConversation).toBe('function');
  });

  it('should have continueConversation method', () => {
    expect(typeof client.continueConversation).toBe('function');
  });

  it('should have close method', () => {
    expect(typeof client.close).toBe('function');
  });
});

describe('createClient factory', () => {
  it('should be a function', () => {
    expect(typeof createClient).toBe('function');
  });
});

describe('sendMessage helper', () => {
  it('should be a function', () => {
    expect(typeof sendMessage).toBe('function');
  });
});

describe('sendBatchMessages helper', () => {
  it('should be a function', () => {
    expect(typeof sendBatchMessages).toBe('function');
  });
});
