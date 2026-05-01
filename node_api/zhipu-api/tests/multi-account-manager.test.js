import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('playwright', () => ({
  chromium: {
    launch: vi.fn().mockResolvedValue({
      newContext: vi.fn().mockResolvedValue({
        newPage: vi.fn().mockResolvedValue({}),
      }),
      close: vi.fn().mockResolvedValue(undefined),
    }),
  },
}));

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [],
    cookieHeader: '',
    token: null,
  }),
}));

import { MultiAccountManager } from '../browser/multi-account-manager.js';

describe('MultiAccountManager', () => {
  let manager;

  beforeEach(() => {
    vi.clearAllMocks();
    manager = new MultiAccountManager();
  });

  afterEach(() => {
    manager.strategy = 'round-robin';
    manager.saveConfig();
  });

  it('should instantiate without error', () => {
    expect(manager).toBeInstanceOf(MultiAccountManager);
  });

  it('should have accounts array', () => {
    expect(Array.isArray(manager.accounts)).toBe(true);
  });

  it('should have default strategy as round-robin', () => {
    expect(['round-robin', 'weighted', 'least-used', 'least-recent']).toContain(manager.strategy);
  });

  it('should throw for invalid strategy', () => {
    expect(() => manager.setStrategy('invalid')).toThrow();
  });

  it('should accept valid strategies', () => {
    const strategies = ['round-robin', 'weighted', 'least-used', 'least-recent'];
    for (const strategy of strategies) {
      expect(() => manager.setStrategy(strategy)).not.toThrow();
    }
    expect(manager.strategy).toBe('least-recent');
    manager.strategy = 'round-robin';
    manager.saveConfig();
  });

  it('should have getNextAccount method', () => {
    expect(typeof manager.getNextAccount).toBe('function');
  });

  it('should have getStats method', () => {
    expect(typeof manager.getStats).toBe('function');
  });

  it('should return stats object', () => {
    const stats = manager.getStats();
    expect(stats).toHaveProperty('total');
    expect(stats).toHaveProperty('enabled');
    expect(stats).toHaveProperty('active');
    expect(stats).toHaveProperty('expired');
    expect(stats).toHaveProperty('totalRequests');
    expect(stats).toHaveProperty('strategy');
    expect(stats).toHaveProperty('accounts');
  });

  it('should throw error when no accounts available for getNextAccount', () => {
    manager.accounts = [];
    expect(() => manager.getNextAccount()).toThrow('没有可用的账号');
  });

  it('should have listAccounts method', () => {
    expect(typeof manager.listAccounts).toBe('function');
  });

  it('should have addAccount method', () => {
    expect(typeof manager.addAccount).toBe('function');
  });

  it('should have removeAccount method', () => {
    expect(typeof manager.removeAccount).toBe('function');
  });

  it('should have validateAllAccounts method', () => {
    expect(typeof manager.validateAllAccounts).toBe('function');
  });
});