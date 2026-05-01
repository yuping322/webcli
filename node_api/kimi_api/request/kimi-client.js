import { ensureAuth } from '../../common_auth/auto-login.js';

const BASE = 'https://www.kimi.com';
const API_BASE = 'https://www.kimi.com/apiv2';

function generateId() {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

export class KimiClient {
  constructor(options = {}) {
    this._auth = null;
    this.accessToken = null;
    this.deviceId = options.deviceId || generateId();
    this.model = options.model || 'moonshot-v1-8k';
    this._deviceRegistered = false;
  }

  async _ensureAuth() {
    if (!this._auth) {
      this._auth = await ensureAuth('kimi');
    }
    return this._auth;
  }

  _baseHeaders(extra = {}) {
    return {
      'content-type': 'application/json',
      'origin': BASE,
      'referer': BASE + '/',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
      'accept': 'application/json, text/plain, */*',
      'x-msh-platform': 'web',
      'x-msh-device-id': this.deviceId,
      'x-msh-version': '1.0.0',
      'x-msh-session-id': '',
      'x-language': 'zh-CN',
      'r-timezone': 'Asia/Shanghai',
      'x-traffic-id': this.deviceId,
      ...extra
    };
  }

  async _fetch(method, path, body, extraHeaders = {}) {
    await this._ensureAuth();
    const headers = this._baseHeaders(extraHeaders);

    if (this._auth?.cookieHeader) {
      headers['cookie'] = this._auth.cookieHeader;
    }

    if (this.accessToken) {
      headers['authorization'] = 'Bearer ' + this.accessToken;
    }

    const resp = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        this.accessToken = null;
        throw new Error('Authentication failed');
      }
      const text = await resp.text().catch(() => '');
      throw new Error(`Request failed: ${resp.status}`);
    }

    return resp;
  }

  async _registerDevice() {
    const resp = await this._fetch('POST', '/api/device/register', {});
    const data = await resp.json();
    if (data.access_token) {
      this.accessToken = data.access_token;
    }
    this._deviceRegistered = true;
  }

  async _getAccessToken() {
    if (!this._deviceRegistered) {
      await this._registerDevice();
    }
    return this.accessToken;
  }

  async ensureAuthenticated() {
    await this._ensureAuth();
    if (!this.accessToken) {
      await this._getAccessToken();
    }
  }

  _grpcEncode(obj) {
    const json = JSON.stringify(obj);
    const data = new TextEncoder().encode(json);
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, data.length, false);
    const combined = new Uint8Array(5 + data.length);
    combined[0] = 0x00;
    combined.set(len, 1);
    combined.set(data, 5);
    return combined;
  }

  async _grpcFetch(endpoint, obj) {
    await this.ensureAuthenticated();

    const headers = this._baseHeaders({
      'content-type': 'application/connect+json',
      'connect-protocol-version': '1',
      'cookie': this._auth?.cookieHeader || ''
    });

    if (this.accessToken) {
      headers['authorization'] = 'Bearer ' + this.accessToken;
    }

    const response = await fetch(API_BASE + endpoint, {
      method: 'POST',
      headers,
      body: this._grpcEncode(obj)
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.accessToken = null;
        throw new Error('Authentication failed. Please login again.');
      }
      const text = await response.text().catch(() => '');
      throw new Error(`Request failed: ${response.status}`);
    }

    const buf = await response.arrayBuffer();
    const bytes = new Uint8Array(buf);
    return this._grpcDecodeMessages(bytes);
  }

  _grpcDecodeMessages(bytes) {
    let offset = 0;
    const messages = [];
    while (offset < bytes.length) {
      if (offset + 5 > bytes.length) break;
      const flag = bytes[offset];
      const msgLen = new DataView(bytes.buffer, offset + 1, 4).getUint32(0, false);
      offset += 5;
      if (offset + msgLen > bytes.length) break;
      const msgBytes = bytes.slice(offset, offset + msgLen);
      offset += msgLen;
      try {
        messages.push(JSON.parse(new TextDecoder().decode(msgBytes)));
      } catch {}
    }
    return messages;
  }

  async sendMessage(options = {}) {
    const { message, conversationId = null } = options;

    if (!message) throw new Error('Message is required');

    console.log(`[Kimi] Sending message...`);

    const body = {
      scenario: 'SCENARIO_K2D5',
      tools: [{ type: 'TOOL_TYPE_SEARCH', search: {} }],
      message: {
        role: 'user',
        blocks: [{ message_id: '', text: { content: message } }],
        scenario: 'SCENARIO_K2D5'
      },
      options: { thinking: false }
    };

    if (conversationId) {
      body.chat_id = conversationId;
    }

    const messages = await this._grpcFetch('/kimi.gateway.chat.v1.ChatService/Chat', body);

    let content = '';
    for (const msg of messages) {
      if (msg.done) break;
      if (msg.error) {
        const detail = msg.error.details?.[0]?.debug;
        throw new Error(detail?.localizedMessage?.message || msg.error.message || 'Unknown error');
      }
      if (msg.text) {
        content += msg.text;
      }
    }

    return {
      content,
      conversationId,
      messageId: 'msg-' + Date.now(),
      model: this.model
    };
  }

  async getConversations(options = {}) {
    const messages = await this._grpcFetch('/kimi.chat.v1.ChatService/ListChats', {
      project_id: '',
      page_size: options.limit || 20,
      query: ''
    });
    return messages[0] || {};
  }

  async getModels() {
    const messages = await this._grpcFetch('/kimi.gateway.config.v1.ConfigService/GetAvailableModels', {});
    if (messages[0]?.availableModels) {
      return messages[0].availableModels.map(m => ({
        id: m.scenario || m.name || 'unknown',
        name: m.displayName || m.name || 'Unknown',
        description: m.description || ''
      }));
    }
    return [
      { id: 'moonshot-v1-8k', name: 'Moonshot V1 8K', description: '8K context window' },
      { id: 'moonshot-v1-32k', name: 'Moonshot V1 32K', description: '32K context window' },
      { id: 'moonshot-v1-128k', name: 'Moonshot V1 128K', description: '128K context window' }
    ];
  }

  async getAccountInfo() {
    await this.ensureAuthenticated();

    const resp = await fetch(BASE + '/api/user', {
      method: 'GET',
      headers: this._baseHeaders({
        'cookie': this._auth?.cookieHeader || ''
      })
    });
    return await resp.json();
  }
}