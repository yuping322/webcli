import { chromium } from 'playwright';

const BASE = 'https://ernie.baidu.com';

export class BaiduClient {
  constructor(options = {}) {
    this.browser = null;
    this.page = null;
    this._initialized = false;
  }

  async _ensurePage() {
    if (this.page && this._initialized) return;

    this.browser = await chromium.launch({ headless: true });
    const context = await this.browser.newContext();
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
    const { message, model = 'EB45T', stream = false } = options;

    if (!message) throw new Error('Message is required');

    await this._ensurePage();

    console.log(`[Baidu] Sending message (model=${model}, stream=${stream})...`);

    const timestamp = Date.now();

    const body = {
      text: message,
      sessionId: null,
      model: model,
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
    let thinking = '';
    let chatId = '';

    const lines = rawText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('event:')) {
        continue;
      }
      if (line.startsWith('data:')) {
        const data = line.slice(5).trim();
        try {
          const obj = JSON.parse(data);
          if (obj.code === 0 && obj.data) {
            const d = obj.data;
            if (d.createChatResponseVoCommonResult?.data?.chat?.id) {
              chatId = d.createChatResponseVoCommonResult.data.chat.id;
            }
            if (d.result) content += d.result;
            if (d.thought) thinking += d.thought;
          }
        } catch (e) {}
      }
    }

    return { content, thinking, messageId: chatId || 'msg-' + Date.now() };
  }

  async _executeStream(body) {
    let destroyed = false;

    const Readable = (await import('stream')).Readable;
    const stream = new Readable({ read() {} });

    const page = this.page;

    const pushChunk = (chunk) => {
      if (!destroyed) stream.push(chunk);
    };

    page.evaluate(async (reqBody) => {
      const resp = await fetch('/eb/chat/conversation/v2', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream'
        },
        body: JSON.stringify(reqBody)
      });

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        window.__opencode_baidu_chunk = (window.__opencode_baidu_chunk || '') + text;
      }
    }, body).catch(() => {});

    const poll = async () => {
      while (!destroyed) {
        await new Promise(r => setTimeout(r, 200));
        try {
          if (!page || page.isClosed()) break;
          const data = await page.evaluate(() => {
            const chunk = window.__opencode_baidu_chunk || '';
            window.__opencode_baidu_chunk = '';
            return chunk;
          });

          if (data) {
            const lines = data.split('\n');
            for (const line of lines) {
              if (line.startsWith('data:')) {
                try {
                  const obj = JSON.parse(line.slice(5));
                  if (obj.code === 0 && obj.data?.result) {
                    pushChunk(`data: ${JSON.stringify({choices: [{delta: {content: obj.data.result}, index: 0}]})}\n\n`);
                  }
                  if (obj.code === 0 && obj.data?.chat?.id) {
                    continue;
                  }
                } catch (e) {}
              }
            }
          }
        } catch (e) {
          break;
        }
      }
      if (!destroyed) {
        pushChunk('data: [DONE]\n\n');
        stream.push(null);
      }
    };

    poll();

    stream._destroy = () => {
      destroyed = true;
    };

    return { data: stream };
  }

  async getModels() {
    return [
      { slug: 'EB45T', title: '文心一言 4.5' },
      { slug: 'EB35T', title: '文心一言 3.5' },
      { slug: 'ERNIE-X1', title: 'ERNIE X1' }
    ];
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