import { ensureAuth } from '../../common_auth/auto-login.js';

const BASE = 'https://ernie.baidu.com';

const HEADERS = {
  'content-type': 'application/json',
  'origin': BASE,
  'referer': BASE + '/',
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
};

export class BaiduClient {
  constructor(options = {}) {
    this._auth = null;
    this.sessionId = options.sessionId || null;
  }

  async _ensureAuth() {
    if (!this._auth) {
      this._auth = await ensureAuth('baidu');
    }
    return this._auth;
  }

  getCookieHeader() {
    if (this._auth?.cookieHeader) return this._auth.cookieHeader;
    return '';
  }

  getHeaders(extraHeaders = {}) {
    const cookieHeader = this.getCookieHeader();
    return {
      ...HEADERS,
      ...extraHeaders,
      ...(cookieHeader ? { 'cookie': cookieHeader } : {})
    };
  }

  async ensureAuthenticated() {
    await this._ensureAuth();
  }

  async sendMessage(options = {}) {
    const { message, model = 'ernie-4.0', stream = false } = options;

    if (!message) {
      throw new Error('Message is required');
    }

    await this.ensureAuthenticated();

    console.log(`[Baidu] Sending message (model=${model}, stream=${stream})...`);

    const body = {
      sessionId: this.sessionId || '',
      parentMsgId: '',
      content: message,
      model: model,
      recible: true
    };

    if (stream) {
      return this._sendStreamRequest(body, model);
    }

    return this._sendRequest(body, model);
  }

  async _sendRequest(body, model) {
    const axios = (await import('axios')).default;

    try {
      const res = await axios.post(BASE + '/api/v1/chat/chat', body, {
        headers: this.getHeaders(),
        timeout: 120000,
        responseType: 'stream'
      });

      return new Promise((resolve, reject) => {
        let content = '';
        let done = false;

        res.data.on('data', (chunk) => {
          const lines = chunk.toString().split('\n');
          lines.forEach((line) => {
            if (!line.startsWith('data: ')) return;
            const data = line.slice(6).trim();
            if (data === '[DONE]' || done) return;

            try {
              const obj = JSON.parse(data);
              if (obj.data?.biz_data?.content) {
                content += obj.data.biz_data.content;
              } else if (obj.content) {
                content += obj.content;
              } else if (obj.text) {
                content += obj.text;
              }
            } catch (e) {}
          });
        });

        res.data.on('end', () => {
          done = true;
          resolve({ content, messageId: 'msg-' + Date.now() });
        });

        res.data.on('error', (err) => {
          if (!done) reject(err);
        });
      });
    } catch (error) {
      console.error('[Baidu] Error:', error.message);
      throw error;
    }
  }

  async _sendStreamRequest(body, model) {
    const axios = (await import('axios')).default;

    return axios.post(BASE + '/api/v1/chat/chat', body, {
      headers: this.getHeaders({
        'Accept': 'text/event-stream'
      }),
      timeout: 120000,
      responseType: 'stream'
    });
  }

  async getModels() {
    return [
      { slug: 'ernie-4.0', title: '文心一言 4.0' },
      { slug: 'ernie-3.5', title: '文心一言 3.5' },
      { slug: 'ernie-bot', title: 'ERNIE Bot' }
    ];
  }
}