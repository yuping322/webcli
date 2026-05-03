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
    this._securityTokens = null;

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
      'x-csrf-token': this._securityTokens?.['x-csrf-token'] || 'bd04f42122c7191531fb32e7faaa2b61',
      'x-ark-verify-fp': this._securityTokens?.['x-ark-verify-fp'] || 'verify_' + Math.random().toString(36).substring(2, 15) + '_' + Math.random().toString(36).substring(2, 8),
      'x-web-id': this._securityTokens?.['x-web-id'] || 'U2FsdGVkX18lhsCsSUgiatg1i0iZihjrgCb6z0+uDc5iJEcyMh/zizp4GCmHmPs2',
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

    // 设置 cookies - 更健壮的解析，处理值中包含 = 的情况
    const cookies = cookieHeader.split(';').map(c => {
      const trimmed = c.trim();
      const idx = trimmed.indexOf('=');
      if (idx <= 0) return null;
      const name = trimmed.substring(0, idx);
      const value = trimmed.substring(idx + 1);
      return name && value !== undefined ? { name, value, domain: '.volcengine.com', path: '/' } : null;
    }).filter(Boolean);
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

    // 设置 cookies - 更健壮的解析，处理值中包含 = 的情况
    const cookies = cookieHeader.split(';').map(c => {
      const trimmed = c.trim();
      const idx = trimmed.indexOf('=');
      if (idx <= 0) return null;
      const name = trimmed.substring(0, idx);
      const value = trimmed.substring(idx + 1);
      return name && value !== undefined ? { name, value, domain: '.volcengine.com', path: '/' } : null;
    }).filter(Boolean);
    await context.addCookies(cookies);

    const page = await context.newPage();

    try {
      // 拦截 API 请求以获取完整的 URL 和参数
      let capturedRequest = null;
      page.route('**/experience/chat**', async (route, request) => {
        const url = request.url();
        const headers = request.headers();
        const postData = request.postData();

        if (url.includes('ml-platform-api') && postData) {
          capturedRequest = {
            url,
            headers,
            postData
          };
          console.log('[DEBUG] Captured API request');
        }
        route.continue();
      });

      await page.goto(ARK_BASE + '/experience/chat', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(5000);

      // 检测是否被重定向到登录页
      const currentUrl = page.url();
      if (currentUrl.includes('/auth/login') || currentUrl.includes('/signin')) {
        console.warn(`[Session] Browser redirected to login page: ${currentUrl}`);
        console.warn('[Session] Cookies may be expired in browser context. Please run: node run-skill.js login --force');
        throw new Error(`Session expired in browser: redirected to ${currentUrl}. Please run: node run-skill.js login --force`);
      }

      // 等待页面完全加载并执行 JavaScript
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(3000);

      // 从浏览器 context 的 cookies 中提取 csrfToken
      const allCookies = await context.cookies();
      const csrfCookie = allCookies.find(c => c.name === 'csrfToken');

      if (csrfCookie && csrfCookie.value) {
        this._securityTokens = { 'x-csrf-token': csrfCookie.value };
        console.log('[DEBUG] Extracted CSRF token from cookie:', csrfCookie.value.substring(0, 20) + '...');
      } else {
        console.log('[DEBUG] No csrfToken cookie found, using default');
      }

      // 新的 API 请求格式
      const body = {
        ConversationId: conversationId || this.sessionId || '',
        SessionId: this.sessionId || '',
        ContextId: 0,
        Rebuild: false,
        ModelInfo: {
          Id: model.replace('-260215', ''),
          Type: 'Foundation',
          EntityName: model.replace('-260215', ''),
          Version: '260215',
          Vendor: '字节跳动'
        },
        MessageList: [
          {
            ContentType: 'text',
            ErrorCode: '',
            SessionId: this.sessionId || '',
            ParentMessageId: '',
            Sid: 'msg-' + Date.now(),
            Content: message,
            AuthorRole: 'user',
            MediaAttachments: {
              TosVideo: [],
              TosImage: [],
              TosAudio: [],
              TosDocument: [],
              Link: []
            },
            ChildMessageIds: []
          }
        ],
        UserSetting: [],
        ChatFeature: {
          Mode: 'completion',
          Router: {
            Enable: false,
            IsValid: false
          },
          Mcp: {
            Enable: false,
            Items: [],
            ItemsForChat: false
          },
          Search: {
            Enable: false
          },
          Knowledge: {
            Enable: false,
            Resource_Id: '',
            Doc_Id: []
          },
          Image: {
            Enable: false
          },
          Canvas: {
            Enable: false,
            Canvas: null
          },
          File: {
            Enable: false
          }
        },
        IsByteplus: false,
        IsVlm: true,
        ProjectName: 'default',
        Prompt: message
      };

      // 先从页面获取 CSRF token
      const csrfToken = await page.evaluate(() => {
        // 尝试从 localStorage 获取
        try {
          const lsToken = localStorage.getItem('csrf_token') || localStorage.getItem('x-csrf-token');
          if (lsToken) return lsToken;
        } catch (e) {}

        // 尝试从 cookie 获取
        const match = document.cookie.match(/csrfToken=([^;]+)/);
        if (match) return decodeURIComponent(match[1]);

        // 尝试从 meta tag 获取
        const meta = document.querySelector('meta[name="x-csrf-token"]');
        if (meta) return meta.content;

        // 尝试从 window.__INITIAL_STATE__ 获取
        if (window.__INITIAL_STATE__ && window.__INITIAL_STATE__.csrfToken) {
          return window.__INITIAL_STATE__.csrfToken;
        }

        return '';
      });

      console.log(`[DEBUG] CSRF token from page: ${csrfToken ? 'found (' + csrfToken.substring(0, 20) + '...)' : 'not found'}`);

      // 合并 cookie 和页面 evaluate 获取的 CSRF token，优先使用有效的
      const effectiveCsrfToken = csrfToken || (this._securityTokens && this._securityTokens['x-csrf-token']) || '';
      console.log(`[DEBUG] Effective CSRF token: ${effectiveCsrfToken ? 'present (' + effectiveCsrfToken.substring(0, 20) + '...)' : 'MISSING'}`);

      // 在浏览器上下文中执行 API 请求，使用页面的 fetch
      // 尝试多个可能的端点路径，取第一个成功的
      const responseData = await page.evaluate(async ({ requestBody, csrfToken }) => {
        const headers = {
          'content-type': 'application/json',
          'referer': window.location.href,
          'origin': window.location.origin
        };
        if (csrfToken) {
          headers['x-csrf-token'] = csrfToken;
        }

        const origin = window.location.origin;
        const possiblePaths = [
          '/ark/region:ark+cn-beijing/experience/api/chat/completion',
          '/ark/region:ark+cn-beijing/api/chat/completion',
          '/ark/bff/api/cn-beijing/2024/experience/chat',
          '/api/v3/chat/completions',
          '/ark/experience/api/chat/completion'
        ];

        let lastError = null;
        for (const path of possiblePaths) {
          const url = origin + path;
          try {
            const response = await fetch(url, {
              method: 'POST',
              headers,
              body: JSON.stringify(requestBody)
            });
            const text = await response.text();
            // 如果返回 HTML 登录页，继续尝试下一个路径
            if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
              lastError = { status: response.status, text: 'HTML login page at ' + path };
              continue;
            }
            return { status: response.status, text, url };
          } catch (e) {
            lastError = { status: 0, text: e.message, url };
          }
        }
        // 所有路径都失败，返回最后一个结果
        return { status: lastError?.status || 500, text: lastError?.text || 'All endpoints failed', url: lastError?.url || '' };
      }, { requestBody: body, csrfToken: effectiveCsrfToken });

      console.log(`[DEBUG] API response status: ${responseData.status}`);
      console.log(`[DEBUG] Response length: ${responseData.text.length}`);
      console.log(`[DEBUG] Response (first 500 chars):`, responseData.text.substring(0, 500));

      if (responseData.status !== 200) {
        console.warn(`[DEBUG] API fetch failed (${responseData.status}), falling back to DOM automation...`);
      }

      let content = '';

      if (responseData.status === 200) {
        // 解析响应：先尝试普通 JSON，再尝试 SSE
        const text = responseData.text;
        if (text.trim().startsWith('{')) {
          try {
            const json = JSON.parse(text);
            content = json.choices?.[0]?.message?.content || json.result || json.data?.content || json.Content || '';
            if (!content && json.MessageList && json.MessageList.length > 0) {
              content = json.MessageList[json.MessageList.length - 1].Content || '';
            }
            console.log(`[DEBUG] Parsed as plain JSON, content length: ${content.length}`);
          } catch (e) {
            console.warn('[DEBUG] Failed to parse as plain JSON:', e.message);
          }
        }
        if (!content) {
          const lines = text.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;
            try {
              const obj = JSON.parse(data);
              const textContent = obj.choices?.[0]?.delta?.content || obj.choices?.[0]?.delta?.reasoning_content || '';
              if (textContent) content += textContent;
            } catch (e) { }
          }
          console.log(`[DEBUG] Parsed as SSE, content length: ${content.length}`);
        }
      }

      if (!content) {
        // DOM 操作 fallback：模拟用户输入并提取响应
        console.log('[DEBUG] Using DOM automation fallback...');
        content = await this._sendMessageViaDOM(page, message);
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

  async _sendMessageViaDOM(page, message) {
    // 使用 Playwright DOM 操作发送消息（fallback 当 API fetch 失败时）
    const inputSelectors = [
      'textarea:not([type="password"])',
      '[contenteditable="true"]',
      'input[type="text"]:not([placeholder*="密码"]):not([placeholder*="password"])',
      'input[placeholder*="消息"]:not([type="password"])',
      'input[placeholder*="提问"]:not([type="password"])',
      '[class*="chat-input"]',
      '[class*="composer"]',
      '[class*="message-input"]'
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

    return content || '(No content extracted from DOM)';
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
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // 平台返回 HTML SPA 壳子（前端路由拦截），降级返回空结果
      console.warn('[getConversations] API returned non-JSON, returning empty list');
      return { items: [], total: 0, limit, offset };
    }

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
      const text = await res.text();
      try { return JSON.parse(text); } catch {
        console.warn('[getConversation] API returned non-JSON, returning empty object');
        return { id: conversationId, messages: [] };
      }
    } catch (error) {
      console.error('failed to get conversation:', error.message);
      return { id: conversationId, messages: [], error: error.message };
    }
  }

  async deleteConversation(conversationId) {
    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    try {
      const res = await proxyFetch(ARK_BASE + `/experience/api/chat/session/${conversationId}`, {
        method: 'DELETE',
        headers: hdrs
      });
      const text = await res.text();
      try { JSON.parse(text); } catch { /* HTML fallback */ }
      return { success: true, conversationId };
    } catch (error) {
      console.error('failed to delete conversation:', error.message);
      return { success: false, conversationId, error: error.message };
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
