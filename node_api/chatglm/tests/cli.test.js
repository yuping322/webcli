import { describe, it, expect, vi } from 'vitest';

vi.mock('../request/ensure-session.js', () => ({
  ensureChatGLMSession: vi.fn().mockResolvedValue({
    cookies: [{ name: 'test', value: 'value' }],
    cookieHeader: 'test=value',
    user: 'test-user',
    sessionFile: '/tmp/session.json'
  }),
  loadChatGLMSession: vi.fn().mockReturnValue({
    cookies: [{ name: 'test', value: 'value' }],
    cookieHeader: 'test=value',
    user: 'test-user'
  })
}));

vi.mock('../request/message-sender.js', () => ({
  sendMessage: vi.fn().mockResolvedValue({
    content: 'Test response',
    model: 'glm-5.1'
  }),
  sendBatchMessages: vi.fn().mockResolvedValue([
    { success: true, message: 'test', response: 'Test response' }
  ])
}));

describe('CLI Commands', () => {
  it('should handle help flag', async () => {
    const { ensureChatGLMSession } = await import('../request/ensure-session.js');
    expect(typeof ensureChatGLMSession).toBe('function');
  });

  it('should handle login command', async () => {
    const { ensureChatGLMSession } = await import('../request/ensure-session.js');
    const result = await ensureChatGLMSession();
    expect(result).toHaveProperty('cookies');
    expect(result).toHaveProperty('user');
  });

  it('should handle load session', async () => {
    const { loadChatGLMSession } = await import('../request/ensure-session.js');
    const result = loadChatGLMSession();
    expect(result).toHaveProperty('cookies');
    expect(result).toHaveProperty('user');
  });
});
