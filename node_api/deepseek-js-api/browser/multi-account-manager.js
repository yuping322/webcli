/**
 * Multi-Account Manager for DeepSeek
 * 多账户管理与负载均衡
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { PATHS } from '../paths.js';

const ACCOUNTS_FILE = join(PATHS.data || './data', 'accounts.json');

export class MultiAccountManager {
  constructor(options = {}) {
    this.accounts = [];
    this.currentIndex = 0;
    this.loadAccounts();
  }

  loadAccounts() {
    try {
      if (existsSync(ACCOUNTS_FILE)) {
        const data = JSON.parse(readFileSync(ACCOUNTS_FILE, 'utf-8'));
        this.accounts = data.accounts || [];
        this.currentIndex = data.currentIndex || 0;
      }
    } catch (error) {
      console.warn('[MultiAccount] Failed to load accounts:', error.message);
      this.accounts = [];
    }
  }

  saveAccounts() {
    try {
      const dataDir = PATHS.data || './data';
      if (!existsSync(dataDir)) {
        mkdirSync(dataDir, { recursive: true });
      }

      writeFileSync(ACCOUNTS_FILE, JSON.stringify({
        accounts: this.accounts,
        currentIndex: this.currentIndex,
        updatedAt: new Date().toISOString()
      }, null, 2));
    } catch (error) {
      console.warn('[MultiAccount] Failed to save accounts:', error.message);
    }
  }

  addAccount(account) {
    const existing = this.accounts.find(a => a.id === account.id || a.username === account.username);
    if (existing) {
      Object.assign(existing, account, { updatedAt: new Date().toISOString() });
    } else {
      this.accounts.push({
        id: account.id || `acc-${Date.now()}`,
        username: account.username,
        token: account.token,
        cookies: account.cookies,
        status: account.status || 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    this.saveAccounts();
    return this.accounts.length;
  }

  removeAccount(accountId) {
    const index = this.accounts.findIndex(a => a.id === accountId);
    if (index >= 0) {
      this.accounts.splice(index, 1);
      if (this.currentIndex >= this.accounts.length) {
        this.currentIndex = 0;
      }
      this.saveAccounts();
      return true;
    }
    return false;
  }

  getAllAccounts() {
    return this.accounts.map(a => ({
      id: a.id,
      username: a.username,
      status: a.status,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt
    }));
  }

  getActiveAccount() {
    if (this.accounts.length === 0) {
      return null;
    }
    return this.accounts[this.currentIndex];
  }

  rotateAccount() {
    if (this.accounts.length === 0) {
      return null;
    }
    this.currentIndex = (this.currentIndex + 1) % this.accounts.length;
    this.saveAccounts();
    return this.getActiveAccount();
  }

  selectAccount(accountId) {
    const index = this.accounts.findIndex(a => a.id === accountId);
    if (index >= 0) {
      this.currentIndex = index;
      this.saveAccounts();
      return this.accounts[index];
    }
    return null;
  }

  updateAccountStatus(accountId, status) {
    const account = this.accounts.find(a => a.id === accountId);
    if (account) {
      account.status = status;
      account.updatedAt = new Date().toISOString();
      this.saveAccounts();
      return true;
    }
    return false;
  }

  getNextAvailableAccount() {
    for (let i = 0; i < this.accounts.length; i++) {
      const index = (this.currentIndex + i) % this.accounts.length;
      const account = this.accounts[index];
      if (account.status === 'active') {
        this.currentIndex = index;
        return account;
      }
    }
    return null;
  }

  getAccountStats() {
    const total = this.accounts.length;
    const active = this.accounts.filter(a => a.status === 'active').length;
    const inactive = this.accounts.filter(a => a.status === 'inactive').length;

    return {
      total,
      active,
      inactive,
      currentIndex: this.currentIndex,
      currentAccount: this.getActiveAccount()?.id || null
    };
  }
}

export default MultiAccountManager;
