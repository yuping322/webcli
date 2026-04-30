import { describe, it, vi, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join, resolve } from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PROFILE_DIR_PATTERNS = [
  /^Default$/,
  /^Profile \d+$/,
  /^Guest Profile$/,
  /^System Profile$/
];

function stripWrappingQuotes(value) {
  return value.replace(/^['"`""]+|['"`""]+$/g, '');
}

function expandHome(value) {
  if (!value.startsWith('~/')) {
    return value;
  }
  const home = process.env.HOME;
  return home ? join(home, value.slice(2)) : value;
}

function looksLikeProfileDir(pathname) {
  const base = basename(pathname);
  if (PROFILE_DIR_PATTERNS.some((pattern) => pattern.test(base))) {
    return true;
  }
  return false;
}

function looksLikeUserDataDir(pathname) {
  return pathname.includes('Local State');
}

describe('Chrome Profile - utility functions', () => {
  describe('stripWrappingQuotes', () => {
    it('should strip double quotes', () => {
      const result = stripWrappingQuotes('"test path"');
      expect(result).toBe('test path');
    });

    it('should strip single quotes', () => {
      const result = stripWrappingQuotes("'test path'");
      expect(result).toBe('test path');
    });

    it('should not modify unquoted strings', () => {
      const result = stripWrappingQuotes('test path');
      expect(result).toBe('test path');
    });

    it('should handle empty string', () => {
      const result = stripWrappingQuotes('');
      expect(result).toBe('');
    });

    it('should handle nested quotes', () => {
      const result = stripWrappingQuotes('"\'test\'"');
      expect(result).toBe("'test'");
    });
  });

  describe('expandHome', () => {
    it('should expand ~/ to home directory', () => {
      process.env.HOME = '/home/testuser';
      const result = expandHome('~/test');
      expect(result).toBe('/home/testuser/test');
    });

    it('should not modify non-home paths', () => {
      const result = expandHome('/absolute/path');
      expect(result).toBe('/absolute/path');
    });

    it('should handle missing HOME env', () => {
      delete process.env.HOME;
      const result = expandHome('~/test');
      expect(result).toBe('~/test');
    });

    it('should handle relative paths without ~/', () => {
      const result = expandHome('relative/path');
      expect(result).toBe('relative/path');
    });
  });

  describe('PROFILE_DIR_PATTERNS', () => {
    it('should match Default', () => {
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Default'))).toBe(true);
    });

    it('should match Profile N', () => {
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Profile 1'))).toBe(true);
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Profile 5'))).toBe(true);
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Profile 100'))).toBe(true);
    });

    it('should match Guest Profile', () => {
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Guest Profile'))).toBe(true);
    });

    it('should match System Profile', () => {
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('System Profile'))).toBe(true);
    });

    it('should not match random names', () => {
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Random'))).toBe(false);
      expect(PROFILE_DIR_PATTERNS.some(p => p.test('Custom'))).toBe(false);
    });
  });

  describe('looksLikeProfileDir', () => {
    it('should return true for Default', () => {
      expect(looksLikeProfileDir('/test/Default')).toBe(true);
    });

    it('should return true for Profile N', () => {
      expect(looksLikeProfileDir('/test/Profile 1')).toBe(true);
    });

    it('should return false for random paths', () => {
      expect(looksLikeProfileDir('/test/random')).toBe(false);
    });

    it('should return true for Guest Profile', () => {
      expect(looksLikeProfileDir('/test/Guest Profile')).toBe(true);
    });
  });

  describe('looksLikeUserDataDir', () => {
    it('should return true when contains Local State', () => {
      expect(looksLikeUserDataDir('/test/Local State')).toBe(true);
    });

    it('should return false otherwise', () => {
      expect(looksLikeUserDataDir('/test/Default')).toBe(false);
    });
  });

  describe('resolveChromeProfile', () => {
    it('should return null for null input', async () => {
      const { resolveChromeProfile } = await import('../../chatgpt_api/browser/chrome-profile.js');
      expect(resolveChromeProfile(null)).toBe(null);
    });

    it('should return null for empty string', async () => {
      const { resolveChromeProfile } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      expect(resolveChromeProfile('')).toBe(null);
    });

    it('should return null for undefined', async () => {
      const { resolveChromeProfile } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      expect(resolveChromeProfile(undefined)).toBe(null);
    });
  });

  describe('formatResolvedChromeProfile', () => {
    it('should return 未指定 for null', async () => {
      const { formatResolvedChromeProfile } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      expect(formatResolvedChromeProfile(null)).toBe('未指定');
    });

    it('should return userDataDir when no profileDirectory', async () => {
      const { formatResolvedChromeProfile } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      const result = formatResolvedChromeProfile({ userDataDir: '/test/chrome' });
      expect(result).toBe('/test/chrome');
    });

    it('should return formatted string with profile', async () => {
      const { formatResolvedChromeProfile } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      const result = formatResolvedChromeProfile({
        userDataDir: '/test/chrome',
        profileDirectory: 'Profile 1'
      });
      expect(result.includes('/test/chrome')).toBe(true);
      expect(result.includes('Profile 1')).toBe(true);
    });
  });

  describe('enhanceChromeProfileError', () => {
    it('should enhance in use error', async () => {
      const { enhanceChromeProfileError } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      
      const originalError = new Error('user data directory is already in use');
      const profileConfig = { userDataDir: '/test', profileDirectory: 'Profile 1' };
      
      const enhanced = enhanceChromeProfileError(originalError, profileConfig);
      
      expect(enhanced.message.includes('正在被其他 Chrome 进程占用')).toBe(true);
    });

    it('should enhance ProcessSingleton error', async () => {
      const { enhanceChromeProfileError } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      
      const originalError = new Error('ProcessSingleton error');
      const profileConfig = { userDataDir: '/test' };
      
      const enhanced = enhanceChromeProfileError(originalError, profileConfig);
      
      expect(enhanced.message.includes('正在被其他 Chrome 进程占用')).toBe(true);
    });

    it('should enhance SingletonLock error', async () => {
      const { enhanceChromeProfileError } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      
      const originalError = new Error('SingletonLock failed');
      const profileConfig = { userDataDir: '/test' };
      
      const enhanced = enhanceChromeProfileError(originalError, profileConfig);
      
      expect(enhanced.message.includes('正在被其他 Chrome 进程占用')).toBe(true);
    });

    it('should return original error for other errors', async () => {
      const { enhanceChromeProfileError } = await import('../../chatgpt_api/browser/chrome-profile.js?cachebuster=' + Date.now());
      
      const originalError = new Error('Random error');
      const profileConfig = { userDataDir: '/test' };
      
      const enhanced = enhanceChromeProfileError(originalError, profileConfig);
      
      expect(enhanced.message).toBe('Random error');
    });
  });
});