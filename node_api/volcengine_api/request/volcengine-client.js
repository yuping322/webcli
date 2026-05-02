import { ensureAuth } from '../../common_auth/auto-login.js';
import { SecureHttpClient } from '../../common/http-security.js';
import { createProxyFetch, proxyFetch } from './proxy-fetch.js';
import { chromium } from 'playwright';

const BASE = 'https://console.volcengine.com';
const ARK_BASE = BASE + '/ark/region:ark+cn-beijing';
const CHAT_API_BASE = 'https://ml-platform-api.console.volcengine.com/ark/bff/api/cn-beijing/2024';

export class VolcengineClient {
  constructor(options = {}) {
    this._auth = null;
    this.sessionId = options.sessionId || null;
    this.model = options.model || process.env.DEFAULT_MODEL || 'doubao-seed-2-0-pro-260215';

    this.secureClient = new SecureHttpClient({
      baseUrl: ARK_BASE,
      maxRequestsPerMinute: 10,
      sessionValidator: async () => {
        const c = this.getCookieHeader();
        return c && c.length > 0;
      }
    });
  }

  async _ensureAuth() {
    if (!this._auth) {
      this._auth = await ensureAuth('volcengine');
    }
    return this._auth;
  }

  getCookieHeader() {
    if (this._auth?.cookieHeader) return this._auth.cookieHeader;
    return '';
  }

  getHeaders(extraHeaders = {}) {
    const cookieHeader = this.getCookieHeader();
    const headers = {
      'content-type': 'application/json',
      'origin': BASE,
      'referer': BASE + '/',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'zh',
      'sec-ch-ua': '"Chromium";v="147", "Not.A/Brand";v="8"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"',
      ...extraHeaders
    };
    if (cookieHeader) {
      headers['cookie'] = cookieHeader;
    }
    return headers;
  }

  async getSecurityTokens() {
    // 使用 Playwright 获取浏览器生成的安全令牌
    const cookieHeader = this.getCookieHeader();
    if (!cookieHeader) {
      throw new Error('No cookies available for token generation');
    }

    console.log('[DEBUG] Launching browser to get security tokens...');

    const browser = await chromium.launch({
      headless: true,
      args: [
        '--disable-blink-features=AutomationControlled',
        process.env.HTTP_PROXY || process.env.HTTPS_PROXY ? `--proxy-server=${process.env.HTTP_PROXY || process.env.HTTPS_PROXY}` : ''
      ].filter(Boolean)
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
    });

    // 设置 cookies
    const cookies = cookieHeader.split('; ').map(c => {
      const [name, value] = c.split('=');
      return { name, value, domain: '.volcengine.com', path: '/' };
    });
    await context.addCookies(cookies);

    const page = await context.newPage();

    try {
      await page.goto(ARK_BASE + '/experience/chat', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(3000);

      // 从页面提取 CSRF token
      const csrfToken = await page.evaluate(() => {
        // 尝试从响应头获取
        const metaCsrf = document.querySelector('meta[name="x-csrf-token"]');
        if (metaCsrf) return metaCsrf.content;

        // 尝试从 localStorage 获取
        try {
          const stored = localStorage.getItem('csrf_token') || localStorage.getItem('x-csrf-token');
          if (stored) return stored;
        } catch (e) {}

        // 尝试从全局变量获取
        if (typeof window !== 'undefined' && window.__INITIAL_STATE__) {
          return window.__INITIAL_STATE__.csrfToken || '';
        }

        return '';
      });

      // 获取 x-need-token 从响应头
      const response = await page.goto(ARK_BASE + '/experience/chat', { waitUntil: 'domcontentloaded' });
      const needToken = response.headers()['x-need-token'] || '';

      console.log('[DEBUG] Extracted CSRF token:', csrfToken || needToken || 'using default');

      return {
        'x-csrf-token': csrfToken || needToken || 'bd04f42122c7191531fb32e7faaa2b61',
        'x-ark-verify-fp': 'verify_' + Math.random().toString(36).substring(2, 15) + '_' + Math.random().toString(36).substring(2, 8),
        'x-web-id': 'U2FsdGVkX18lhsCsSUgiatg1i0iZihjrgCb6z0+uDc5iJEcyMh/zizp4GCmHmPs2'
      };
    } finally {
      await browser.close();
    }
  }

  async ensureAuthenticated() {
    await this._ensureAuth();
  }

  async createSession() {
    const hdrs = this.getHeaders();
    try {
      const res = await proxyFetch(ARK_BASE + '/experience/api/chat/session/create', {
        method: 'POST',
        headers: hdrs,
        body: '{}'
      });
      const data = await res.json();
      if (data.data?.chat_session) {
        this.sessionId = data.data.chat_session.id;
        return this.sessionId;
      }
    } catch (e) {
      console.error('[Session] create failed:', e.message);
    }
    return this.sessionId;
  }

  async sendMessage(options = {}) {
    const {
      message,
      model = this.model,
      stream = false,
      conversationId = null
    } = options;

    if (!message) {
      throw new Error('Message is required');
    }

    await this.ensureAuthenticated();

    console.log(`sending to volcengine (model=${model})...`);

    // 使用 Playwright 混合方案：浏览器中发送 API 请求
    const cookieHeader = this.getCookieHeader();
    if (!cookieHeader) {
      throw new Error('No cookies available');
    }

    console.log('[DEBUG] Launching browser for hybrid API call...');

    const browser = await chromium.launch({
      headless: true,
      args: [
        '--disable-blink-features=AutomationControlled',
        process.env.HTTP_PROXY || process.env.HTTPS_PROXY ? `--proxy-server=${process.env.HTTP_PROXY || process.env.HTTPS_PROXY}` : ''
      ].filter(Boolean)
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
    });

    // 设置 cookies
    const cookies = cookieHeader.split('; ').map(c => {
      const [name, value] = c.split('=');
      return { name, value, domain: '.volcengine.com', path: '/' };
    });
    await context.addCookies(cookies);

    const page = await context.newPage();

    try {
      await page.goto(ARK_BASE + '/experience/chat', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);

      // 使用浏览器自动化发送消息，绕过 CSRF
      console.log('[DEBUG] Using browser automation to send message...');

      const inputSelectors = [
        'textarea',
        '[contenteditable="true"]',
        'input[type="text"]',
        'input[placeholder*="输入"]',
        'input[placeholder*="请输入"]',
        '[class*="input"]',
        '[class*="textarea"]'
      ];

      let inputElement = null;
      for (const selector of inputSelectors) {
        try {
          inputElement = await page.waitForSelector(selector, { timeout: 5000, state: 'visible' });
          if (inputElement) {
            console.log(`[DEBUG] Found input: ${selector}`);
            break;
          }
        } catch { }
      }

      if (!inputElement) {
        throw new Error('Input element not found on chat page');
      }

      await inputElement.click();
      await page.waitForTimeout(300);
      await inputElement.focus();

      const isContentEditable = await inputElement.getAttribute('contenteditable');
      if (isContentEditable === 'true') {
        await page.keyboard.type(message, { delay: 10 });
      } else {
        await inputElement.fill(message);
      }

      await page.waitForTimeout(500);

      // Try clicking send button, fallback to Enter
      const sendSelectors = [
        'button[type="submit"]',
        'button:has-text("发送")',
        'button:has-text("Submit")',
        '[class*="send"]',
        '[class*="submit"]'
      ];

      let sent = false;
      for (const selector of sendSelectors) {
        try {
          const btn = await page.locator(selector).first();
          if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
            await btn.click();
            sent = true;
            console.log(`[DEBUG] Clicked send: ${selector}`);
            break;
          }
        } catch { }
      }
      if (!sent) {
        await page.keyboard.press('Enter');
        console.log('[DEBUG] Pressed Enter to send');
      }

      // Wait for response
      console.log('[DEBUG] Waiting for response...');
      await page.waitForTimeout(3000);

      // Wait for stop button to disappear (indicates response done)
      try {
        await page.waitForSelector('[class*="stop"]', { timeout: 120000, state: 'hidden' });
      } catch { }
      await page.waitForTimeout(2000);

      // Extract response text from DOM
      let content = '';
      const responseSelectors = [
        '[class*="message"]',
        '[class*="response"]',
        '[class*="content"]',
        'div[class*="markdown"]',
        'pre',
        '[class*="bubble"]'
      ];

      for (const selector of responseSelectors) {
        const elements = await page.locator(selector).all();
        for (const el of elements) {
          try {
            const text = await el.innerText();
            if (text && text.length > 10 && !text.includes(message.substring(0, 30))) {
              content = text;
              break;
            }
          } catch { }
        }
        if (content) break;
      }

      if (!content) {
        const html = await page.content();
        const preMatch = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
        if (preMatch) {
          content = preMatch[1].replace(/<[^>]+>/g, '').trim();
        }
      }

      console.log(`[DEBUG] Extracted content length: ${content.length}`);

      return {
        content,
        messageId: 'msg-' + Date.now(),
        model,
        conversationId: conversationId || this.sessionId
      };
    } finally {
      await browser.close();
    }
  }

