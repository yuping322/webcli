import { chromium } from 'playwright';
import fs from 'fs';
import { loadAuth } from '../../common_auth/auto-login.js';

const BASE = 'https://ernie.baidu.com';

export class BaiduClient {
  constructor(options = {}) {
    this.browser = null;
    this.page = null;
    this._initialized = false;
    this.model = options.model || process.env.DEFAULT_MODEL || 'EB45T';
    this.headless = options.headless !== false && process.env.HEADLESS !== 'false';
  }

  async _ensurePage() {
    if (this.page && this._initialized) return;

    this.browser = await chromium.launch({ headless: this.headless });
    const context = await this.browser.newContext();

    const auth = loadAuth('baidu');
    if (auth && auth.cookies && auth.cookies.length > 0) {
      await context.addCookies(auth.cookies.map(c => ({
        name: c.name,
        value: c.value,
        domain: c.domain || '.baidu.com',
        path: c.path || '/',
        httpOnly: c.httpOnly || false,
        secure: c.secure || false,
        sameSite: c.sameSite || 'Lax'
      })));
      console.log('✅ 已加载 baidu session cookies');
    }

    this.page = await context.newPage();
    await this.page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.page.waitForTimeout(3000);

    this._initialized = true;
    console.log('✅ Baidu Playwright 页面已就绪');
  }

  async ensureAuthenticated() {
    await this._ensurePage();
  }

  async sendMessage(options = {}) {
    const { message, model, stream = false } = options;

    if (!message) throw new Error('Message is required');

    await this._ensurePage();

    console.log(`[Baidu] Sending message (model=${model || this.model}, stream=${stream})...`);

    const timestamp = Date.now();

    const body = {
      text: message,
      sessionId: null,
      model: model || this.model,
      type: 10,
      deepThoughtStatus: 2,
      sessionName: message,
      timestamp: timestamp,
      deviceType: 'pc',
      isNewYiyan: true,
      pluginIds: '',
      file_ids: [],
      assistantId: '',
      enableNewTextCreationGoal: false,
      enableAiEditButton: false,
      sessionType: 0,
      plugins: [],
      pluginInfo: [],
      isSlowThought: false,
      isAgentSquare: false,
      noMultiReply: false,
      openAiEditButton: false,
      shareContChat: null,
      parentChatId: '0'
    };

    if (stream) {
      return this._executeStream(body);
    }

    return this._execute(body);
  }

  async _execute(body) {
    const rawText = await this.page.evaluate(async (reqBody) => {
      const resp = await fetch('/eb/chat/conversation/v2', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream'
        },
        body: JSON.stringify(reqBody)
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return resp.text();
    }, body);

    let content = '';
    let chatId = '';

    const lines = rawText.split('\n');
    let currentEvent = '';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (line.startsWith('data:')) {
        const dataStr = line.slice(5).trim();
        try {
          const obj = JSON.parse(dataStr);
          if (obj.code === 0 && obj.data) {
            const d = obj.data;
            if (currentEvent === 'major') {
              if (d.createChatResponseVoCommonResult?.data?.chat?.id) {
                chatId = d.createChatResponseVoCommonResult.data.chat.id;
              }
            }
            if (currentEvent === 'message') {
              if (d.content) content += d.content;
            }
          }
        } catch (e) {}
      }
    }

    return { content, model: this.model, messageId: chatId || 'msg-' + Date.now() };
  }

  async _executeStream(body) {
    let destroyed = false;
    const Readable = (await import('stream')).Readable;
    const stream = new Readable({ read() {} });
    const page = this.page;

    const pushChunk = (chunk) => {
      if (!destroyed) stream.push(chunk);
    };

    const onChunk = (text) => {
      if (text === '__done__') {
        if (!destroyed) { pushChunk('data: [DONE]\n\n'); stream.push(null); }
        return;
      }
      if (text && text.startsWith('__error__')) {
        console.error('[Baidu stream]', text);
        if (!destroyed) { pushChunk('data: [DONE]\n\n'); stream.push(null); }
        return;
      }

      const lines = text.split('\n');
      let currentEvent = '';
      for (const line of lines) {
        if (line.startsWith('event:')) { currentEvent = line.slice(6).trim(); continue; }
        if (line.startsWith('data:')) {
          const dataStr = line.slice(5).trim();
          if (!dataStr) continue;
          try {
            const obj = JSON.parse(dataStr);
            if (obj.code === 0 && obj.data && currentEvent === 'message') {
              if (obj.data.content) {
                pushChunk(`data: ${JSON.stringify({
                  id: 'chatcmpl-' + Date.now(),
                  object: 'chat.completion.chunk',
                  created: Math.floor(Date.now() / 1000),
                  model: 'EB45T',
                  choices: [{ index: 0, delta: { content: obj.data.content }, finish_reason: null }]
                })}\n\n`);
              }
            }
          } catch (e) {}
        }
      }
    };

    await page.exposeFunction('__eb_push', onChunk);

    const streamPromise = page.evaluate(async (reqBody) => {
      try {
        const resp = await fetch('/eb/chat/conversation/v2', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
          body: JSON.stringify(reqBody)
        });
        if (!resp.ok) { window.__eb_push('__error__HTTP ' + resp.status); return; }
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          window.__eb_push(decoder.decode(value, { stream: true }));
        }
        window.__eb_push('__done__');
      } catch (e) { window.__eb_push('__error__' + e.message); }
    }, body);

    streamPromise.catch(e => {});
    stream._destroy = () => { destroyed = true; };

    return { data: stream, model: this.model };
  }

  async getConversations(options = {}) {
    return { items: [], total: 0, limit: options.limit || 20, offset: options.offset || 0 };
  }

  async getConversation(id) {
    return { id, title: 'Conversation ' + id };
  }

  async deleteConversation(id) {
    console.log(`[Delete] Conversation ${id}`);
    return { success: true, conversationId: id };
  }

  async getModels() {
    return [
      { slug: 'EB45T', title: '文心一言 4.5', description: '文心一言最新版' },
      { slug: 'EB35T', title: '文心一言 3.5', description: '文心一言经典版' },
      { slug: 'ERNIE-X1', title: 'ERNIE X1', description: 'ERNIE X1 模型' }
    ];
  }

  async getAccountInfo() {
    const auth = loadAuth('baidu');
    return { user: auth?.user || 'unknown', cookies: auth?.cookies?.length || 0 };
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
      this._initialized = false;
    }
  }
}
