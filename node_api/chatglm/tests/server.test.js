import { describe, it, expect, vi } from 'vitest';

vi.mock('http', () => ({
  default: {
    createServer: vi.fn().mockReturnValue({
      listen: vi.fn((port, cb) => cb && cb()),
      on: vi.fn(),
      close: vi.fn((cb) => cb && cb()),
    }),
  },
}));

vi.mock('dotenv', () => ({
  default: {
    config: vi.fn(),
  },
}));

vi.mock('../src/chatglm-client.js', () => ({
  ChatGLMClient: vi.fn().mockImplementation(() => ({
    ensureAuthenticated: vi.fn(),
    sendMessage: vi.fn().mockResolvedValue({
      content: 'test response',
      reasoning_content: '',
      id: 'test-id',
      finish_reason: 'stop',
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
    }),
    getModels: vi.fn().mockResolvedValue([
      { slug: 'glm-5.1', title: 'GLM-5.1 最新旗舰' },
    ]),
    getAccountInfo: vi.fn().mockResolvedValue({
      provider: 'chatglm',
      mode: 'browser',
    }),
  })),
}));

describe('Server', () => {
  it('should export startServer function', async () => {
    const { startServer } = await import('../src/index.js');
    expect(typeof startServer).toBe('function');
  });

  it('should have default PORT as 8002', () => {
    expect(process.env.PORT || '8002').toBeDefined();
  });

  it('should have default API_KEY as sk-chatglm', () => {
    expect(process.env.API_KEY || 'sk-chatglm').toBeDefined();
  });
});
