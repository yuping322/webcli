import { ensureAuth } from '../../common_auth/auto-login.js';
import { SecureHttpClient } from '../../common/http-security.js';
import { createProxyFetch } from '../../chatgpt_api/request/proxy-fetch.js';

const BASE = 'https://www.kimi.com';
const API_BASE = 'https://www.kimi.com/apiv2';

function generateId() {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

function parseSSEResponse(text) {
  const lines = text.split('\n');
  let content = '';
  let conversationId = null;
  let messageId = null;
  for (const line of lines) {
    if (line.startsWith('data: ')) {
      try {
        const data = JSON.parse(line.slice(6));
        if (data.text) content += data.text;
        if (data.chat_id) conversationId = data.chat_id;
        if (data.message_id) messageId = data.message_id;
      } catch {}
    }
  }
  return { content, conversationId, messageId };
}

export class KimiClient {
  constructor(options = {}) {
    this._auth = null;
    this.accessToken = null;
    this.deviceId = options.deviceId || generateId();
    this.model = options.model || process.env.DEFAULT_MODEL || 'moonshot-v1-8k';
    this._deviceRegistered = false;
    this.proxyFetch = createProxyFetch();

    this.secureClient = new SecureHttpClient({
      baseUrl: BASE,
      maxRequestsPerMinute: 10,
      sessionValidator: async () => {
        const c = this.getCookies();
        return c && c.length > 0;
      }
    });
  }

  async _ensureAuth() {
    if (!this._auth) {
      try {
        const { ensureKimiSession } = await import('./ensure-session.js');
        this._auth = await ensureKimiSession({ method: 'session-only' });
      } catch (error) {
        try {
          this._auth = await ensureAuth('kimi', { method: 'session-only' });
        } catch (e) {
          throw new Error('无法获取 Kimi 认证信息，请确保已登录');
        }
      }
    }

    if (!this.accessToken) {
      if (this._auth?.localStorage?.access_token) {
        this.accessToken = this._auth.localStorage.access_token;
      } else if (this._auth?.cookies) {
        const kimiAuth = this._auth.cookies.find(c => c.name === 'kimi-auth');
        if (kimiAuth?.value) {
          this.accessToken = kimiAuth.value;
        }
      }
    }

    return this._auth;
  }

  getCookies() {
    return this._auth?.cookieHeader || '';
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

    const resp = await this.proxyFetch(BASE + path, {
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
    if (!this.accessToken) return;
    const resp = await this._fetch('POST', '/api/device/register', {});
    const text = await resp.text();
    try {
      const data = JSON.parse(text);
      if (data.access_token) {
        this.accessToken = data.access_token;
      }
    } catch {}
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

  async _grpcFetch(endpoint, obj, useGrpcEncoding = false) {
    await this.ensureAuthenticated();

    const contentType = useGrpcEncoding ? 'application/connect+json' : 'application/json';
    const headers = this._baseHeaders({
      'content-type': contentType,
      'connect-protocol-version': '1',
    });

    if (this.accessToken) {
      headers['authorization'] = 'Bearer ' + this.accessToken;
    }

    const body = useGrpcEncoding ? this._grpcEncode(obj) : JSON.stringify(obj);

    const response = await this.proxyFetch(API_BASE + endpoint, {
      method: 'POST',
      headers,
      body
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.accessToken = null;
        throw new Error('Authentication failed. Please login again.');
      }
      const text = await response.text().catch(() => '');
      throw new Error(`Request failed: ${response.status}`);
    }

    const respContentType = response.headers.get('content-type') || '';
    if (respContentType.includes('application/connect') || respContentType.includes('application/grpc')) {
      const buf = await response.arrayBuffer();
      return this._grpcDecodeMessages(new Uint8Array(buf));
    }

    const text = await response.text();
    try {
      const data = JSON.parse(text);
      return Array.isArray(data) ? data : [data];
    } catch {
      const buf = await response.arrayBuffer().catch(() => new ArrayBuffer(0));
      if (buf.byteLength > 0) {
        return this._grpcDecodeMessages(new Uint8Array(buf));
      }
      return [{}];
    }
  }

  async sendMessage(options = {}) {
    const { message, conversationId = null, stream = false } = options;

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

    if (stream) {
      return await this._sendMessageStreaming(body);
    }

    const messages = await this._grpcFetch('/kimi.gateway.chat.v1.ChatService/Chat', body, true);

    return this._parseChatResponse(messages, conversationId);
  }

  _parseChatResponse(messages, fallbackConvId = null) {
    let content = '';
    let convId = fallbackConvId;
    let msgId = 'msg-' + Date.now();

    for (const msg of messages) {
      if (msg.error) {
        const detail = msg.error.details?.[0]?.debug;
        throw new Error(detail?.localizedMessage?.message || msg.error.message || 'Unknown error');
      }
      if (msg.block?.text?.content) {
        content += msg.block.text.content;
      }
      if (msg.text) {
        content += msg.text;
      }
      if (msg.chat?.id) {
        convId = msg.chat.id;
      }
      if (msg.message?.id) {
        msgId = msg.message.id;
      }
    }

    return {
      content,
      conversationId: convId,
      messageId: msgId,
      model: this.model
    };
  }

  async _sendMessageStreaming(body) {
    await this.ensureAuthenticated();

    const headers = this._baseHeaders({
      'content-type': 'application/connect+json',
      'connect-protocol-version': '1',
    });

    if (this.accessToken) {
      headers['authorization'] = 'Bearer ' + this.accessToken;
    }

    const response = await this.proxyFetch(API_BASE + '/kimi.gateway.chat.v1.ChatService/Chat', {
      method: 'POST',
      headers,
      body: this._grpcEncode(body)
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.accessToken = null;
        throw new Error('Authentication failed. Please login again.');
      }
      throw new Error(`Request failed: ${response.status}`);
    }

    const buf = await response.arrayBuffer();
    const messages = this._grpcDecodeMessages(new Uint8Array(buf));
    return this._parseChatResponse(messages, body.chat_id);
  }

  async getConversations(options = {}) {
    const messages = await this._grpcFetch('/kimi.chat.v1.ChatService/ListChats', {
      project_id: '',
      page_size: options.limit || 20,
      query: ''
    });
    const data = messages[0] || {};
    return {
      items: data.chats || data.items || [],
      total: data.total || (data.chats || []).length,
      limit: options.limit || 20,
      offset: options.offset || 0
    };
  }

  async getConversation(conversationId) {
    const messages = await this._grpcFetch('/kimi.chat.v1.ChatService/GetChat', {
      chat_id: conversationId
    });
    return messages[0] || {};
  }

  async deleteConversation(conversationId) {
    await this._grpcFetch('/kimi.chat.v1.ChatService/DeleteChat', {
      chat_id: conversationId
    });
    return { success: true, conversationId };
  }

  async searchConversations(query, options = {}) {
    const result = await this.getConversations({ limit: options.limit || 50 });
    const q = query.toLowerCase();
    const items = result.items || [];
    return items.filter(conv => {
      const title = (conv.title || conv.name || '').toLowerCase();
      return title.includes(q);
    });
  }

  async getModels() {
    const messages = await this._grpcFetch('/kimi.gateway.config.v1.ConfigService/GetAvailableModels', {});
    if (messages[0]?.availableModels) {
      return messages[0].availableModels.map(m => ({
        id: m.scenario || m.name || 'unknown',
        slug: m.scenario || m.name || 'unknown',
        title: m.displayName || m.name || 'Unknown',
        name: m.displayName || m.name || 'Unknown',
        description: m.description || ''
      }));
    }
    return [
      { id: 'moonshot-v1-8k', slug: 'moonshot-v1-8k', title: 'Moonshot V1 8K', name: 'Moonshot V1 8K', description: '8K context window', max_tokens: 8000 },
      { id: 'moonshot-v1-32k', slug: 'moonshot-v1-32k', title: 'Moonshot V1 32K', name: 'Moonshot V1 32K', description: '32K context window', max_tokens: 32000 },
      { id: 'moonshot-v1-128k', slug: 'moonshot-v1-128k', title: 'Moonshot V1 128K', name: 'Moonshot V1 128K', description: '128K context window', max_tokens: 128000 }
    ];
  }

  async getAccountInfo() {
    await this.ensureAuthenticated();

    const headers = this._baseHeaders();
    if (this.accessToken) {
      headers['authorization'] = 'Bearer ' + this.accessToken;
    }

    const resp = await this.proxyFetch(BASE + '/api/user', {
      method: 'GET',
      headers
    });
    return await resp.json();
  }

  generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }
}
