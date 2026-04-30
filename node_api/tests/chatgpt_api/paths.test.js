import { describe, it, vi, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('paths', () => {
  describe('PATHS object', () => {
    it('should export PATHS object', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js');
      
      expect(PATHS).toBeDefined();
      expect(typeof PATHS).toBe('object');
    });

    it('should have root property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.root).toBeDefined();
      expect(typeof PATHS.root).toBe('string');
    });

    it('should have data property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.data).toBeDefined();
      expect(typeof PATHS.data).toBe('string');
    });

    it('should have browser property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.browser).toBeDefined();
      expect(typeof PATHS.browser).toBe('string');
    });

    it('should have request property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.request).toBeDefined();
      expect(typeof PATHS.request).toBe('string');
    });

    it('should have examples property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.examples).toBeDefined();
      expect(typeof PATHS.examples).toBe('string');
    });

    it('should have sessionFile property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.sessionFile).toBeDefined();
      expect(typeof PATHS.sessionFile).toBe('string');
    });

    it('should have conversationsFile property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.conversationsFile).toBeDefined();
      expect(typeof PATHS.conversationsFile).toBe('string');
    });

    it('should have userDataDir property', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.userDataDir).toBeDefined();
      expect(typeof PATHS.userDataDir).toBe('string');
    });

    it('should have correct path structure', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.data.includes('data')).toBe(true);
      expect(PATHS.browser.includes('browser')).toBe(true);
      expect(PATHS.request.includes('request')).toBe(true);
    });

    it('should have absolute paths', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(path.isAbsolute(PATHS.root)).toBe(true);
      expect(path.isAbsolute(PATHS.data)).toBe(true);
      expect(path.isAbsolute(PATHS.browser)).toBe(true);
      expect(path.isAbsolute(PATHS.request)).toBe(true);
    });

    it('should have consistent directory hierarchy', async () => {
      const { PATHS } = await import('../../chatgpt_api/paths.js?cachebuster=' + Date.now());
      
      expect(PATHS.data.startsWith(PATHS.root)).toBe(true);
      expect(PATHS.browser.startsWith(PATHS.root)).toBe(true);
      expect(PATHS.request.startsWith(PATHS.root)).toBe(true);
    });
  });
});