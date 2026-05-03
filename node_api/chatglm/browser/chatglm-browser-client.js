import { chromium } from 'playwright';

const DEFAULT_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36';

export class ChatGLMBrowserClient {
  constructor(options = {}) {
    this.headless = options.headless !== undefined ? options.headless : false;
    this.cookies = options.cookies || [];
    this.browser = null;
    this.context = null;
    this.page = null;
    this.model = options.model || 'glm-5.1';
    this._closing = false;
  }

  _sanitizeCookies(cookies) {
    return cookies.map(c => {
      const copy = { ...c };
      // Playwright requires expires as float or undefined
      if (copy.expires === null || typeof copy.expires !== 'number') {
        delete copy.expires;
      }
      // Playwright requires sameSite to be capitalized or undefined
      if (copy.sameSite) {
        const s = String(copy.sameSite).toLowerCase();
        if (s === 'lax') copy.sameSite = 'Lax';
        else if (s === 'strict') copy.sameSite = 'Strict';
        else if (s === 'none') copy.sameSite = 'None';
        else delete copy.sameSite;
      }
      // Ensure required fields exist with defaults
      if (!copy.path) copy.path = '/';
      if (copy.httpOnly === undefined || copy.httpOnly === null) copy.httpOnly = false;
      if (copy.secure === undefined || copy.secure === null) copy.secure = true;
      return copy;
    });
  }

  async launch() {
    console.log('🚀 启动浏览器...');

    const launchOptions = {
      headless: this.headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        process.env.HTTP_PROXY ? `--proxy-server=${process.env.HTTP_PROXY}` : '',
        process.env.HTTPS_PROXY ? `--proxy-server=${process.env.HTTPS_PROXY}` : ''
      ].filter(Boolean)
    };

