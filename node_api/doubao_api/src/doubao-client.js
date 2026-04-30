import axios from 'axios';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { createProxyFetch } from './proxy-fetch.js';

const BASE = 'https://www.doubao.com';
const proxyFetch = createProxyFetch();

const HEADERS = {
  'content-type': 'application/json',
  'origin': BASE,
  'referer': BASE + '/chat/',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
  'x-requested-with': 'XMLHttpRequest'
};

export class DoubaoClient {
  constructor(options = {}) {
    this._auth = null;
    this.sessionId = options.sessionId || null;
  }

  async _ensureAuth() {
    if (!this._auth) {
      this._auth = await ensureAuth('doubao');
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
      ...HEADERS,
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
    try {
      const res = await axios.post(BASE + '/api/chat/v2/chat_session/create', {}, {
        headers: this.getHeaders(),
        timeout: 15000
      });
      if (res.data && res.data.data && res.data.data.chat_session) {
        this.sessionId = res.data.data.chat_session.id;
        console.log('[Session] Created: ' + this.sessionId);
        return this.sessionId;
      }
    } catch (e) {
      console.error('[Session] Create failed:', e.message);
    }
    return this.sessionId;
  }

  async sendMessage(options = {}) {
    const {
      message,
      model = 'doubao-default',
      stream = false
    } = options;

    if (!message) {
      throw new Error('Message is required');
    }

    await this.ensureAuthenticated();

    console.log(`[Doubao] Sending message (stream=${stream})...`);

    const hdrs = this.getHeaders();

    const body = {
      prompt: message,
      model: model
    };

    if (stream) {
      return axios.post(BASE + '/api/chat/v2/completion', body, {
        headers: hdrs,
        timeout: 120000,
        responseType: 'stream'
      });
    }

    const res = await axios.post(BASE + '/api/chat/v2/completion', body, {
      headers: hdrs,
      timeout: 120000,
      responseType: 'stream'
    });

    return new Promise((resolve, reject) => {
      let content = '';
      res.data.on('data', (chunk) => {
        const lines = chunk.toString().split('\n');
        lines.forEach((line) => {
          if (!line.startsWith('data: ')) return;
          const data = line.slice(6).trim();
          if (data === '[DONE]') return;
          try {
            const obj = JSON.parse(data);
            const text = obj.text || obj.content || obj.message || '';
            if (text) {
              content += text;
            }
          } catch (e) {}
        });
      });
      res.data.on('end', () => {
        resolve({ content, messageId: 'msg-' + Date.now() });
      });
      res.data.on('error', reject);
    });
  }

  async getConversations(options = {}) {
    const { offset = 0, limit = 20 } = options;

    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    try {
      const res = await axios.get(`${BASE}/api/chat/v2/conversations?offset=${offset}&limit=${limit}`, {
        headers: hdrs,
        timeout: 15000
      });

      if (res.data && res.data.data) {
        return {
          items: res.data.data.conversations || [],
          total: res.data.data.total || 0,
          limit,
          offset
        };
      }
      return { items: [], total: 0, limit, offset };
    } catch (e) {
      console.error('[Conversations] Error:', e.message);
      return { items: [], total: 0, limit, offset };
    }
  }

  async deleteConversation(conversationId) {
    await this.ensureAuthenticated();
    const hdrs = this.getHeaders();

    try {
      await axios.delete(`${BASE}/api/chat/v2/conversation/${conversationId}`, {
        headers: hdrs,
        timeout: 15000
      });
      return { success: true, conversationId };
    } catch (e) {
      console.error('[Delete] Error:', e.message);
      return { success: false, error: e.message };
    }
  }

  async getModels() {
    return [
      { slug: 'doubao-default', title: 'Doubao Default' },
      { slug: 'doubao-pro', title: 'Doubao Pro' }
    ];
  }
}