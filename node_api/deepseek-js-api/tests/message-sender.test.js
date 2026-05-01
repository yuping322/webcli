import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/deepseek-client.js', () => ({
  DeepSeekClient: vi.fn().mockImplementation(() => ({
    sendMessage: vi.fn().mockResolvedValue({
      content: 'Mock response',
      thinkingContent: 'Mock thinking',
      messageId: 'msg-123'
    })
  }))
}));

describe('MessageSender', () => {
  it('should export MessageSender class', async () => {
    const { MessageSender } = await import('../request/message-sender.js');
    expect(MessageSender).toBeDefined();
    expect(typeof MessageSender).toBe('function');
  });

  it('should construct with default saveHistory', async () => {
    const { MessageSender } = await import('../request/message-sender.js');
    const sender = new MessageSender();
    expect(sender.saveHistory).toBe(true);
  });

  it('should construct with saveHistory disabled', async () => {
    const { MessageSender } = await import('../request/message-sender.js');
    const sender = new MessageSender({ saveHistory: false });
    expect(sender.saveHistory).toBe(false);
  });

  it('should send a message', async () => {
    const { MessageSender } = await import('../request/message-sender.js');
    const sender = new MessageSender({ saveHistory: false });
    const result = await sender.send('Hello');
    expect(result).toHaveProperty('content', 'Mock response');
    expect(result).toHaveProperty('messageId', 'msg-123');
  });

  it('should export sendMessage shortcut', async () => {
    const mod = await import('../request/message-sender.js');
    expect(typeof mod.sendMessage).toBe('function');
  });

  it('should export sendBatchMessages shortcut', async () => {
    const mod = await import('../request/message-sender.js');
    expect(typeof mod.sendBatchMessages).toBe('function');
  });

  it('should handle send error gracefully', async () => {
    const mockError = new Error('Network error');
    const { DeepSeekClient } = await import('../src/deepseek-client.js');
    DeepSeekClient.mockImplementation(() => ({
      sendMessage: vi.fn().mockRejectedValue(mockError)
    }));

    const { MessageSender } = await import('../request/message-sender.js');
    const sender = new MessageSender({ client: new DeepSeekClient(), saveHistory: false });

    await expect(sender.send('Hello')).rejects.toThrow('Network error');
  });
});
