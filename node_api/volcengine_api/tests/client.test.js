import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VolcengineClient } from '../request/volcengine-client.js';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user',
    sessionFile: '/tmp/session.json'
  }),
  loadAuth: vi.fn().mockReturnValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user'
  })
}));

describe('VolcengineClient', () => {
  let client;

  beforeEach(() => {
    client = new VolcengineClient();
  });

  it('should initialize with default model', () => {
    expect(client.model).toBe('doubao-seed-2-0-pro-260215');
  });

  it('should generate valid UUID', () => {
    const id = client.generateId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('should generate unique IDs', () => {
    const ids = new Set(Array.from({ length: 100 }, () => client.generateId()));
    expect(ids.size).toBe(100);
  });

  it('should return hardcoded models', async () => {
    const models = await client.getModels();
    expect(Array.isArray(models)).toBe(true);
    expect(models.length).toBeGreaterThanOrEqual(3);
    expect(models[0]).toHaveProperty('slug');
    expect(models[0]).toHaveProperty('title');
    expect(models[0]).toHaveProperty('description');
  });

  it('should initialize with custom model', () => {
    const custom = new VolcengineClient({ model: 'doubao-1-5-pro-256225' });
    expect(custom.model).toBe('doubao-1-5-pro-256225');
  });

  it('should throw on empty message', async () => {
    await expect(client.sendMessage({ message: '' })).rejects.toThrow('Message is required');
  });

  it('should get headers with cookie', async () => {
    await client.ensureAuthenticated();
    const headers = client.getHeaders();
    expect(headers['content-type']).toBe('application/json');
    expect(headers['origin']).toBe('https://console.volcengine.com');
  });

  it('should get cookie header after auth', async () => {
    await client.ensureAuthenticated();
    const cookie = client.getCookieHeader();
    expect(cookie).toBe('session=abc');
  });

  it('should get account info', async () => {
    const info = await client.getAccountInfo();
    expect(info).toHaveProperty('user');
    expect(info).toHaveProperty('cookieCount');
  });
});
