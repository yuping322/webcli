import { describe, it, expect } from 'vitest';

describe('PoW Solver', () => {
  it('should export solvePoW function', async () => {
    const mod = await import('../src/pow-solver.js');
    expect(mod.solvePoW).toBeDefined();
    expect(typeof mod.solvePoW).toBe('function');
  });
});
