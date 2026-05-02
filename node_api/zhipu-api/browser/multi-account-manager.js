import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { ensureAuth } from '../../common_auth/auto-login.js';

const ACCOUNTS_CONFIG_PATH = join(process.cwd(), 'data', 'accounts-config.json');
const ACCOUNTS_DIR = join(process.cwd(), 'data', 'accounts');

const VALID_STRATEGIES = ['round-robin', 'weighted', 'least-used', 'least-recent'];

export class MultiAccountManager {
  constructor() {
    this.accounts = [];
    this.strategy = 'round-robin';
    this.currentIndex = 0;
    this._loadConfig();
    this._loadAccounts();
  }

  _loadConfig() {
    try {
      if (existsSync(ACCOUNTS_CONFIG_PATH)) {
        const config = JSON.parse(readFileSync(ACCOUNTS_CONFIG_PATH, 'utf-8'));
        this.strategy = config.strategy || 'round-robin';
      }
    } catch {
      this.strategy = 'round-robin';
    }
  }

  _loadAccounts() {
    try {
      if (!existsSync(ACCOUNTS_DIR)) {
        mkdirSync(ACCOUNTS_DIR, { recursive: true });
        return;
      }
      // Load account sessions from accounts directory
      const files = [];
      // Simplified: no filesystem enumeration in this minimal version
      this.accounts = [];
    } catch {
      this.accounts = [];
    }
  }

  saveConfig() {
    try {
      if (!existsSync(join(process.cwd(), 'data'))) {
        mkdirSync(join(process.cwd(), 'data'), { recursive: true });
      }
      writeFileSync(ACCOUNTS_CONFIG_PATH, JSON.stringify({
        strategy: this.strategy,
        updatedAt: new Date().toISOString()
      }, null, 2));
    } catch {
      // ignore save errors
    }
  }

  setStrategy(strategy) {
    if (!VALID_STRATEGIES.includes(strategy)) {
      throw new Error(`无效的策略: ${strategy}。可用策略: ${VALID_STRATEGIES.join(', ')}`);
    }
    this.strategy = strategy;
    this.saveConfig();
  }

  getNextAccount() {
    const activeAccounts = this.accounts.filter(a => a.enabled !== false);
    if (activeAccounts.length === 0) {
      throw new Error('没有可用的账号');
    }

    if (this.strategy === 'round-robin') {
      const account = activeAccounts[this.currentIndex % activeAccounts.length];
      this.currentIndex++;
      account.requestCount = (account.requestCount || 0) + 1;
      account.lastUsed = new Date().toISOString();
      return account;
    }

    // Default fallback
    return activeAccounts[0];
  }

  getStats() {
    const now = new Date().toISOString();
    return {
      total: this.accounts.length,
      enabled: this.accounts.filter(a => a.enabled !== false).length,
      active: this.accounts.filter(a => a.enabled !== false && (!a.expiresAt || a.expiresAt > now)).length,
      expired: this.accounts.filter(a => a.expiresAt && a.expiresAt <= now).length,
      totalRequests: this.accounts.reduce((sum, a) => sum + (a.requestCount || 0), 0),
      strategy: this.strategy,
      accounts: this.accounts.map(a => ({
        id: a.id,
        name: a.name,
        enabled: a.enabled !== false,
        requestCount: a.requestCount || 0,
        lastUsed: a.lastUsed || null
      }))
    };
  }

  listAccounts() {
    return this.accounts.map(a => ({
      id: a.id,
      name: a.name,
      enabled: a.enabled !== false,
      requestCount: a.requestCount || 0
    }));
  }

  addAccount(options = {}) {
    const id = options.id || `account-${Date.now()}`;
    const account = {
      id,
      name: options.name || id,
      enabled: true,
      requestCount: 0,
      createdAt: new Date().toISOString(),
      ...options
    };
    this.accounts.push(account);
    return account;
  }

  removeAccount(accountId) {
    const index = this.accounts.findIndex(a => a.id === accountId);
    if (index >= 0) {
      this.accounts.splice(index, 1);
      return true;
    }
    return false;
  }

  setAccountEnabled(accountId, enabled) {
    const account = this.accounts.find(a => a.id === accountId);
    if (account) {
      account.enabled = enabled;
      return true;
    }
    return false;
  }

  setAccountWeight(accountId, weight) {
    const account = this.accounts.find(a => a.id === accountId);
    if (account) {
      account.weight = weight;
      return true;
    }
    return false;
  }

  async validateAllAccounts() {
    const results = [];
    for (const account of this.accounts) {
      try {
        // Placeholder validation
        results.push({ id: account.id, valid: true });
      } catch {
        results.push({ id: account.id, valid: false });
      }
    }
    return results;
  }
}
