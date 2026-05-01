import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import { PATHS } from '../paths.js';

export class MultiAccountManager {
  constructor() {
    this.accounts = [];
    this.currentIndex = 0;
    this.accountsDir = join(PATHS.data, 'accounts');
    this.configFile = join(PATHS.data, 'accounts-config.json');
    this.strategy = 'round-robin';
    this.loadAccounts();
  }

  loadAccounts() {
    if (!existsSync(this.accountsDir)) {
      return;
    }

    try {
      let config = { accounts: [], strategy: 'round-robin' };
      if (existsSync(this.configFile)) {
        config = JSON.parse(readFileSync(this.configFile, 'utf-8'));
      }

      const files = readdirSync(this.accountsDir)
        .filter(f => f.endsWith('.json') && f.startsWith('session-'));

      this.accounts = files.map(file => {
        const accountId = file.replace('session-', '').replace('.json', '');
        const sessionPath = join(this.accountsDir, file);
        const sessionData = JSON.parse(readFileSync(sessionPath, 'utf-8'));

        const accountConfig = config.accounts.find(a => a.id === accountId) || {};

        return {
          id: accountId,
          name: accountConfig.name || accountId,
          sessionPath,
          sessionData,
          enabled: accountConfig.enabled !== false,
          weight: accountConfig.weight || 1,
          requestCount: 0,
          lastUsed: null,
          status: 'unknown'
        };
      });

      this.strategy = config.strategy || 'round-robin';

    } catch (error) {
      console.error('❌ 加载账号失败:', error.message);
    }
  }

  saveConfig() {
    if (!existsSync(PATHS.data)) {
      mkdirSync(PATHS.data, { recursive: true });
    }

    const config = {
      strategy: this.strategy,
      accounts: this.accounts.map(acc => ({
        id: acc.id,
        name: acc.name,
        enabled: acc.enabled,
        weight: acc.weight
      }))
    };

    writeFileSync(this.configFile, JSON.stringify(config, null, 2), 'utf-8');
  }

  async addAccount(options = {}) {
    const { name, id } = options;
    const accountId = id || `account-${Date.now()}`;

    const { ensureDoubaoSession } = await import('../request/ensure-session.js');
    const sessionData = await ensureDoubaoSession({ forceRefresh: true });

    if (!existsSync(this.accountsDir)) {
      mkdirSync(this.accountsDir, { recursive: true });
    }

    const sessionPath = join(this.accountsDir, `session-${accountId}.json`);
    writeFileSync(sessionPath, JSON.stringify(sessionData, null, 2), 'utf-8');

    const account = {
      id: accountId,
      name: name || accountId,
      sessionPath,
      sessionData,
      enabled: true,
      weight: 1,
      requestCount: 0,
      lastUsed: null,
      status: 'active'
    };

    this.accounts.push(account);
    this.saveConfig();

    return account;
  }

  removeAccount(accountId) {
    const index = this.accounts.findIndex(a => a.id === accountId);
    if (index === -1) {
      throw new Error(`账号不存在: ${accountId}`);
    }

    const account = this.accounts[index];

    if (existsSync(account.sessionPath)) {
      unlinkSync(account.sessionPath);
    }

    this.accounts.splice(index, 1);
    this.saveConfig();
  }

  setAccountEnabled(accountId, enabled) {
    const account = this.accounts.find(a => a.id === accountId);
    if (!account) {
      throw new Error(`账号不存在: ${accountId}`);
    }

    account.enabled = enabled;
    this.saveConfig();
  }

  setAccountWeight(accountId, weight) {
    const account = this.accounts.find(a => a.id === accountId);
    if (!account) {
      throw new Error(`账号不存在: ${accountId}`);
    }

    account.weight = weight;
    this.saveConfig();
  }

  async validateAllAccounts() {
    const { loadDoubaoSession } = await import('../request/ensure-session.js');

    for (const account of this.accounts) {
      if (!account.enabled) continue;

      try {
        const session = loadDoubaoSession();
        account.status = session && session.cookies && session.cookies.length > 0 ? 'active' : 'expired';
      } catch (error) {
        account.status = 'error';
      }
    }
  }

  getNextAccountRoundRobin() {
    const enabledAccounts = this.accounts.filter(a => a.enabled && a.status !== 'expired');

    if (enabledAccounts.length === 0) {
      throw new Error('没有可用的账号');
    }

    const account = enabledAccounts[this.currentIndex % enabledAccounts.length];
    this.currentIndex++;
    return account;
  }

  getNextAccountWeighted() {
    const enabledAccounts = this.accounts.filter(a => a.enabled && a.status !== 'expired');

    if (enabledAccounts.length === 0) {
      throw new Error('没有可用的账号');
    }

    const totalWeight = enabledAccounts.reduce((sum, acc) => sum + acc.weight, 0);

    let random = Math.random() * totalWeight;
    for (const account of enabledAccounts) {
      random -= account.weight;
      if (random <= 0) {
        return account;
      }
    }

    return enabledAccounts[0];
  }

  getNextAccountLeastUsed() {
    const enabledAccounts = this.accounts.filter(a => a.enabled && a.status !== 'expired');

    if (enabledAccounts.length === 0) {
      throw new Error('没有可用的账号');
    }

    return enabledAccounts.reduce((min, acc) =>
      acc.requestCount < min.requestCount ? acc : min
    );
  }

  getNextAccountLeastRecent() {
    const enabledAccounts = this.accounts.filter(a => a.enabled && a.status !== 'expired');

    if (enabledAccounts.length === 0) {
      throw new Error('没有可用的账号');
    }

    return enabledAccounts.reduce((oldest, acc) => {
      if (!acc.lastUsed) return acc;
      if (!oldest.lastUsed) return oldest;
      return acc.lastUsed < oldest.lastUsed ? acc : oldest;
    });
  }

  getNextAccount() {
    switch (this.strategy) {
      case 'round-robin':
        return this.getNextAccountRoundRobin();
      case 'weighted':
        return this.getNextAccountWeighted();
      case 'least-used':
        return this.getNextAccountLeastUsed();
      case 'least-recent':
        return this.getNextAccountLeastRecent();
      default:
        return this.getNextAccountRoundRobin();
    }
  }

  useAccount(account) {
    account.requestCount++;
    account.lastUsed = Date.now();
  }

  getStats() {
    const total = this.accounts.length;
    const enabled = this.accounts.filter(a => a.enabled).length;
    const active = this.accounts.filter(a => a.status === 'active').length;
    const expired = this.accounts.filter(a => a.status === 'expired').length;
    const totalRequests = this.accounts.reduce((sum, a) => sum + a.requestCount, 0);

    return {
      total,
      enabled,
      active,
      expired,
      totalRequests,
      strategy: this.strategy,
      accounts: this.accounts.map(a => ({
        id: a.id,
        name: a.name,
        enabled: a.enabled,
        status: a.status,
        weight: a.weight,
        requestCount: a.requestCount,
        lastUsed: a.lastUsed ? new Date(a.lastUsed).toLocaleString() : 'Never'
      }))
    };
  }

  setStrategy(strategy) {
    const validStrategies = ['round-robin', 'weighted', 'least-used', 'least-recent'];
    if (!validStrategies.includes(strategy)) {
      throw new Error(`无效的策略: ${strategy}. 可用: ${validStrategies.join(', ')}`);
    }

    this.strategy = strategy;
    this.saveConfig();
  }
}
