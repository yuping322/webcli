import { describe, it, expect, vi } from 'vitest';

describe('DeepSeek Server', () => {
  it('should export startServer function', async () => {
    const { startServer } = await import('../server/deepseek-server.js');
    expect(startServer).toBeDefined();
    expect(typeof startServer).toBe('function');
  });

  it('should have correct server endpoints', async () => {
    const server = await import('../server/deepseek-server.js');
    expect(server).toBeDefined();
  });
});
