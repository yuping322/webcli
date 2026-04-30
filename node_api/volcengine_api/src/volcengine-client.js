import axios from 'axios';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { createProxyFetch } from './proxy-fetch.js';

const BASE = 'https://console.volcengine.com';
const ARK_BASE = BASE + '/ark/region:ark+cn-beijing';
const proxyFetch = createProxyFetch();

const HEADERS = {
  'content-type': 'application/json',
  'origin': BASE,
  'referer': ARK_BASE + '/experience/chat',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
  'accept': 'application/json, text/plain, */*'
};

export class VolcengineClient {
  constructor(options = {}) {
    this._auth = null;
    this.sessionId = options.sessionId || null;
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
      const res = await axios.post(ARK_BASE + '/experience/api/chat/session/create', {}, {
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
      model = 'doubao-seed-2-0-pro-260215',
      stream = false
    } = options;

    if (!message) {
      throw new Error('Message is required');
    }

    await this.ensureAuthenticated();

    console.log(`[Volcengine] Sending message (model=${model}, stream=${stream})...`);

    const hdrs = this.getHeaders();

    const body = {
      prompt: message,
      model_id: model,
      stream
    };

    if (stream) {
      return axios.post(ARK_BASE + '/experience/api/chat/completion', body, {
        headers: hdrs,
        timeout: 120000,
        responseType: 'stream'
      });
    }

    const res = await axios.post(ARK_BASE + '/experience/api/chat/completion', body, {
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
            const text = obj.text || obj.content || obj.message || obj.choices?.[0]?.delta?.content || '';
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

  async getModels() {
    return [
      { slug: 'doubao-seed-2-0-pro-260215', title: 'Doubao Seed 2.0 Pro' },
      { slug: 'doubao-1-5-pro-256225', title: 'Doubao 1.5 Pro' },
      { slug: 'doubao-1-5-lite-32k-250115', title: 'Doubao 1.5 Lite 32K' }
    ];
  }
}