    this.browser = await chromium.launch(launchOptions);

    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: DEFAULT_USER_AGENT,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai'
    });

    this.page = await this.context.newPage();

    this.page.on('crash', () => {
      if (!this._closing) console.warn('⚠️ 页面崩溃 (crash)');
    });
    this.page.on('close', () => {
      if (!this._closing) console.warn('⚠️ 页面被关闭 (close)');
    });
    this.context.on('close', () => {
      if (!this._closing) console.warn('⚠️ Context 被关闭');
    });

    // Ensure browser cleanup on process exit to avoid orphaned Chromium processes (SIGKILL / exit 137)
    const cleanup = async () => {
      await this.close().catch(() => {});
    };
    process.once('exit', cleanup);
    process.once('SIGINT', () => { cleanup().finally(() => process.exit(0)); });
    process.once('SIGTERM', () => { cleanup().finally(() => process.exit(0)); });

    // 先导航到目标域名，再注入 cookies（确保 domain 匹配正确）
    await this.page.goto('https://chatglm.cn/', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    await this.page.waitForTimeout(2000);

    // 注入 cookies
    if (this.cookies.length > 0) {
      const sanitized = this._sanitizeCookies(this.cookies);
      console.log(`🍪 注入 ${sanitized.length} 个 cookies...`);
      try {
        await this.context.addCookies(sanitized);
        console.log('✅ Cookies 注入完成');
      } catch (e) {
        console.warn(`⚠️ Cookies 注入失败: ${e.message}`);
      }
      // 刷新页面使 cookies 生效
      await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
      await this.page.waitForTimeout(3000);
    }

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

    console.log('✅ 浏览器就绪');
  }

  async checkLogin() {
    const url = this.page.url();

    if (url.includes('/login') || url.includes('/passport') || url.includes('/signin')) {
      return false;
    }

    try {
      // 检测聊天输入框（不是登录表单中的输入框）
      const hasChatInput = await this.page.locator('textarea:not([type="password"]), [contenteditable="true"]').first().isVisible({ timeout: 3000 }).catch(() => false);
      if (!hasChatInput) return false;

      // 进一步验证：检查是否存在发送按钮或聊天界面特征
      const hasSendButton = await this.page.locator('button[class*="send"], button:has-text("发送"), button[class*="submit"]').first().isVisible({ timeout: 2000 }).catch(() => false);
      const hasChatContainer = await this.page.locator('[class*="chat"], [class*="conversation"], [class*="dialog"]').first().isVisible({ timeout: 2000 }).catch(() => false);

      return hasSendButton || hasChatContainer || hasChatInput;
    } catch {
      return false;
    }
  }

  async _ensurePageOpen() {
    if (!this.page || this.page.isClosed()) {
      throw new Error('页面已关闭，需要重新启动浏览器');
    }
    try {
      await this.page.evaluate(() => document.title);
    } catch {
      throw new Error('页面已断开，需要重新启动浏览器');
    }
  }

  async sendMessage(message, options = {}) {
    if (!this.page) {
      throw new Error('浏览器未启动，请先调用 launch()');
    }

    await this._ensurePageOpen();

    const model = options.model || this.model;
    console.log(`📤 发送消息到 ${model}...`);
    console.log(`📝 内容: ${message.substring(0, 50)}${message.length > 50 ? '...' : ''}`);

    // 发送前确保页面稳定
    await this.page.waitForTimeout(1000);
    await this._ensurePageOpen();

    try {
      await this._findAndFillInput(message);
    } catch (e) {
      console.error(`   ❌ 填充输入失败: ${e.message}`);
      // 尝试截图保存诊断信息
      try {
        const url = this.page.url();
        console.error(`   当前 URL: ${url}`);
      } catch {}
      throw e;
    }

    await this._clickSendButton();

    console.log('⏳ 等待响应...');

    const response = await this._waitForResponse();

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
    await this._ensurePageOpen();

    const inputSelectors = [
      '#prompt-textarea',
      '[data-testid="prompt-textarea"]',
      'textarea[placeholder*="输入"]',
      'textarea[placeholder*="发送"]',
      'textarea[placeholder*="Ask"]',
      'textarea:not([type="password"])',
      '[contenteditable="true"]',
      '[contenteditable="plaintext-only"]',
      'input[type="text"][placeholder*="输入"]',
      '[class*="chat-input"]',
      '[class*="message-input"]',
      '[role="textbox"]',
    ];

    let inputElement = null;
    let foundSelector = '';
    for (const selector of inputSelectors) {
      try {
        await this._ensurePageOpen();
        inputElement = await this.page.waitForSelector(selector, { timeout: 3000, state: 'visible' });
        if (inputElement) {
          foundSelector = selector;
          console.log(`   ✓ 找到输入框: ${selector}`);
          break;
        }
      } catch {
        continue;
      }
    }

    if (!inputElement) {
      // 尝试获取页面 HTML 片段用于诊断
      let pageInfo = '';
      try {
        const url = this.page.url();
        const title = await this.page.title();
        pageInfo = ` (URL: ${url}, Title: ${title})`;
      } catch {}
      throw new Error(`未找到输入框，请确认已登录${pageInfo}`);
    }

    await this._ensurePageOpen();
    await inputElement.focus();
    await this.page.waitForTimeout(300);

    const contenteditable = await inputElement.getAttribute('contenteditable');
    if (contenteditable === 'true' || contenteditable === 'plaintext-only') {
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

    await this.page.waitForTimeout(1000);
  }

  async _waitForResponse(timeout = 120000) {
    try {
      await this.page.waitForTimeout(2000);

      console.log('   ⏳ 等待生成完成...');

      // 策略1：等待"停止"按钮消失（说明生成完成）
      try {
        await this.page.waitForFunction(() => {
          const stopBtn = document.querySelector('[class*="stop"], button:has-text("停止"), button:has-text("Stop")');
          return !stopBtn || stopBtn.offsetParent === null;
        }, { timeout: 30000 });
      } catch {
        // 未检测到"停止"按钮，继续
      }

      // 策略2：智能轮询——等待响应文本出现并稳定
      const startTime = Date.now();
      let lastResponse = '';
      let stableCount = 0;

      while (Date.now() - startTime < timeout) {
        await this.page.waitForTimeout(1500);
        const currentResponse = await this._extractResponseText();

        if (currentResponse && currentResponse.length > 10) {
          if (currentResponse === lastResponse) {
            stableCount++;
            if (stableCount >= 2) {
              console.log('   ✅ 响应内容已稳定');
              break;
            }
          } else {
            stableCount = 0;
            lastResponse = currentResponse;
          }
        }

        // 检查是否还在生成中
        const stillGenerating = await this.page.evaluate(() => {
          const stopBtn = document.querySelector('[class*="stop"], button:has-text("停止"), button:has-text("Stop"), [class*="generating"]');
          return stopBtn && stopBtn.offsetParent !== null;
        }).catch(() => false);

        if (!stillGenerating && lastResponse.length > 10) {
          stableCount++;
          if (stableCount >= 1) break;
        }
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
      // 策略1：ChatGLM 专用 AI 回复容器
      async () => {
        const selectors = [
          '[class*="answer"]', '[class*="reply"]', '[class*="response"]',
          '[class*="assistant"]', '[data-role="assistant"]', '[class*="ai-message"]',
          '[class*="bot-message"]', '[class*="model-response"]', '[class*="chat-item"]'
        ];
        for (const sel of selectors) {
          const els = await this.page.locator(sel).all();
          if (els.length > 0) {
            const last = els[els.length - 1];
            const text = await last.innerText().catch(() => '');
            if (text.length > 10) return text;
          }
        }
        return '';
      },
      // 策略2：Markdown / 富文本内容
      async () => {
        const selectors = [
          '.markdown', '[class*="markdown-body"]', '[class*="md-body"]',
          '[class*="rich-text"]', '[class*="content-body"]', '[class*="message-content"]'
        ];
        for (const sel of selectors) {
          const els = await this.page.locator(sel).all();
          if (els.length > 0) {
            const last = els[els.length - 1];
            const text = await last.innerText().catch(() => '');
            if (text.length > 10) return text;
          }
        }
        return '';
      },
      // 策略3：通过 document 获取最后的消息内容
      async () => {
        return await this.page.evaluate(() => {
          // 先尝试找聊天容器内的消息
          const chatContainers = document.querySelectorAll(
            '[class*="chat-list"], [class*="conversation"], [class*="dialogue"], [class*="message-list"], [class*="chat-box"], [class*="session"]'
          );
          for (const container of chatContainers) {
            const messages = container.querySelectorAll(
              '[class*="message"], [class*="content"], [class*="bubble"], [class*="answer"], [class*="reply"]'
            );
            if (messages.length > 0) {
              const lastMsg = messages[messages.length - 1];
              const text = lastMsg.innerText?.trim();
              if (text && text.length > 10) return text;
            }
          }

          // 兜底：获取页面上最长的非品牌、非导航文本块
          const allDivs = document.querySelectorAll('div, article, section');
          let best = '';
          for (const el of allDivs) {
            const text = el.innerText?.trim();
            if (!text || text.length < 30 || text.length > 50000) continue;

            // 排除品牌名和导航类
            const lower = text.toLowerCase();
            if ((text === 'ChatGLM' || text === '智谱清言') && text.length < 20) continue;
            if (el.closest('nav, header, footer, [class*="nav"], [class*="header"], [class*="footer"], [class*="sidebar"]')) continue;

            // 排除包含常见 UI 文本的容器
            if (text.includes('登录') && text.length < 50) continue;
            if (text.includes('发送') && text.length < 50) continue;
            if (text.includes('停止') && text.length < 50) continue;

            // 优先选择段落多、长度适中的文本
            const paragraphs = el.querySelectorAll('p, li, h1, h2, h3, h4, pre, code');
            if (paragraphs.length > 0 && text.length > best.length) {
              best = text;
            }
          }
          return best;
        });
      },
    ];

    for (let i = 0; i < extractStrategies.length; i++) {
      try {
        await this._ensurePageOpen();
        const text = await extractStrategies[i]();
        if (text && text.trim().length > 10) {
          return text.trim();
        }
      } catch (e) {
        // 策略失败，继续下一个
      }
    }

    return '';
  }

  async close() {
    this._closing = true;
    try {
      if (this.page && !this.page.isClosed()) {
        await this.page.close();
      }
    } catch (e) {
      if (!this._closing) {
        console.warn('⚠️ 关闭页面时出错:', e.message);
      }
    }
    try {
      if (this.context) {
        await this.context.close();
      }
    } catch (e) {
      if (!this._closing) {
        console.warn('⚠️ 关闭 Context 时出错:', e.message);
      }
    }
    try {
      if (this.browser && this.browser.isConnected()) {
        await this.browser.close();
      }
    } catch (e) {
      if (!this._closing) {
        console.warn('⚠️ 关闭浏览器时出错:', e.message);
      }
    }
    this.page = null;
    this.browser = null;
    this.context = null;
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
