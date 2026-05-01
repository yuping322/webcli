import { describe, it, expect, beforeAll, vi } from 'vitest';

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

const { ZhipuClient } = await import('../src/zhipu-client.js');

describe('ZhipuClient', () => {
  let client;

  beforeAll(() => {
    client = new ZhipuClient();
  });

  it('should instantiate without error', () => {
    expect(client).toBeInstanceOf(ZhipuClient);
  });

  it('should have getModels method', async () => {
    const models = await client.getModels();
    expect(Array.isArray(models)).toBe(true);
    expect(models.length).toBeGreaterThan(0);
  });

  it('should return models with slug and title', async () => {
    const models = await client.getModels();
    const model = models[0];
    expect(model).toHaveProperty('slug');
    expect(model).toHaveProperty('title');
  });

  it('should include glm-5.1 in model list', async () => {
    const models = await client.getModels();
    const slugs = models.map(m => m.slug);
    expect(slugs).toContain('glm-5.1');
  });

  it('should parse response correctly', () => {
    const mockData = {
      id: 'test-id',
      request_id: 'req-123',
      model: 'glm-5.1',
      content: 'Hello',
      reasoning_content: 'thinking...',
      finish_reason: 'stop',
      usage: {
        prompt_tokens: 10,
        completion_tokens: 20
      }
    };

    const result = client.parseResponse(mockData);
    expect(result.content).toBe('Hello');
    expect(result.reasoning_content).toBe('thinking...');
    expect(result.request_id).toBe('req-123');
  });
});
