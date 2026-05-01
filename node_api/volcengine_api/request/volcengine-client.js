import { ensureAuth } from '../../common_auth/auto-login.js';
import { SecureHttpClient } from '../../common/http-security.js';
import { createProxyFetch } from './proxy-fetch.js';

const BASE = 'https://console.volcengine.com';
const ARK_BASE = BASE + '/ark/region:ark+cn-beijing';
const proxyFetch = createProxyFetch();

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
      'referer': ARK_BASE + '/experience/chat',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
      'accept': 'application/json, text/plain, */*',
      ...extraHeaders
    };
    if (cookieHeader) {
      headers['cookie'] = cookieHeader;
    }
    return headers;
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

    const hdrs = this.getHeaders();

    const body = {
      prompt: message,
      model_id: model,
      stream
    };

    if (conversationId && this.sessionId) {
      body.session_id = this.sessionId;
    }

    const res = await proxyFetch(ARK_BASE + '/experience/api/chat/completion', {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify(body)
    });

    if (stream) {
      return res.body;
    }

    const text = await res.text();
    const lines = text.split('\n');
    let content = '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (data === '[DONE]') continue;
      try {
        const obj = JSON.parse(data);
        const textContent = obj.text || obj.content || obj.message || obj.choices?.[0]?.delta?.content || '';
        if (textContent) content += textContent;
      } catch (e) { }
    }

    return {
      content,
      messageId: 'msg-' + Date.now(),
      model,
      conversationId: conversationId || this.sessionId
    };
  }

  async getConversations(options = {}) {
    const { offset = 0, limit = 20 } = options;
    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    try {
      const res = await proxyFetch(ARK_BASE + `/experience/api/chat/sessions?offset=${offset}&limit=${limit}`, {
        method: 'GET',
        headers: hdrs
      });
      const data = await res.json();
      return {
        items: data.data?.sessions || data.sessions || [],
        total: data.data?.total || data.total || 0,
        limit,
        offset
      };
    } catch (error) {
      console.error('failed to get conversations:', error.message);
      throw error;
    }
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
