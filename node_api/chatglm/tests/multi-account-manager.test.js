import { describe, it, expect, vi } from 'vitest';
import { existsSync, mkdirSync, writeFileSync, rmdirSync, unlinkSync } from 'fs';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [{ name: 'test', value: 'value' }],
    cookieHeader: 'test=value',
    token: null,
    sessionFile: '/tmp/session.json'
  })
}));

const testDataDir = '/tmp/chatglm-test-data';

vi.mock('../paths.js', () => ({
  PATHS: {
    data: testDataDir,
    accountsDir: `${testDataDir}/accounts`,
    accountsConfigFile: `${testDataDir}/accounts-config.json`,
  }
}));

const { MultiAccountManager } = await import('../browser/multi-account-manager.js');

describe('MultiAccountManager', () => {
  beforeEach(() => {
    if (!existsSync(testDataDir)) {
      mkdirSync(testDataDir, { recursive: true });
    }
    const accountsDir = `${testDataDir}/accounts`;
    if (!existsSync(accountsDir)) {
      mkdirSync(accountsDir, { recursive: true });
    }
  });

  it('should instantiate without error', () => {
    const manager = new MultiAccountManager();
    expect(manager).toBeDefined();
    expect(manager.accounts).toEqual([]);
    expect(manager.strategy).toBe('round-robin');
  });

  it('should have required methods', () => {
    const manager = new MultiAccountManager();
    expect(typeof manager.addAccount).toBe('function');
    expect(typeof manager.listAccounts).toBe('function');
    expect(typeof manager.getStats).toBe('function');
    expect(typeof manager.setStrategy).toBe('function');
  });

  it('should set strategy to valid value', () => {
    const manager = new MultiAccountManager();
    manager.setStrategy('weighted');
    expect(manager.strategy).toBe('weighted');
  });

  it('should throw error for invalid strategy', () => {
    const manager = new MultiAccountManager();
    expect(() => manager.setStrategy('invalid')).toThrow();
  });
});
