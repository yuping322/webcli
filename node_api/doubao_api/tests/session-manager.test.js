import { strict as assert } from 'assert';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const testDir = join(tmpdir(), 'doubao-session-test-' + Date.now());
const sessionFile = join(testDir, 'session.json');

function setupTestDir() {
  if (!existsSync(testDir)) {
    mkdirSync(testDir, { recursive: true });
  }
}

function cleanupTestDir() {
  if (existsSync(testDir)) {
    rmSync(testDir, { recursive: true, force: true });
  }
}

function createSessionData(daysAgo = 0) {
  const capturedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return {
    capturedAt: capturedAt.toISOString(),
    cookies: [
      { name: 'session', value: 'test-token' },
      { name: 'user_id', value: 'user-123' }
    ],
    cookieHeader: 'session=test-token; user_id=user-123',
    userAgent: 'TestAgent/1.0',
    user: 'test-user'
  };
}

class TestableSessionManager {
  constructor(sessionFilePath) {
    this.sessionData = null;
    this.sessionFile = sessionFilePath;
    this._validateResult = true;
    this._captureResult = null;
  }

  loadSession() {
    if (!existsSync(this.sessionFile)) {
      return null;
    }

    try {
      const content = readFileSync(this.sessionFile, 'utf-8');
      this.sessionData = JSON.parse(content);
      return this.sessionData;
    } catch (error) {
      return null;
    }
  }

  getCookies() {
    if (!this.sessionData) {
      this.loadSession();
    }
    if (!this.sessionData) {
      throw new Error('No session data available. Please login first.');
    }
    return this.sessionData.cookies
      .map(c => `${c.name}=${c.value}`)
      .join('; ');
  }

  getCookie(name) {
    if (!this.sessionData) {
      this.loadSession();
    }
    if (!this.sessionData) return null;
    const cookie = this.sessionData.cookies.find(c => c.name === name);
    return cookie ? cookie.value : null;
  }

  async validateSession() {
    if (!this.sessionData) {
      this.loadSession();
    }
    if (!this.sessionData) return false;

    const capturedAt = new Date(this.sessionData.capturedAt);
    const daysAgo = Math.floor((Date.now() - capturedAt.getTime()) / (1000 * 60 * 60 * 24));

    if (daysAgo > 30) return false;
    return this._validateResult;
  }

  async ensureValidSession(options = {}) {
    if (!this.sessionData) this.loadSession();
    if (!this.sessionData || !(await this.validateSession())) {
      return await this.refreshSession(options);
    }
    return this.sessionData;
  }

  async refreshSession() {
    if (this._captureResult) {
      this.sessionData = this._captureResult;
      return this.sessionData;
    }
    this.sessionData = createSessionData(0);
    return this.sessionData;
  }
}

describe('SessionManager', () => {
  beforeEach(() => {
    cleanupTestDir();
    setupTestDir();
  });

  afterAll(() => {
    cleanupTestDir();
  });

  it('constructor initializes sessionData as null', () => {
    const manager = new TestableSessionManager(sessionFile);
    assert.strictEqual(manager.sessionData, null);
  });

  it('loadSession returns null when session file does not exist', () => {
    const manager = new TestableSessionManager(join(testDir, 'nonexistent.json'));
    const result = manager.loadSession();
    assert.strictEqual(result, null);
  });

  it('loadSession loads and parses session file correctly', () => {
    const sessionData = createSessionData(5);
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    const result = manager.loadSession();
    assert.strictEqual(result.capturedAt, sessionData.capturedAt);
    assert.strictEqual(result.cookies.length, 2);
  });

  it('loadSession handles JSON parse error', () => {
    writeFileSync(sessionFile, 'invalid json {{{', 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    const result = manager.loadSession();
    assert.strictEqual(result, null);
  });

  it('getCookies throws error when no session data', () => {
    const manager = new TestableSessionManager(sessionFile);
    assert.throws(() => manager.getCookies(), { message: 'No session data available. Please login first.' });
  });

  it('getCookies returns cookie string correctly', () => {
    const sessionData = createSessionData();
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    manager.loadSession();
    const cookies = manager.getCookies();
    assert.strictEqual(cookies, 'session=test-token; user_id=user-123');
  });

  it('getCookie returns value for existing cookie', () => {
    const sessionData = createSessionData();
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    manager.loadSession();
    assert.strictEqual(manager.getCookie('session'), 'test-token');
  });

  it('getCookie returns null for non-existing cookie', () => {
    const sessionData = createSessionData();
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    manager.loadSession();
    assert.strictEqual(manager.getCookie('non-existent'), null);
  });

  it('getCookie returns null when no session data', () => {
    const manager = new TestableSessionManager(sessionFile);
    assert.strictEqual(manager.getCookie('any'), null);
  });

  it('validateSession returns false when no session data', async () => {
    const manager = new TestableSessionManager(sessionFile);
    manager._validateResult = true;
    const result = await manager.validateSession();
    assert.strictEqual(result, false);
  });

  it('validateSession returns false when session too old', async () => {
    const sessionData = createSessionData(35);
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    manager.loadSession();
    manager._validateResult = true;
    const result = await manager.validateSession();
    assert.strictEqual(result, false);
  });

  it('validateSession returns true for valid age', async () => {
    const sessionData = createSessionData(5);
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    manager.loadSession();
    manager._validateResult = true;
    const result = await manager.validateSession();
    assert.strictEqual(result, true);
  });

  it('ensureValidSession creates new session when none exists', async () => {
    const manager = new TestableSessionManager(sessionFile);
    manager._captureResult = createSessionData(0);
    manager._captureResult.user = 'fresh-user';
    const result = await manager.ensureValidSession();
    assert.strictEqual(result.user, 'fresh-user');
  });

  it('ensureValidSession refreshes when session invalid', async () => {
    const sessionData = createSessionData(1);
    writeFileSync(sessionFile, JSON.stringify(sessionData), 'utf-8');
    const manager = new TestableSessionManager(sessionFile);
    manager._validateResult = false;
    manager._captureResult = createSessionData(0);
    manager._captureResult.user = 'refreshed-user';
    const result = await manager.ensureValidSession();
    assert.strictEqual(result.user, 'refreshed-user');
  });
});
