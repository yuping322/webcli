import { describe, it, expect, vi } from 'vitest';

vi.mock('playwright', () => ({
  chromium: {
    launch: vi.fn(() => ({
      newContext: vi.fn(() => ({
        newPage: vi.fn(),
        addCookies: vi.fn(),
        cookies: vi.fn(() => []),
      })),
      close: vi.fn(),
    })),
  },
}));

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

describe('BaiduClient', () => {
  let BaiduClient;

  beforeAll(async () => {
    const mod = await import('../request/baidu-client.js');
    BaiduClient = mod.BaiduClient;
  });

  it('should initialize with default model', () => {
    const client = new BaiduClient();
    expect(client.model).toBe('EB45T');
  });

  it('should accept custom model option', () => {
    const client = new BaiduClient({ model: 'ERNIE-X1' });
    expect(client.model).toBe('ERNIE-X1');
  });

  it('should initialize headless by default', () => {
    const client = new BaiduClient();
    expect(client.headless).toBe(true);
  });

  it('should set headless to false when option passed', () => {
    const client = new BaiduClient({ headless: false });
    expect(client.headless).toBe(false);
  });

  it('should return model list from getModels', async () => {
    const client = new BaiduClient();
    const models = await client.getModels();
    expect(Array.isArray(models)).toBe(true);
    expect(models.length).toBeGreaterThan(0);
    expect(models[0]).toHaveProperty('slug');
    expect(models[0]).toHaveProperty('title');
    expect(models[0]).toHaveProperty('description');
    expect(models[0].slug).toBe('EB45T');
  });

  it('should return conversations with default pagination', async () => {
    const client = new BaiduClient();
    const result = await client.getConversations();
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('total');
    expect(result).toHaveProperty('limit', 20);
    expect(result).toHaveProperty('offset', 0);
  });

  it('should return conversations with custom pagination', async () => {
    const client = new BaiduClient();
    const result = await client.getConversations({ limit: 5, offset: 10 });
    expect(result.limit).toBe(5);
    expect(result.offset).toBe(10);
  });

  it('should return success from deleteConversation', async () => {
    const client = new BaiduClient();
    const result = await client.deleteConversation('conv-123');
    expect(result.success).toBe(true);
    expect(result.conversationId).toBe('conv-123');
  });

  it('should return account info from getAccountInfo', async () => {
    const client = new BaiduClient();
    const info = await client.getAccountInfo();
    expect(info).toHaveProperty('user');
    expect(info).toHaveProperty('cookies');
    expect(typeof info.cookies).toBe('number');
  });

  it('should throw error when message is missing', async () => {
    const client = new BaiduClient();
    await expect(client.sendMessage({})).rejects.toThrow('Message is required');
  });

  it('should close browser gracefully', async () => {
    const client = new BaiduClient();
    client.browser = null;
    client.page = null;
    await client.close();
    expect(client.browser).toBeNull();
    expect(client.page).toBeNull();
  });
});