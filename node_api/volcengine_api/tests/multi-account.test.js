import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { PATHS } from '../paths.js';

vi.mock('../../common_auth/auto-login.js', () => ({
  ensureAuth: vi.fn().mockResolvedValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user',
    sessionFile: '/tmp/session.json'
  }),
  loadAuth: vi.fn().mockReturnValue({
    cookies: [{ name: 'session', value: 'abc' }],
    cookieHeader: 'session=abc',
    user: 'test-user'
  })
}));

describe('MultiAccountManager', () => {
  beforeEach(() => {
    // Clean up test data
    const accountsDir = `${PATHS.data}/accounts`;
    if (existsSync(accountsDir)) {
      try {
        rmSync(accountsDir, { recursive: true });
      } catch {}
    }
  });

  it('should be importable', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    expect(MultiAccountManager).toBeDefined();
    expect(typeof MultiAccountManager).toBe('function');
  });

  it('should initialize with volcengine site', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    expect(manager).toBeDefined();
    expect(manager.siteId).toBe('volcengine');
    expect(manager.accounts).toEqual([]);
    expect(manager.currentIndex).toBe(0);
    expect(manager.strategy).toBe('round-robin');
  });

  it('should load accounts from directory', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    const accounts = manager.loadAccounts();
    expect(Array.isArray(accounts)).toBe(true);
  });

  it('should support round-robin strategy', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    // Create test accounts by mocking internal accounts
    manager.accounts = [
      { id: 'acc1', enabled: true, status: 'active', weight: 1, requestCount: 0, lastUsed: null },
      { id: 'acc2', enabled: true, status: 'active', weight: 1, requestCount: 0, lastUsed: null },
    ];
    
    const acc1 = manager.getNextAccountRoundRobin();
    expect(['acc1', 'acc2'].includes(acc1.id)).toBe(true);
    
    const acc2 = manager.getNextAccountRoundRobin();
    expect(['acc1', 'acc2'].includes(acc2.id)).toBe(true);
  });

  it('should support weighted strategy', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    manager.accounts = [
      { id: 'acc1', enabled: true, status: 'active', weight: 1, requestCount: 0, lastUsed: null },
      { id: 'acc2', enabled: true, status: 'active', weight: 2, requestCount: 0, lastUsed: null },
    ];
    
    const acc = manager.getNextAccountWeighted();
    expect(['acc1', 'acc2'].includes(acc.id)).toBe(true);
  });

  it('should support least-used strategy', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    manager.accounts = [
      { id: 'acc1', enabled: true, status: 'active', weight: 1, requestCount: 5, lastUsed: null },
      { id: 'acc2', enabled: true, status: 'active', weight: 1, requestCount: 2, lastUsed: null },
    ];
    
    const acc = manager.getNextAccountLeastUsed();
    expect(acc.id).toBe('acc2');
    expect(acc.requestCount).toBe(2);
  });

  it('should update account stats on use', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    const account = { 
      id: 'acc1', 
      enabled: true, 
      status: 'active', 
      weight: 1, 
      requestCount: 0, 
      lastUsed: null 
    };
    
    manager.useAccount(account);
    expect(account.requestCount).toBe(1);
    expect(account.lastUsed).not.toBeNull();
  });

  it('should set strategy', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    manager.setStrategy('weighted');
    expect(manager.strategy).toBe('weighted');
    
    manager.setStrategy('least-used');
    expect(manager.strategy).toBe('least-used');
  });

  it('should throw on invalid strategy', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    expect(() => manager.setStrategy('invalid')).toThrow('无效的策略');
  });

  it('should return account stats', async () => {
    const { MultiAccountManager } = await import('../browser/multi-account-manager.js');
    const manager = new MultiAccountManager('volcengine');
    
    manager.accounts = [
      { id: 'acc1', enabled: true, status: 'active', weight: 1, requestCount: 5, lastUsed: Date.now() },
      { id: 'acc2', enabled: false, status: 'expired', weight: 2, requestCount: 0, lastUsed: null },
    ];
    
    const stats = manager.getStats();
    expect(stats.total).toBe(2);
    expect(stats.enabled).toBe(1);
    expect(stats.active).toBe(1);
    expect(stats.expired).toBe(1);
    expect(stats.totalRequests).toBe(5);
  });
});
