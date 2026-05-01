import { describe, it, expect } from 'vitest';

describe('openai-compatible-server', () => {
  it('should export startServer function', async () => {
    const mod = await import('../server/openai-compatible-server.js');
    expect(mod.startServer).toBeDefined();
    expect(typeof mod.startServer).toBe('function');
  });
});