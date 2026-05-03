import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MultiAccountManager } from '../browser/multi-account-manager.js';

describe('MultiAccountManager', () => {
  let manager;

  beforeEach(() => {
    manager = new MultiAccountManager();
    manager.accounts = [];
    manager.currentIndex = 0;
  });

  it('should add an account', () => {
    const account = {
      id: 'acc-1',
      username: 'test@example.com',
      token: 'token-123',
      cookies: [{ name: 'session', value: 'abc' }]
    };
    const count = manager.addAccount(account);
    expect(count).toBe(1);
    expect(manager.accounts.length).toBe(1);
  });

  it('should update existing account', () => {
    const account = {
      id: 'acc-1',
      username: 'test@example.com',
      token: 'old-token'
    };
    manager.addAccount(account);

    const updated = {
      id: 'acc-1',
      username: 'test@example.com',
      token: 'new-token'
    };
    manager.addAccount(updated);

    expect(manager.accounts.length).toBe(1);
    expect(manager.accounts[0].token).toBe('new-token');
  });

  it('should remove an account', () => {
    const account = { id: 'acc-1', username: 'test@example.com' };
    manager.addAccount(account);
    const result = manager.removeAccount('acc-1');
    expect(result).toBe(true);
    expect(manager.accounts.length).toBe(0);
  });

  it('should return false when removing non-existent account', () => {
    const result = manager.removeAccount('non-existent');
    expect(result).toBe(false);
  });

  it('should get all accounts without sensitive data', () => {
    manager.addAccount({
      id: 'acc-1',
      username: 'test@example.com',
      token: 'secret',
      cookies: ['session']
    });

    const accounts = manager.getAllAccounts();
    expect(accounts.length).toBe(1);
    expect(accounts[0].username).toBe('test@example.com');
    expect(accounts[0].token).toBeUndefined();
    expect(accounts[0].cookies).toBeUndefined();
  });

  it('should get active account', () => {
    const account = { id: 'acc-1', username: 'test@example.com' };
    manager.addAccount(account);
    const active = manager.getActiveAccount();
    expect(active).toBeDefined();
    expect(active.id).toBe('acc-1');
  });

  it('should return null when no accounts', () => {
    const active = manager.getActiveAccount();
    expect(active).toBeNull();
  });

  it('should rotate accounts', () => {
    manager.addAccount({ id: 'acc-1', username: 'user1@example.com' });
    manager.addAccount({ id: 'acc-2', username: 'user2@example.com' });

    const first = manager.getActiveAccount();
    expect(first.id).toBe('acc-1');

    manager.rotateAccount();
    const second = manager.getActiveAccount();
    expect(second.id).toBe('acc-2');

    manager.rotateAccount();
    const third = manager.getActiveAccount();
    expect(third.id).toBe('acc-1');
  });

  it('should select account by id', () => {
    manager.addAccount({ id: 'acc-1', username: 'user1@example.com' });
    manager.addAccount({ id: 'acc-2', username: 'user2@example.com' });

    const selected = manager.selectAccount('acc-2');
    expect(selected.id).toBe('acc-2');
    expect(manager.currentIndex).toBe(1);
  });

  it('should return null when selecting non-existent account', () => {
    const selected = manager.selectAccount('non-existent');
    expect(selected).toBeNull();
  });

  it('should update account status', () => {
    manager.addAccount({ id: 'acc-1', username: 'test@example.com', status: 'active' });
    const result = manager.updateAccountStatus('acc-1', 'inactive');
    expect(result).toBe(true);
    expect(manager.accounts[0].status).toBe('inactive');
  });

  it('should get account stats', () => {
    manager.addAccount({ id: 'acc-1', username: 'user1@example.com', status: 'active' });
    manager.addAccount({ id: 'acc-2', username: 'user2@example.com', status: 'inactive' });
    manager.addAccount({ id: 'acc-3', username: 'user3@example.com', status: 'active' });

    const stats = manager.getAccountStats();
    expect(stats.total).toBe(3);
    expect(stats.active).toBe(2);
    expect(stats.inactive).toBe(1);
  });

  it('should get next available account', () => {
    manager.addAccount({ id: 'acc-1', username: 'user1@example.com', status: 'inactive' });
    manager.addAccount({ id: 'acc-2', username: 'user2@example.com', status: 'active' });

    const available = manager.getNextAvailableAccount();
    expect(available.id).toBe('acc-2');
  });
});
