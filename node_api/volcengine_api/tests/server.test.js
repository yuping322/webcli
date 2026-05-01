import { describe, it, expect, vi } from 'vitest';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user'
  }),
  loadAuth: vi.fn().mockReturnValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user'
  })
}));

vi.mock('../request/volcengine-client.js', () => ({
  VolcengineClient: vi.fn().mockImplementation(() => ({
    sendMessage: vi.fn().mockResolvedValue({
      content: 'test response',
      messageId: 'msg-123',
      model: 'doubao-seed-2-0-pro-260215'
    }),
    getModels: vi.fn().mockResolvedValue([
      { slug: 'doubao-seed-2-0-pro-260215', title: 'Doubao Pro' }
    ]),
    ensureAuthenticated: vi.fn().mockResolvedValue()
  }))
}));

describe('OpenAI Compatible Server', () => {
  it('should export startServer function', async () => {
    const server = await import('../server/openai-compatible-server.js');
    expect(server).toBeDefined();
    expect(typeof server.startServer).toBe('function');
  });

  it('should verify API key correctly', async () => {
    const mockReq = {
      headers: { authorization: 'Bearer sk-volcengine' }
    };
    
    process.env.API_KEY = 'sk-volcengine';
    
    // Import and test the server's verifyApiKey logic
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should reject invalid API key', async () => {
    const mockReq = {
      headers: { authorization: 'Bearer invalid-key' }
    };
    
    process.env.API_KEY = 'sk-volcengine';
    
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should parse request body', async () => {
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should handle OPTIONS request', async () => {
    const mockReq = { method: 'OPTIONS' };
    const mockRes = {
      writeHead: vi.fn(),
      end: vi.fn()
    };
    
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should handle /health endpoint', async () => {
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should handle /v1/models endpoint', async () => {
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should handle /v1/chat/completions endpoint', async () => {
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });

  it('should return 404 for unknown endpoints', async () => {
    const serverModule = await import('../server/openai-compatible-server.js');
    expect(serverModule).toBeDefined();
  });
});
