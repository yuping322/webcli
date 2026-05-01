import { chromium } from 'playwright';

const DEFAULT_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36';

export class ChatGLMBrowserClient {
  constructor(options = {}) {
    this.headless = options.headless !== undefined ? options.headless : false;
    this.sessionPath = options.sessionPath || null;
    this.browser = null;
    this.context = null;
    this.page = null;
    this.model = options.model || 'glm-5.1';
  }

  async launch() {
    console.log('🚀 启动浏览器...');

    const launchOptions = {
      headless: this.headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        process.env.HTTP_PROXY ? `--proxy-server=${process.env.HTTP_PROXY}` : '',
        process.env.HTTPS_PROXY ? `--proxy-server=${process.env.HTTPS_PROXY}` : ''
      ].filter(Boolean)
    };

    this.browser = await chromium.launch(launchOptions);

    const cookies = await this._loadSessionCookies();

    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: DEFAULT_USER_AGENT,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      cookies: cookies || undefined
    });

    this.page = await this.context.newPage();

    await this.page.goto('https://chatglm.cn/', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });

    await this.page.waitForTimeout(3000);

    const currentUrl = this.page.url();
    if (currentUrl.includes('chatglm.cn') && !currentUrl.includes('chat')) {
      await this.page.goto('https://chatglm.cn/chat', {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });
      await this.page.waitForTimeout(3000);
    }

    const isLoggedIn = await this.checkLogin();
    if (!isLoggedIn) {
      console.log('\n⚠️  未检测到登录状态');
      console.log('请在浏览器中登录，然后按回车继续...');
      console.log('等待中...\n');

      await new Promise(resolve => {
        process.stdin.once('data', () => {
          console.log('继续...');
          resolve();
        });
      });

      await this.page.reload({ waitUntil: 'networkidle' });
      await this.page.waitForTimeout(2000);

      const nowLoggedIn = await this.checkLogin();
      if (!nowLoggedIn) {
        throw new Error('仍未检测到登录状态');
      }
    }

    await this._saveSessionCookies();
    console.log('✅ 浏览器就绪');
  }

  async _loadSessionCookies() {
    if (!this.sessionPath) return null;

    try {
      const { existsSync, readFileSync } = await import('fs');
      if (existsSync(this.sessionPath)) {
        const data = JSON.parse(readFileSync(this.sessionPath, 'utf-8'));
        return data.cookies || null;
      }
    } catch (e) {
      console.warn('加载 session 失败:', e.message);
    }
    return null;
  }

  async _saveSessionCookies() {
    if (!this.sessionPath) return;

    try {
      const { mkdirSync, writeFileSync, existsSync } = await import('fs');
      const dir = this.sessionPath.substring(0, this.sessionPath.lastIndexOf('/'));
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      const cookies = await this.context.cookies();
      writeFileSync(this.sessionPath, JSON.stringify({ cookies }, null, 2), 'utf-8');
    } catch (e) {
      console.warn('保存 session 失败:', e.message);
    }
  }

  async checkLogin() {
    const url = this.page.url();

    if (url.includes('/login') || url.includes('/passport') || url.includes('/signin')) {
      return false;
    }

    try {
      const hasTextarea = await this.page.locator('textarea, [contenteditable="true"]').first().isVisible({ timeout: 3000 }).catch(() => false);
      if (hasTextarea) return true;

      const hasInput = await this.page.locator('input[type="text"], input[placeholder*="输入"], input[placeholder*="请输入"]').first().isVisible({ timeout: 3000 }).catch(() => false);
      if (hasInput) return true;

      return url.includes('chatglm.cn') || url.includes('bigmodel.cn');
    } catch {
      return false;
    }
  }

  async sendMessage(message, options = {}) {
    if (!this.page) {
      throw new Error('浏览器未启动，请先调用 launch()');
    }

    const model = options.model || this.model;
    console.log(`📤 发送消息到 ${model}...`);
    console.log(`📝 内容: ${message.substring(0, 50)}${message.length > 50 ? '...' : ''}`);

    await this._findAndFillInput(message);
    await this._clickSendButton();

    console.log('⏳ 等待响应...');

    const response = await this._waitForResponse();
    await this._saveSessionCookies();

    return {
      content: response,
      model: model,
      messageId: 'msg-' + Date.now()
    };
  }

  async _dismissOverlays() {
    const overlaySelectors = [
      '.el-overlay',
      '.el-dialog__wrapper',
      '[class*="overlay"]',
      '[class*="modal"]',
      '[class*="dialog"]',
      '[class*="feature-list"]',
    ];

    for (const selector of overlaySelectors) {
      try {
        const overlay = await this.page.locator(selector).first();
        const isVisible = await overlay.isVisible({ timeout: 1000 }).catch(() => false);
        if (isVisible) {
          await this.page.keyboard.press('Escape');
          await this.page.waitForTimeout(500);

          const stillVisible = await overlay.isVisible({ timeout: 1000 }).catch(() => false);
          if (stillVisible) {
            await overlay.click({ position: { x: 5, y: 5 } }).catch(() => {});
            await this.page.waitForTimeout(300);
          }
        }
      } catch {
        continue;
      }
    }
  }

  async _findAndFillInput(message) {
    await this._dismissOverlays();

    const inputSelectors = [
      '#prompt-textarea',
      '[data-testid="prompt-textarea"]',
      'textarea[placeholder*="输入"]',
      'textarea[placeholder*="发送"]',
      'textarea[placeholder*="Ask"]',
      'textarea',
      '[contenteditable="true"]',
      '[contenteditable="plaintext-only"]',
      'input[type="text"]',
      'input[placeholder*="输入"]',
      'input[placeholder*="请输入"]',
      '[class*="input"]',
      '[class*="textarea"]',
      '[class*="chat-input"]',
      '[class*="message-input"]',
      '[role="textbox"]',
    ];

    let inputElement = null;
    for (const selector of inputSelectors) {
      try {
        inputElement = await this.page.waitForSelector(selector, { timeout: 5000, state: 'visible' });
        if (inputElement) {
          console.log(`   ✓ 找到输入框: ${selector}`);
          break;
        }
      } catch {
        continue;
      }
    }

    if (!inputElement) {
      throw new Error('未找到输入框，请确认已登录');
    }

    await inputElement.focus();
    await this.page.waitForTimeout(300);

    if (await inputElement.getAttribute('contenteditable') === 'true') {
      await this.page.keyboard.type(message, { delay: 30 });
    } else {
      await inputElement.fill(message);
    }

    await this.page.waitForTimeout(500);
  }

  async _clickSendButton() {
    const sendSelectors = [
      'button[type="submit"]',
      'button:has-text("发送")',
      'button:has-text("提交")',
      'button:has-text("确认")',
      'button:has-text("Send")',
      '[class*="send"]',
      '[class*="submit"]',
      '[class*="arrow"]',
      'button[class*="primary"]'
    ];

    let sent = false;
    for (const selector of sendSelectors) {
      try {
        const button = await this.page.locator(selector).first();
        const isVisible = await button.isVisible({ timeout: 1000 }).catch(() => false);
        if (isVisible) {
          await button.click();
          console.log(`   ✓ 点击发送按钮: ${selector}`);
          sent = true;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!sent) {
      await this.page.keyboard.press('Enter');
      console.log('   ✓ 按下回车发送');
    }
  }

  async _waitForResponse(timeout = 120000) {
    try {
      await this.page.waitForTimeout(2000);

      const generatingIndicators = [
        'button:has-text("停止")',
        'button:has-text("Stop")',
        '[class*="stop"]',
        '[class*="generating"]',
        '[class*="loading"]',
      ];

      let isGenerating = false;
      for (const selector of generatingIndicators) {
        try {
          const el = await this.page.locator(selector).first();
          isGenerating = await el.isVisible({ timeout: 3000 }).catch(() => false);
          if (isGenerating) break;
        } catch { }
      }

      if (isGenerating) {
        console.log('   ⏳ 等待生成完成...');
        await this.page.waitForFunction(() => {
          const stopBtn = document.querySelector('[class*="stop"], button:has-text("停止")');
          return !stopBtn || stopBtn.offsetParent === null;
        }, { timeout }).catch(() => {});
        await this.page.waitForTimeout(2000);
      } else {
        await this.page.waitForTimeout(8000);
      }

      let responseText = await this._extractResponseText();

      if (!responseText) {
        responseText = await this.page.evaluate(() => {
          const markdownEls = document.querySelectorAll('.markdown, [class*="markdown"], [class*="md-body"]');
          for (const el of markdownEls) {
            const text = el.innerText?.trim();
            if (text && text.length > 2) return text;
          }
          return '';
        });
      }

      if (!responseText) {
        responseText = await this.page.evaluate(() => {
          const allDivs = document.querySelectorAll('div, p, span, article, section');
          let best = '';
          for (const el of allDivs) {
            const text = el.innerText?.trim();
            if (text && text.length > best.length && text.length > 20 && text.length < 50000) {
              const children = el.querySelectorAll('div, p');
              let childTextLen = 0;
              for (const c of children) { childTextLen += (c.innerText?.trim()?.length || 0); }
              if (children.length > 0 && childTextLen > text.length * 0.8) continue;
              best = text;
            }
          }
          return best;
        });
      }

      console.log('✅ 收到响应');
      return responseText || '（未能提取响应文本，请查看浏览器）';

    } catch (error) {
      console.error('❌ 获取响应失败:', error.message);
      throw error;
    }
  }

  async _extractResponseText() {
    const extractStrategies = [
      async () => {
        const allAssistant = await this.page.locator('[class*="assistant"], [data-role="assistant"], [class*="ai-message"], [class*="bot-message"]').all();
        if (allAssistant.length > 0) {
          const last = allAssistant[allAssistant.length - 1];
          return await last.innerText().catch(() => '');
        }
        return '';
      },
      async () => {
        const markdownEls = await this.page.locator('.markdown, [class*="markdown-body"], [class*="md-body"], [class*="rich-text"]').all();
        if (markdownEls.length > 0) {
          const last = markdownEls[markdownEls.length - 1];
          return await last.innerText().catch(() => '');
        }
        return '';
      },
      async () => {
        return await this.page.evaluate(() => {
          const chatContainer = document.querySelector('[class*="chat-list"], [class*="conversation"], [class*="dialogue"]');
          if (!chatContainer) return '';

          const messages = chatContainer.querySelectorAll('[class*="message"], [class*="content"]');
          if (messages.length === 0) return '';

          const lastMsg = messages[messages.length - 1];
          const text = lastMsg.innerText?.trim();
          return text && text.length > 2 ? text : '';
        });
      },
    ];

    for (const strategy of extractStrategies) {
      try {
        const text = await strategy();
        if (text && text.trim().length > 0) {
          return text.trim();
        }
      } catch { }
    }

    return '';
  }

  async close() {
    if (this.browser) {
      console.log('🔚 关闭浏览器...');
      await this.browser.close();
      this.browser = null;
      this.context = null;
      this.page = null;
    }
  }

  async keepAlive() {
    console.log('\n浏览器保持打开');
    console.log('按 Ctrl+C 退出\n');
    await new Promise(() => {});
  }
}

export async function createBrowserClient(options = {}) {
  const client = new ChatGLMBrowserClient(options);
  await client.launch();
  return client;
}
