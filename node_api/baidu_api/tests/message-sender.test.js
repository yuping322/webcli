import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../paths.js', () => ({
  PATHS: {
    data: '/tmp/baidu-test-data',
  },
}));

import { MessageSender, sendMessage, sendBatchMessages } from '../request/message-sender.js';

describe('MessageSender', () => {
  let sender;
  let mockSendMessage;

  beforeEach(() => {
    mockSendMessage = vi.fn(async ({ message }) => ({
      messageId: 'msg-456',
      content: 'Response to: ' + message,
      model: 'EB45T',
    }));

    const mockClient = {
      sendMessage: mockSendMessage,
      close: vi.fn(),
    };

    sender = new MessageSender({ client: mockClient, saveHistory: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should initialize with default saveHistory true', () => {
    const mockClient = { sendMessage: mockSendMessage, close: vi.fn() };
    const s = new MessageSender({ client: mockClient });
    expect(s.saveHistory).toBe(true);
  });

  it('should accept saveHistory false', () => {
    const mockClient = { sendMessage: mockSendMessage, close: vi.fn() };
    const s = new MessageSender({ client: mockClient, saveHistory: false });
    expect(s.saveHistory).toBe(false);
  });

  it('should send message successfully', async () => {
    const result = await sender.send('Hello');
    expect(mockSendMessage).toHaveBeenCalledTimes(1);
    expect(result).toHaveProperty('content', 'Response to: Hello');
    expect(result).toHaveProperty('messageId', 'msg-456');
  });

  it('should propagate send errors', async () => {
    mockSendMessage.mockImplementation(async () => { throw new Error('Send failed'); });
    await expect(sender.send('Hello')).rejects.toThrow('Send failed');
  });

  it('should send batch messages', async () => {
    const results = await sender.sendBatch(['M1', 'M2', 'M3'], { delay: 0 });
    expect(results.length).toBe(3);
    expect(results.every(r => r.success)).toBe(true);
  });

  it('should handle partial failures in batch', async () => {
    let callCount = 0;
    mockSendMessage.mockImplementation(async () => {
      callCount++;
      if (callCount === 2) throw new Error('Failed');
      return { content: 'OK', model: 'EB45T' };
    });
    const results = await sender.sendBatch(['M1', 'M2', 'M3'], { delay: 0 });
    expect(results.filter(r => r.success).length).toBe(2);
  });

  it('should handle empty messages array', async () => {
    const results = await sender.sendBatch([]);
    expect(results.length).toBe(0);
  });
});

describe('Shortcut functions', () => {
  it('should export sendMessage', () => {
    expect(typeof sendMessage).toBe('function');
  });

  it('should export sendBatchMessages', () => {
    expect(typeof sendBatchMessages).toBe('function');
  });
});