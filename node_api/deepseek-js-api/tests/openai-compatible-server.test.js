import { describe, it, expect } from 'vitest';

describe('OpenAI Compatible Server', () => {
  it('should export startServer function', async () => {
    const mod = await import('../server/openai-compatible-server.js');
    expect(mod.startServer).toBeDefined();
    expect(typeof mod.startServer).toBe('function');
  });
});
