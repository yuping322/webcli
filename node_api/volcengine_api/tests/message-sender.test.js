import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MessageSender, sendMessage, sendBatchMessages } from '../request/message-sender.js';

vi.mock('../request/volcengine-client.js', () => ({
  VolcengineClient: vi.fn().mockImplementation(() => ({
    sendMessage: vi.fn().mockResolvedValue({
      content: 'test response',
      messageId: 'msg-123',
      model: 'doubao-seed-2-0-pro-260215'
    }),
    ensureAuthenticated: vi.fn().mockResolvedValue()
  }))
}));

describe('MessageSender', () => {
  it('should send a message and return response', async () => {
    const sender = new MessageSender({ saveHistory: false });
    const result = await sender.send('hello');
    expect(result).toHaveProperty('content');
    expect(result.content).toBe('test response');
  });

  it('should handle batch sending', async () => {
    const sender = new MessageSender({ saveHistory: false });
    const results = await sender.sendBatch(['q1', 'q2'], { delay: 0 });
    expect(results).toHaveLength(2);
    expect(results[0].success).toBe(true);
    expect(results[1].success).toBe(true);
  });

  it('should handle empty batch', async () => {
    const sender = new MessageSender({ saveHistory: false });
    const results = await sender.sendBatch([], { delay: 0 });
    expect(results).toHaveLength(0);
  });

  it('should send message via shortcut function', async () => {
    const result = await sendMessage('hello', { saveHistory: false });
    expect(result).toHaveProperty('content');
  });
});
