import { readFileSync, existsSync } from 'fs';
import { PATHS } from '../paths.js';
import { ensureChatGPTSession, loadChatGPTSession } from '../request/ensure-session.js';

export class SessionManager {
  constructor() {
    this.sessionData = null;
  }

  loadSession() {
    if (!existsSync(PATHS.sessionFile)) {
      console.log('⚠️  未找到 session 文件，将自动登录...');
      return null;
    }

    try {
      const content = readFileSync(PATHS.sessionFile, 'utf-8');
      this.sessionData = JSON.parse(content);
      
      const capturedAt = this.sessionData.capturedAt || this.sessionData.timestamp;
      if (capturedAt) {
        const daysAgo = Math.floor((Date.now() - new Date(capturedAt).getTime()) / (1000 * 60 * 60 * 24));
        console.log(`📂 加载 session (${daysAgo} 天前)`);
      }
      
      return this.sessionData;
    } catch (error) {
      console.error('❌ 加载 session 失败:', error.message);
      return null;
    }
  }

  getCookies() {
    if (!this.sessionData?.cookies) {
      throw new Error('No session data available. Please login first.');
    }
    return this.sessionData.cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ');
  }

  getCookie(name) {
    if (!this.sessionData?.cookies) return null;
    const cookie = this.sessionData.cookies.find(c => c.name === name);
    return cookie ? cookie.value : null;
  }

  getAuthCookies() {
    return {
      sessionToken: this.getCookie('__Secure-next-auth.session-token'),
      callbackUrl: this.getCookie('__Secure-next-auth.callback-url'),
      cfuvid: this.getCookie('_cfuvid'),
      cfClearance: this.getCookie('cf_clearance')
    };
  }

  async validateSession() {
    const existing = loadChatGPTSession();
    return !!existing;
  }

  async refreshSession(options = {}) {
    console.log('🔄 刷新 session...');
    const auth = await ensureChatGPTSession({ forceRefresh: true });
    this.sessionData = auth.cookies ? {
      cookies: auth.cookies,
      timestamp: Date.now(),
      capturedAt: new Date().toISOString(),
      user: auth.user || 'chatgpt-user'
    } : null;
    return this.sessionData;
  }

  async ensureValidSession(options = {}) {
    this.loadSession();
    if (!this.sessionData) {
      console.log('🔐 首次使用，自动登录...');
      return await this.refreshSession(options);
    }

    const isValid = await this.validateSession();
    if (!isValid) {
      console.log('🔄 Session 已失效，自动重新登录...');
      return await this.refreshSession(options);
    }

    return this.sessionData;
  }

  getUserAgent() {
    return this.sessionData?.userAgent || 
           'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  }
}
