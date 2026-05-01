import { describe, it, expect } from 'vitest';

describe('paths', () => {
  it('should export PATHS object', async () => {
    const { PATHS } = await import('../paths.js');
    expect(PATHS).toBeDefined();
    expect(typeof PATHS).toBe('object');
  });

  it('should have root path', async () => {
    const { PATHS } = await import('../paths.js');
    expect(PATHS.root).toBeDefined();
    expect(typeof PATHS.root).toBe('string');
  });

  it('should have data path', async () => {
    const { PATHS } = await import('../paths.js');
    expect(PATHS.data).toBeDefined();
    expect(PATHS.data).toContain('data');
  });

  it('should have request path', async () => {
    const { PATHS } = await import('../paths.js');
    expect(PATHS.request).toBeDefined();
    expect(PATHS.request).toContain('request');
  });

  it('should have examples path', async () => {
    const { PATHS } = await import('../paths.js');
    expect(PATHS.examples).toBeDefined();
    expect(PATHS.examples).toContain('examples');
  });

  it('should have sessionFile path', async () => {
    const { PATHS } = await import('../paths.js');
    expect(PATHS.sessionFile).toBeDefined();
    expect(PATHS.sessionFile).toContain('.sessions');
  });
});
