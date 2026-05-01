import { readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, mkdirSync } from 'fs';
import { PATHS } from '../paths.js';
import { ensureZhipuSession } from '../request/ensure-session.js';

export class MultiAccountManager {
  constructor() {
    this.accounts = [];
    this.currentIndex = 0;
    this.strategy = 'round-robin';
    this.accountsDir = PATHS.accountsDir;
    this.configFile = PATHS.accountsConfigFile;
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
        const sessionPath = `${this.accountsDir}/${file}`;

        let sessionData = null;
        try {
          sessionData = JSON.parse(readFileSync(sessionPath, 'utf-8'));
        } catch {
          sessionData = {};
        }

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
          status: 'unknown',
        };
      });

      this.strategy = config.strategy || 'round-robin';

      console.log(`📂 加载了 ${this.accounts.length} 个账号`);

    } catch (error) {
      console.error('❌ 加载账号失败:', error.message);
    }
  }

  saveConfig() {
    const config = {
      strategy: this.strategy,
      accounts: this.accounts.map(acc => ({
        id: acc.id,
        name: acc.name,
        enabled: acc.enabled,
        weight: acc.weight,
      })),
    };

    if (!existsSync(PATHS.data)) {
      mkdirSync(PATHS.data, { recursive: true });
    }

    writeFileSync(this.configFile, JSON.stringify(config, null, 2), 'utf-8');
  }

  async addAccount(options = {}) {
    const { name, id } = options;
    const accountId = id || `account-${Date.now()}`;

    console.log(`\n➕ 添加账号: ${name || accountId}`);

    const sessionData = await ensureZhipuSession({ forceRefresh: true });

    if (!existsSync(this.accountsDir)) {
      mkdirSync(this.accountsDir, { recursive: true });
    }

    const sessionPath = `${this.accountsDir}/session-${accountId}.json`;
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
      status: 'active',
    };

    this.accounts.push(account);
    this.saveConfig();

    console.log(`✅ 账号已添加: ${account.name} (${account.id})`);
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

    console.log(`✅ 账号已删除: ${account.name}`);
  }

  setAccountEnabled(accountId, enabled) {
    const account = this.accounts.find(a => a.id === accountId);
    if (!account) {
      throw new Error(`账号不存在: ${accountId}`);
    }

    account.enabled = enabled;
    this.saveConfig();

    console.log(`✅ 账号 ${account.name} 已${enabled ? '启用' : '禁用'}`);
  }

  setAccountWeight(accountId, weight) {
    const account = this.accounts.find(a => a.id === accountId);
    if (!account) {
      throw new Error(`账号不存在: ${accountId}`);
    }

    account.weight = weight;
    this.saveConfig();

    console.log(`✅ 账号 ${account.name} 权重设置为 ${weight}`);
  }

  async validateAllAccounts() {
    console.log('🔍 验证所有账号...\n');

    for (const account of this.accounts) {
      if (!account.enabled) {
        console.log(`⏭️  跳过禁用的账号: ${account.name}`);
        continue;
      }

      try {
        const session = JSON.parse(readFileSync(account.sessionPath, 'utf-8'));
        const isValid = session && session.cookies && session.cookies.length > 0;
        account.status = isValid ? 'active' : 'expired';

        if (isValid) {
          console.log(`✅ ${account.name}: 有效`);
        } else {
          console.log(`❌ ${account.name}: 已失效`);
        }
      } catch (error) {
        account.status = 'error';
        console.log(`❌ ${account.name}: 验证失败 - ${error.message}`);
      }
    }

    console.log('');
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
      if (!oldest.lastUsed) return acc;
      if (!acc.lastUsed) return oldest;
      return acc.lastUsed < oldest.lastUsed ? acc : oldest;
    });
  }

  getNextAccount() {
    let account;
    switch (this.strategy) {
      case 'round-robin':
        account = this.getNextAccountRoundRobin();
        break;
      case 'weighted':
        account = this.getNextAccountWeighted();
        break;
      case 'least-used':
        account = this.getNextAccountLeastUsed();
        break;
      case 'least-recent':
        account = this.getNextAccountLeastRecent();
        break;
      default:
        account = this.getNextAccountRoundRobin();
    }
    this.useAccount(account);
    return account;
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
        lastUsed: a.lastUsed ? new Date(a.lastUsed).toLocaleString() : 'Never',
      })),
    };
  }

  setStrategy(strategy) {
    const validStrategies = ['round-robin', 'weighted', 'least-used', 'least-recent'];
    if (!validStrategies.includes(strategy)) {
      throw new Error(`无效的策略: ${strategy}. 可用: ${validStrategies.join(', ')}`);
    }

    this.strategy = strategy;
    this.saveConfig();
    console.log(`✅ 负载均衡策略设置为: ${strategy}`);
  }

  listAccounts() {
    if (this.accounts.length === 0) {
      console.log('📭 没有账号');
      return;
    }

    console.log(`\n📋 账号列表 (${this.accounts.length} 个):\n`);

    this.accounts.forEach((account, i) => {
      const status = account.enabled ?
        (account.status === 'active' ? '✅' :
         account.status === 'expired' ? '❌' : '❓') : '⏸️';

      console.log(`${i + 1}. ${status} ${account.name} (${account.id})`);
      console.log(`   状态: ${account.status}`);
      console.log(`   启用: ${account.enabled ? '是' : '否'}`);
      console.log(`   权重: ${account.weight}`);
      console.log(`   请求数: ${account.requestCount}`);
      console.log(`   最后使用: ${account.lastUsed ? new Date(account.lastUsed).toLocaleString() : '从未'}`);
      console.log('');
    });

    console.log(`负载均衡策略: ${this.strategy}`);
    console.log('');
  }
}
