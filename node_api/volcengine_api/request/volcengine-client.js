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

      // 在浏览器上下文中执行 API 请求
      const responseData = await page.evaluate(async ({ url, requestBody }) => {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify(requestBody)
        });

        const text = await response.text();
        return {
          status: response.status,
          text: text.substring(0, 10000) // 限制大小
        };
      }, { url: CHAT_API_BASE + '/experience/chat', requestBody: body });

      console.log(`[DEBUG] API response status: ${responseData.status}`);
      console.log(`[DEBUG] Response length: ${responseData.text.length}`);
      console.log(`[DEBUG] Response (first 500 chars):`, responseData.text.substring(0, 500));

      if (responseData.status !== 200) {
        throw new Error(`HTTP ${responseData.status}: ${responseData.text.substring(0, 200)}`);
      }

      // 解析 SSE 响应
      const lines = responseData.text.split('\n');
      let content = '';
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
