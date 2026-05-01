import assert from 'node:assert';
import { join, basename } from 'node:path';

describe('paths.js', () => {
  let paths;

  describe('PATHS object structure', () => {
    it('should export PATHS object', async () => {
      paths = await import('../paths.js');
      assert.ok(paths.PATHS, 'PATHS should be exported');
      assert.strictEqual(typeof paths.PATHS, 'object');
    });

    it('should have all required path properties', async () => {
      paths = await import('../paths.js');
      const requiredProps = [
        'root', 'data', 'browser', 'request', 'examples',
        'sessionFile', 'conversationsFile', 'userDataDir'
      ];

      for (const prop of requiredProps) {
        assert.ok(prop in paths.PATHS, `PATHS should have ${prop} property`);
      }
    });

    it('should have root pointing to doubao_api directory', async () => {
      paths = await import('../paths.js');
      const rootDir = basename(paths.PATHS.root);
      assert.strictEqual(rootDir, 'doubao_api');
    });
  });

  describe('directory paths', () => {
    it('should have data path as subdirectory of root', async () => {
      paths = await import('../paths.js');
      assert.strictEqual(paths.PATHS.data, join(paths.PATHS.root, 'data'));
    });

    it('should have browser path as subdirectory of root', async () => {
      paths = await import('../paths.js');
      assert.strictEqual(paths.PATHS.browser, join(paths.PATHS.root, 'browser'));
    });

    it('should have request path as subdirectory of root', async () => {
      paths = await import('../paths.js');
      assert.strictEqual(paths.PATHS.request, join(paths.PATHS.root, 'request'));
    });
  });

  describe('file paths', () => {
    it('should have sessionFile containing doubao.json', async () => {
      paths = await import('../paths.js');
      assert.ok(
        paths.PATHS.sessionFile.includes('.sessions') && paths.PATHS.sessionFile.includes('doubao.json')
      );
    });

    it('should have conversationsFile as subdirectory of data', async () => {
      paths = await import('../paths.js');
      assert.strictEqual(paths.PATHS.conversationsFile, join(paths.PATHS.data, 'conversations.json'));
    });
  });

  describe('path validation', () => {
    it('should have all string values', async () => {
      paths = await import('../paths.js');
      for (const [key, value] of Object.entries(paths.PATHS)) {
        assert.strictEqual(typeof value, 'string', `${key} should be a string`);
      }
    });

    it('should have non-empty string values', async () => {
      paths = await import('../paths.js');
      for (const [key, value] of Object.entries(paths.PATHS)) {
        assert.ok(value.length > 0, `${key} should not be empty`);
      }
    });
  });
});
