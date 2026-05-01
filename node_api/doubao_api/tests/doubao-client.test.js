import assert from 'node:assert';
import { DoubaoClient } from '../request/doubao-client.js';

describe('DoubaoClient', () => {
  let client;

  beforeEach(() => {
    client = new DoubaoClient({ model: 'doubao-default' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with default values', () => {
      assert.strictEqual(client.botId, '7338286299411103781');
      assert.strictEqual(client.model, 'doubao-default');
    });

    it('should accept custom model option', () => {
      const customClient = new DoubaoClient({ model: 'doubao-pro' });
      assert.strictEqual(customClient.model, 'doubao-pro');
    });
  });

  describe('getHeaders', () => {
    it('should return headers with content-type', () => {
      const headers = client.getHeaders();
      assert.strictEqual(headers['content-type'], 'application/json');
      assert.strictEqual(headers['origin'], 'https://www.doubao.com');
    });

    it('should include extra headers', () => {
      const headers = client.getHeaders({ 'x-custom': 'test' });
      assert.strictEqual(headers['x-custom'], 'test');
    });
  });

  describe('sendMessage', () => {
    it('should throw error when message is missing', async () => {
      await assert.rejects(
        async () => await client.sendMessage({}),
        { message: 'Message is required' }
      );
    });

    it('should throw error when message is empty', async () => {
      await assert.rejects(
        async () => await client.sendMessage({ message: '' }),
        { message: 'Message is required' }
      );
    });

    it('should generate valid message body', () => {
      const body = client.buildMessageBody('Hello');
      assert.ok(body.messages);
      assert.strictEqual(body.messages.length, 1);
      assert.strictEqual(body.messages[0].content_block[0].content.text_block.text, 'Hello');
    });
  });

  describe('getModels', () => {
    it('should return model list', async () => {
      const models = await client.getModels();
      assert.ok(Array.isArray(models));
      assert.ok(models.length > 0);
      assert.strictEqual(models[0].slug, 'doubao-default');
    });
  });

  describe('getConversations', () => {
    it('should return conversations with default pagination', async () => {
      const result = await client.getConversations();
      assert.ok(result.items);
      assert.strictEqual(result.limit, 20);
      assert.strictEqual(result.offset, 0);
    });
  });

  describe('getAccountInfo', () => {
    it('should return account info', async () => {
      const info = await client.getAccountInfo();
      assert.ok(info.user);
      assert.ok(typeof info.cookies === 'number');
    });
  });

  describe('uuid generation', () => {
    it('should generate valid UUID format', () => {
      const id = client.buildMessageBody('test').messages[0].local_message_id;
      assert.ok(id.length > 0);
      assert.ok(/^[0-9a-f-]+$/.test(id));
    });
  });
});
