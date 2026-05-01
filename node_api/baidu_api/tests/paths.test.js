import { describe, it, expect } from 'vitest';
import { join, basename } from 'node:path';

describe('paths.js', () => {
  let PATHS;

  it('should export PATHS object', async () => {
    const mod = await import('../paths.js');
    PATHS = mod.PATHS;
    expect(PATHS).toBeDefined();
    expect(typeof PATHS).toBe('object');
  });

  it('should have all required path properties', async () => {
    const mod = await import('../paths.js');
    PATHS = mod.PATHS;
    const requiredProps = ['root', 'data', 'browser', 'request', 'examples', 'sessionFile', 'conversationsFile', 'userDataDir'];
    for (const prop of requiredProps) {
      expect(PATHS).toHaveProperty(prop);
    }
  });

  it('should have root pointing to baidu_api directory', async () => {
    const mod = await import('../paths.js');
    PATHS = mod.PATHS;
    expect(basename(PATHS.root)).toBe('baidu_api');
  });

  it('should have data as subdirectory of root', async () => {
    const mod = await import('../paths.js');
    PATHS = mod.PATHS;
    expect(PATHS.data).toBe(join(PATHS.root, 'data'));
  });

  it('should have sessionFile containing baidu.json', async () => {
    const mod = await import('../paths.js');
    PATHS = mod.PATHS;
    expect(PATHS.sessionFile).toContain('baidu.json');
  });

  it('should have all string values', async () => {
    const mod = await import('../paths.js');
    PATHS = mod.PATHS;
    for (const [key, value] of Object.entries(PATHS)) {
      expect(typeof value).toBe('string');
    }
  });
});