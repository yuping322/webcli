import { describe, it, expect, vi } from 'vitest';

const mockAuth = {
  cookies: [{ name: 'userToken', value: 'test-token' }],
  cookieHeader: 'userToken=test-token',
  token: 'test-token',
  user: 'test-user'
};

vi.mock('../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn(() => Promise.resolve(mockAuth)),
  loadAuth: vi.fn(() => mockAuth)
}));

describe('DeepSeekClient', () => {
  it('should export DeepSeekClient class', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    expect(DeepSeekClient).toBeDefined();
    expect(typeof DeepSeekClient).toBe('function');
  });

  it('should construct with default options', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient();
    expect(client.token).toBeUndefined();
    expect(client.sessionId).toBeUndefined();
  });

  it('should construct with token from env', async () => {
    process.env.DEEPSEEK_TOKEN = 'env-token';
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient();
    expect(client.token).toBe('env-token');
    delete process.env.DEEPSEEK_TOKEN;
  });

  it('should construct with provided options', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient({ token: 'my-token', sessionId: 'my-session' });
    expect(client.token).toBe('my-token');
    expect(client.sessionId).toBe('my-session');
  });

  it('should getModels return model list', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient();
    const models = await client.getModels();
    expect(Array.isArray(models)).toBe(true);
    expect(models.length).toBeGreaterThan(0);
    expect(models[0]).toHaveProperty('slug');
    expect(models[0]).toHaveProperty('title');
  });

  it('should have getHeaders method', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient();
    expect(typeof client.getHeaders).toBe('function');
  });

  it('should getHeaders include default headers', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient();
    const headers = client.getHeaders();
    expect(headers['content-type']).toBe('application/json');
    expect(headers['origin']).toBe('https://chat.deepseek.com');
    expect(headers['referer']).toBe('https://chat.deepseek.com/');
  });

  it('should getHeaders include extra headers', async () => {
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    const client = new DeepSeekClient();
    const headers = client.getHeaders({ 'x-custom': 'test' });
    expect(headers['x-custom']).toBe('test');
  });
});
