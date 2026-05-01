import { loadAuth } from '../../common_auth/auto-login.js';
import { createProxyFetch } from './proxy-fetch.js';

const BASE = 'https://www.doubao.com';
const BOT_ID = '7338286299411103781';
const proxyFetch = createProxyFetch();

const HEADERS = {
  'content-type': 'application/json',
  'origin': BASE,
  'referer': BASE + '/chat/',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
};

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function localId() {
  return 'local_' + Math.random().toString().slice(2, 16);
}

export class DoubaoClient {
  constructor(options = {}) {
    this.conversationId = options.conversationId || '';
    this.localConversationId = options.localConversationId || localId();
    this.botId = options.botId || BOT_ID;
    this.lastSectionId = options.lastSectionId || '';
    this.lastMessageIndex = options.lastMessageIndex || null;
    this.cookieHeader = '';
    this._initialized = false;

    const auth = loadAuth('doubao');
    if (auth && auth.cookieHeader) {
      this.cookieHeader = auth.cookieHeader;
    }
  }

  getHeaders(extraHeaders = {}) {
    const headers = { ...HEADERS, ...extraHeaders };
    if (this.cookieHeader) {
      headers['cookie'] = this.cookieHeader;
    }
    return headers;
  }

  async _ensureSession() {
    if (this._initialized) return;
    this._initialized = true;

    try {
      await proxyFetch(BASE + '/alice/user/launch', {
        method: 'POST',
        headers: this.getHeaders(),
        body: '{}'
      });
    } catch (e) {}
  }

  buildMessageBody(text) {
    return {
      client_meta: {
        local_conversation_id: this.localConversationId,
        conversation_id: this.conversationId,
        bot_id: this.botId,
        last_section_id: this.lastSectionId,
        last_message_index: this.lastMessageIndex
      },
      messages: [{
        local_message_id: uuid(),
        content_block: [{
          block_type: 10000,
          content: {
            text_block: {
              text,
              icon_url: '',
              icon_url_dark: '',
              summary: ''
            },
            pc_event_block: ''
          },
          block_id: uuid(),
          parent_id: '',
          meta_info: [],
          append_fields: []
        }],
        message_status: 0
      }]
    };
  }

  async sendMessage(options = {}) {
    const { message, stream = false } = options;

    if (!message) {
      throw new Error('Message is required');
    }

    await this._ensureSession();

    const hdrs = this.getHeaders();
    const body = this.buildMessageBody(message);

    const res = await proxyFetch(BASE + '/chat/completion', {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text.substring(0, 200)}`);
    }

    return this.parseSSE(res);
  }

  async parseSSE(response) {
    const text = await response.text();

    if (text.includes('"code":710012001')) {
      throw new Error('Doubao 登录已过期，请运行 node run-skill.js --login 重新登录');
    }

    const lines = text.split('\n');

    let currentEvent = '';
    let content = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith('data: ')) {
        const rawData = line.slice(6).trim();

        if (currentEvent === 'CHUNK_DELTA') {
          try {
            const parsed = JSON.parse(rawData);
            if (parsed.text) {
              content += parsed.text;
            }
          } catch (e) {}
        } else if (currentEvent === 'SSE_REPLY_END') {
          break;
        }
      }
    }

    return { content, conversationId: this.conversationId, messageId: 'msg-' + Date.now() };
  }

  async getConversations(options = {}) {
    const { offset = 0, limit = 20 } = options;

    const body = {
      cmd: 3200,
      uplink_body: {
        pull_recent_conv_chain_uplink_body: {
          limit,
          message_count_per_conv: 10,
          api_version: 1,
          conv_version: 0,
          direction: 3,
          option: {
            not_need_message: true,
            need_complete_last_read_msg: false,
            need_conversation_num: false,
            need_conversation_type: 0
          }
        }
      },
      sequence_id: uuid(),
      channel: 2,
      version: '1'
    };

    const hdrs = this.getHeaders();

    try {
      const res = await proxyFetch(BASE + '/im/chain/recent_conv', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify(body)
      });

      if (!res.ok) return { items: [], total: 0, limit, offset };
      const data = await res.json();
      return {
        items: data.uplink_body?.pull_recent_conv_chain_uplink_body?.conversation_chain_list || [],
        total: 0,
        limit,
        offset
      };
    } catch (e) {
      console.error('[Conversations] Error:', e.message);
      return { items: [], total: 0, limit, offset };
    }
  }

  async getModels() {
    return [
      { slug: 'doubao-default', title: 'Doubao Default' }
    ];
  }
}