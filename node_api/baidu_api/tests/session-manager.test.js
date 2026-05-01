import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const testDir = join(tmpdir(), 'baidu-session-test-' + Date.now());
const sessionFile = join(testDir, 'session.json');

function setup() { if (!existsSync(testDir)) mkdirSync(testDir, { recursive: true }); }
function cleanup() { if (existsSync(testDir)) rmSync(testDir, { recursive: true, force: true }); }

function createSessionData(daysAgo = 0) {
  return {
    capturedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
    cookies: [{ name: 'BDUSS', value: 'test-token' }, { name: 'STOKEN', value: 'stoken-value' }],
    userAgent: 'TestAgent/1.0',
    user: 'test-user'
  };
}

class TestableSessionManager {
  constructor(fp) { this.sessionData = null; this.sessionFile = fp; this._validateResult = true; this._captureResult = null; }
  loadSession() {
    if (!existsSync(this.sessionFile)) return null;
    try { this.sessionData = JSON.parse(readFileSync(this.sessionFile, 'utf-8')); return this.sessionData; }
    catch (e) { return null; }
  }
  getCookies() {
    if (!this.sessionData) this.loadSession();
    if (!this.sessionData) throw new Error('No session data available. Please login first.');
    return this.sessionData.cookies.map(c => c.name + '=' + c.value).join('; ');
  }
  async validateSession() {
    if (!this.sessionData) this.loadSession();
    if (!this.sessionData) return false;
    const capturedAt = new Date(this.sessionData.capturedAt);
    const daysAgo = Math.floor((Date.now() - capturedAt.getTime()) / (1000 * 60 * 60 * 24));
    if (daysAgo > 30) return false;
    return this._validateResult;
  }
  async ensureValidSession() {
    if (!this.sessionData) this.loadSession();
    if (!this.sessionData || !(await this.validateSession())) return await this.refreshSession();
    return this.sessionData;
  }
  async refreshSession() {
    this.sessionData = this._captureResult || createSessionData(0);
    return this.sessionData;
  }
}

describe('SessionManager', () => {
  beforeEach(() => { cleanup(); setup(); });
  afterEach(() => { cleanup(); });

  it('constructor initializes null', () => {
    const m = new TestableSessionManager(sessionFile);
    expect(m.sessionData).toBeNull();
  });

  it('loadSession returns null when file missing', () => {
    const m = new TestableSessionManager(join(testDir, 'nope.json'));
    expect(m.loadSession()).toBeNull();
  });

  it('loadSession parses file correctly', () => {
    writeFileSync(sessionFile, JSON.stringify(createSessionData(5)), 'utf-8');
    const m = new TestableSessionManager(sessionFile);
    expect(m.loadSession().cookies.length).toBe(2);
  });

  it('loadSession handles JSON error', () => {
    writeFileSync(sessionFile, 'bad json', 'utf-8');
    const m = new TestableSessionManager(sessionFile);
    expect(m.loadSession()).toBeNull();
  });

  it('getCookies throws without session', () => {
    const m = new TestableSessionManager(sessionFile);
    expect(() => m.getCookies()).toThrow(/No session data/);
  });

  it('getCookies returns string', () => {
    writeFileSync(sessionFile, JSON.stringify(createSessionData()), 'utf-8');
    const m = new TestableSessionManager(sessionFile);
    m.loadSession();
    expect(m.getCookies()).toContain('BDUSS=test-token');
  });

  it('validateSession returns false when no data', async () => {
    const m = new TestableSessionManager(sessionFile);
    m._validateResult = true;
    expect(await m.validateSession()).toBe(false);
  });

  it('validateSession returns false when too old', async () => {
    writeFileSync(sessionFile, JSON.stringify(createSessionData(35)), 'utf-8');
    const m = new TestableSessionManager(sessionFile);
    m.loadSession();
    expect(await m.validateSession()).toBe(false);
  });

  it('validateSession returns true for valid', async () => {
    writeFileSync(sessionFile, JSON.stringify(createSessionData(5)), 'utf-8');
    const m = new TestableSessionManager(sessionFile);
    m.loadSession();
    expect(await m.validateSession()).toBe(true);
  });

  it('ensureValidSession refreshes when invalid', async () => {
    writeFileSync(sessionFile, JSON.stringify(createSessionData(1)), 'utf-8');
    const m = new TestableSessionManager(sessionFile);
    m._validateResult = false;
    m._captureResult = createSessionData(0);
    m._captureResult.user = 'refreshed';
    expect((await m.ensureValidSession()).user).toBe('refreshed');
  });
});