  async getConversations(options = {}) {
    const { offset = 0, limit = 20 } = options;
    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    const url = `${ARK_BASE}/experience/api/chat/sessions?offset=${offset}&limit=${limit}`;
    const res = await proxyFetch(url, {
      method: 'GET',
      headers: hdrs
    });
    const text = await res.text();
    const data = JSON.parse(text);

    return {
      items: data.data?.sessions || data.sessions || [],
      total: data.data?.total || data.total || 0,
      limit,
      offset
    };
  }

  async getConversation(conversationId) {
    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    try {
      const res = await proxyFetch(ARK_BASE + `/experience/api/chat/session/${conversationId}`, {
        method: 'GET',
        headers: hdrs
      });
      return await res.json();
    } catch (error) {
      console.error('failed to get conversation:', error.message);
      throw error;
    }
  }

  async deleteConversation(conversationId) {
    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    try {
      await proxyFetch(ARK_BASE + `/experience/api/chat/session/${conversationId}`, {
        method: 'DELETE',
        headers: hdrs
      });
      return { success: true, conversationId };
    } catch (error) {
      console.error('failed to delete conversation:', error.message);
      throw error;
    }
  }

  async getAccountInfo() {
    const auth = await this._ensureAuth();
    return {
      user: auth.user || 'unknown',
      cookieCount: auth.cookies?.length || 0
    };
  }

  async getModels() {
    return [
      { slug: 'doubao-seed-2-0-pro-260215', title: 'Doubao Seed 2.0 Pro', description: 'Latest Doubao Seed model with strong reasoning', max_tokens: 128000 },
      { slug: 'doubao-1-5-pro-256225', title: 'Doubao 1.5 Pro', description: 'High-performance model for complex tasks', max_tokens: 128000 },
      { slug: 'doubao-1-5-lite-32k-250115', title: 'Doubao 1.5 Lite 32K', description: 'Lightweight model for simple tasks', max_tokens: 32000 }
    ];
  }

  generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }
}
