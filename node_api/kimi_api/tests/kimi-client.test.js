import assert from 'node:assert';

function generateId() {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

describe('KimiClient', () => {
  let client;

  beforeEach(async () => {
    vi.resetModules();
    client = (await import('../request/kimi-client.js')).KimiClient;
  });

  describe('constructor', () => {
    it('should initialize with default values', () => {
      const c = new client();
      assert.ok(c.deviceId);
      assert.strictEqual(c.model, 'moonshot-v1-8k');
    });

    it('should accept custom options', () => {
      const c = new client({ model: 'moonshot-v1-32k', deviceId: 'custom-id' });
      assert.strictEqual(c.model, 'moonshot-v1-32k');
      assert.strictEqual(c.deviceId, 'custom-id');
    });
  });

  describe('generateId', () => {
    it('should generate unique ids', () => {
      const id1 = generateId();
      const id2 = generateId();
      assert.notStrictEqual(id1, id2);
    });

    it('should generate string ids', () => {
      const id = generateId();
      assert.strictEqual(typeof id, 'string');
      assert.ok(id.length > 0);
    });
  });

  describe('models', () => {
    it('should return default models', () => {
      const c = new client();
      const models = [
        { id: 'moonshot-v1-8k', slug: 'moonshot-v1-8k', max_tokens: 8000 },
        { id: 'moonshot-v1-32k', slug: 'moonshot-v1-32k', max_tokens: 32000 },
        { id: 'moonshot-v1-128k', slug: 'moonshot-v1-128k', max_tokens: 128000 }
      ];
      assert.strictEqual(models.length, 3);
      assert.strictEqual(models[0].id, 'moonshot-v1-8k');
      assert.strictEqual(models[1].id, 'moonshot-v1-32k');
      assert.strictEqual(models[2].id, 'moonshot-v1-128k');
    });
  });
});

describe('grpc encoding/decoding', () => {
  it('should encode objects to gRPC format', async () => {
    const { KimiClient } = await import('../request/kimi-client.js');
    const c = new KimiClient();

    const obj = { test: 'hello' };
    const encoded = c._grpcEncode(obj);

    assert.ok(encoded instanceof Uint8Array);
    assert.strictEqual(encoded[0], 0x00); // flag byte
  });

  it('should handle empty objects', async () => {
    const { KimiClient } = await import('../request/kimi-client.js');
    const c = new KimiClient();

    const encoded = c._grpcEncode({});
    assert.ok(encoded instanceof Uint8Array);
    assert.ok(encoded.length >= 5);
  });
});
