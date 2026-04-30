import { ensureAuth } from '../../common_auth/auto-login.js';

const BASE = 'https://www.kimi.com';
const API_BASE = 'https://www.kimi.com/apiv2';

const HEADERS = {
  'content-type': 'application/json',
  'origin': BASE,
  'referer': BASE + '/',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
  'accept': 'application/json, text/plain, */*'
};

export class KimiClient {
  constructor(options = {}) {
    this._auth = null;
    this.model = options.model || 'moonshot-v1-8k';
  }

  async _ensureAuth() {
    if (!this._auth) {
      this._auth = await ensureAuth('kimi');
    }
    return this._auth;
  }

  getHeaders(extraHeaders = {}) {
    const auth = this._auth;
    const headers = {
      ...HEADERS,
      ...extraHeaders
    };

    if (auth?.cookieHeader) {
      headers['cookie'] = auth.cookieHeader;
    }

    return headers;
  }

  async ensureAuthenticated() {
    await this._ensureAuth();
  }

  async sendMessage(options = {}) {
    const {
      message,
      model = this.model,
      conversationId = null,
      stream = false
    } = options;

    if (!message) {
      throw new Error('Message is required');
    }

    await this.ensureAuthenticated();

    console.log(`[Kimi] Sending message (model=${model}, stream=${stream})...`);

    const requestBody = {
      chat_id: conversationId || '',
      query: message,
      scenario: 'SCENARIO_K2D5'
    };

    const response = await fetch(API_BASE + '/kimi.chat.v1.ChatService/SendMessage', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Authentication failed. Please login again.');
      }
      throw new Error(`Request failed: ${response.status}`);
    }

    const data = await response.json();
    
    return {
      content: data.message?.content || '',
      conversationId: data.chat_id || conversationId,
      messageId: data.message_id || 'msg-' + Date.now(),
      model: model
    };
  }

  async getConversations(options = {}) {
    await this.ensureAuthenticated();

    const response = await fetch(API_BASE + '/kimi.chat.v1.ChatService/ListChats', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        page_index: 0,
        page_size: options.limit || 20
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to get conversations: ${response.status}`);
    }

    return await response.json();
  }

  async getConversation(conversationId) {
    await this.ensureAuthenticated();

    const response = await fetch(API_BASE + '/kimi.chat.v1.ChatService/GetChat', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ chat_id: conversationId })
    });

    if (!response.ok) {
      throw new Error(`Failed to get conversation: ${response.status}`);
    }

    return await response.json();
  }

  async deleteConversation(conversationId) {
    await this.ensureAuthenticated();

    const response = await fetch(API_BASE + '/kimi.chat.v1.ChatService/DeleteChat', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ chat_id: conversationId })
    });

    if (!response.ok) {
      throw new Error(`Failed to delete conversation: ${response.status}`);
    }

    return { success: true };
  }

  async getModels() {
    return [
      { id: 'moonshot-v1-8k', name: 'Moonshot V1 8K', description: '8K context window' },
      { id: 'moonshot-v1-32k', name: 'Moonshot V1 32K', description: '32K context window' },
      { id: 'moonshot-v1-128k', name: 'Moonshot V1 128K', description: '128K context window' }
    ];
  }

  async getAccountInfo() {
    await this.ensureAuthenticated();

    const response = await fetch(BASE + '/api/user', {
      method: 'GET',
      headers: this.getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Failed to get account info: ${response.status}`);
    }

    return await response.json();
  }
}