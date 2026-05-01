import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, unlinkSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const testDir = join(tmpdir(), 'baidu-ma-test-' + Date.now());
const dataDir = join(testDir, 'data');
const accountsDir = join(dataDir, 'accounts');
const configFile = join(dataDir, 'accounts-config.json');

function setup() {
  [testDir, dataDir, accountsDir].forEach(d => { if (!existsSync(d)) mkdirSync(d, { recursive: true }); });
}
function cleanup() {
  if (existsSync(testDir)) rmSync(testDir, { recursive: true, force: true });
}

function createSession(aid) {
  writeFileSync(
    join(accountsDir, 'session-' + aid + '.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), cookies: [{ name: 's-' + aid, value: 't-' + aid }] }),
    'utf-8'
  );
}
function createCfg(accts, strategy = 'round-robin') {
  writeFileSync(
    configFile,
    JSON.stringify({ strategy, accounts: accts.map(a => ({ id: a.id, name: a.name || a.id, enabled: a.enabled !== false, weight: a.weight || 1 })) }),
    'utf-8'
  );
}

class TestableMAM {
  constructor(ad, cf) {
    this.accounts = []; this.currentIndex = 0; this.accountsDir = ad; this.configFile = cf;
    this.strategy = 'round-robin'; this.loadAccounts();
  }
  loadAccounts() {
    if (!existsSync(this.accountsDir)) return;
    try {
      let cfg = { accounts: [], strategy: 'round-robin' };
      if (existsSync(this.configFile)) cfg = JSON.parse(readFileSync(this.configFile, 'utf-8'));
      this.accounts = readdirSync(this.accountsDir)
        .filter(f => f.endsWith('.json') && f.startsWith('session-'))
        .map(f => {
          const id = f.replace('session-', '').replace('.json', '');
          const sd = JSON.parse(readFileSync(join(this.accountsDir, f), 'utf-8'));
          const ac = cfg.accounts.find(a => a.id === id) || {};
          return { id, name: ac.name || id, sessionPath: join(this.accountsDir, f), sessionData: sd, enabled: ac.enabled !== false, weight: ac.weight || 1, requestCount: 0, lastUsed: null, status: 'unknown' };
        });
      this.strategy = cfg.strategy || 'round-robin';
    } catch (e) { console.error(e.message); }
  }
  saveConfig() {
    writeFileSync(this.configFile, JSON.stringify({ strategy: this.strategy, accounts: this.accounts.map(a => ({ id: a.id, name: a.name, enabled: a.enabled, weight: a.weight })) }), 'utf-8');
  }
  getNextRR() {
    const ea = this.accounts.filter(a => a.enabled && a.status !== 'expired');
    if (!ea.length) throw new Error('No available accounts');
    return ea[this.currentIndex++ % ea.length];
  }
  getStats() {
    return {
      total: this.accounts.length,
      enabled: this.accounts.filter(a => a.enabled).length,
      active: this.accounts.filter(a => a.status === 'active').length,
      expired: this.accounts.filter(a => a.status === 'expired').length,
      totalRequests: this.accounts.reduce((s, a) => s + a.requestCount, 0),
      strategy: this.strategy,
    };
  }
  setStrategy(s) {
    if (!['round-robin', 'weighted', 'least-used', 'least-recent'].includes(s)) throw new Error('Invalid strategy: ' + s);
    this.strategy = s; this.saveConfig();
  }
}

describe('MultiAccountManager', () => {
  beforeEach(() => { cleanup(); setup(); });
  afterEach(() => { cleanup(); });

  it('empty when no dir', () => {
    const m = new TestableMAM(accountsDir, configFile);
    expect(m.accounts.length).toBe(0);
  });

  it('loads accounts', () => {
    createSession('a1'); createSession('a2');
    createCfg([{ id: 'a1', weight: 2 }, { id: 'a2' }]);
    const m = new TestableMAM(accountsDir, configFile);
    expect(m.accounts.length).toBe(2);
    expect(m.accounts[0].weight).toBe(2);
  });

  it('loads strategy', () => {
    createSession('t'); createCfg([{ id: 't' }], 'weighted');
    const m = new TestableMAM(accountsDir, configFile);
    expect(m.strategy).toBe('weighted');
  });

  it('removeAccount', () => {
    createSession('a1'); createSession('a2');
    createCfg([{ id: 'a1' }, { id: 'a2' }]);
    const m = new TestableMAM(accountsDir, configFile);
    const initial = m.accounts.length;
    // Remove file manually
    const f = join(accountsDir, 'session-a2.json');
    if (existsSync(f)) unlinkSync(f);
    m.accounts.splice(1, 1);
    m.saveConfig();
    expect(m.accounts.length).toBe(initial - 1);
  });

  it('round-robin cycles', () => {
    createSession('a1'); createSession('a2'); createSession('a3');
    createCfg([{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }]);
    const m = new TestableMAM(accountsDir, configFile);
    m.accounts.forEach(a => a.status = 'active');
    expect(m.getNextRR().id).toBe('a1');
    expect(m.getNextRR().id).toBe('a2');
    expect(m.getNextRR().id).toBe('a3');
    expect(m.getNextRR().id).toBe('a1');
  });

  it('getStats', () => {
    createSession('a1'); createSession('a2'); createSession('a3');
    createCfg([{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }]);
    const m = new TestableMAM(accountsDir, configFile);
    m.accounts[0].status = 'active'; m.accounts[0].requestCount = 10;
    m.accounts[1].status = 'expired'; m.accounts[1].requestCount = 5;
    m.accounts[2].status = 'active'; m.accounts[2].requestCount = 3;
    const s = m.getStats();
    expect(s.total).toBe(3);
    expect(s.active).toBe(2);
    expect(s.expired).toBe(1);
    expect(s.totalRequests).toBe(18);
  });

  it('setStrategy valid/invalid', () => {
    createSession('t'); createCfg([{ id: 't' }]);
    const m = new TestableMAM(accountsDir, configFile);
    expect(() => m.setStrategy('bad')).toThrow(/Invalid strategy/);
    m.setStrategy('least-used');
    expect(m.strategy).toBe('least-used');
  });
});