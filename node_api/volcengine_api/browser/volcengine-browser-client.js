import { chromium } from 'playwright';
import { existsSync } from 'fs';

export class VolcengineBrowserClient {
  constructor(options = {}) {
    this.headless = options.headless !== undefined ? options.headless : false;
    this.sessionPath = options.sessionPath || null;
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  async launch() {
    console.log('launching browser...');

    const launchOptions = {
      headless: this.headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        `--proxy-server=${process.env.HTTP_PROXY || process.env.HTTPS_PROXY || ''}`
      ].filter(Boolean)
    };

    this.browser = await chromium.launch(launchOptions);
    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai'
    });

    this.page = await this.context.newPage();

    console.log('opening volcengine ARK console...');
    await this.page.goto('https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });

    console.log('waiting for page...');
    await this.page.waitForTimeout(5000);

    const isLoggedIn = await this.checkLogin();
    if (!isLoggedIn) {
      console.log('\nnot logged in');
      console.log('please log in in the browser, then press Enter in terminal');
      console.log('waiting for your action...\n');

      await Promise.race([
        new Promise(resolve => {
          process.stdin.once('data', () => {
            console.log('continuing...');
            resolve();
          });
        }),
        new Promise(resolve => setTimeout(resolve, 300000))
      ]);

      await this.page.reload({ waitUntil: 'networkidle' });
      await this.page.waitForTimeout(2000);

      const nowLoggedIn = await this.checkLogin();
      if (!nowLoggedIn) {
        throw new Error('still not logged in');
      }
    }

    console.log('browser ready');
  }

  async checkLogin() {
    const url = this.page.url();

    if (url.includes('/auth/') || url.includes('/signin') || url.includes('/login')) {
      return false;
    }

    try {
      const hasTextarea = await this.page.locator('textarea, [contenteditable="true"]').first().isVisible({ timeout: 3000 }).catch(() => false);
      if (hasTextarea) {
        return true;
      }

      const hasInput = await this.page.locator('input[type="text"], input[placeholder*="输入"], input[placeholder*="请输入"]').first().isVisible({ timeout: 3000 }).catch(() => false);
      if (hasInput) {
        return true;
      }

      return url.includes('console.volcengine.com');
    } catch {
      return false;
    }
  }

  async sendMessage(message, options = {}) {
    const { waitForResponse = true, timeout = 120000 } = options;

    if (!this.page) {
      throw new Error('browser not launched, call launch() first');
    }

    console.log(`sending: ${message.substring(0, 50)}${message.length > 50 ? '...' : ''}`);

    const inputSelectors = [
      'textarea',
      '[contenteditable="true"]',
      'input[type="text"]',
      'input[placeholder*="输入"]',
      'input[placeholder*="请输入"]',
      '[class*="input"]',
      '[class*="textarea"]'
    ];

    let inputElement = null;
    for (const selector of inputSelectors) {
      try {
        inputElement = await this.page.waitForSelector(selector, { timeout: 5000, state: 'visible' });
        if (inputElement) {
          console.log(`found input: ${selector}`);
          break;
        }
      } catch {
        continue;
      }
    }

    if (!inputElement) {
      throw new Error('input not found, make sure you are logged in');
    }

    await inputElement.click();
    await this.page.waitForTimeout(300);
    await inputElement.focus();

    if (await inputElement.getAttribute('contenteditable') === 'true') {
      await this.page.keyboard.type(message, { delay: 30 });
    } else {
      await inputElement.fill(message);
    }

    await this.page.waitForTimeout(500);

    const sendSelectors = [
      'button[type="submit"]',
      'button:has-text("发送")',
      'button:has-text("提交")',
      'button:has-text("Send")',
      '[class*="send"]',
      '[class*="submit"]'
    ];

    let sent = false;
    for (const selector of sendSelectors) {
      try {
        const button = await this.page.locator(selector).first();
        const isVisible = await button.isVisible({ timeout: 1000 }).catch(() => false);
        if (isVisible) {
          await button.click();
          console.log(`clicked send: ${selector}`);
          sent = true;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!sent) {
      await this.page.keyboard.press('Enter');
    }

    console.log('message sent');

    if (!waitForResponse) {
      return { sent: true };
    }

    console.log('waiting for response...');

    try {
      await this.page.waitForTimeout(3000);

      const stopSelectors = [
        'button:has-text("停止")',
        'button:has-text("Stop")',
        '[class*="stop"]'
      ];

      for (const selector of stopSelectors) {
        try {
          await this.page.waitForSelector(selector, { timeout: 2000, state: 'visible' });
          break;
        } catch { }
      }

      await this.page.waitForSelector('[class*="stop"]', {
        timeout: timeout,
        state: 'hidden'
      }).catch(() => { });

      await this.page.waitForTimeout(2000);

      const responseSelectors = [
        '[class*="message"]',
        '[class*="response"]',
        '[class*="content"]',
        'div[class*="markdown"]'
      ];

      let responseText = '';

      for (const selector of responseSelectors) {
        const elements = await this.page.locator(selector).all();
        for (const el of elements) {
          try {
            const text = await el.innerText();
            if (text && text.length > 10 && text !== message) {
              responseText = text;
              break;
            }
          } catch { }
        }
        if (responseText) break;
      }

      if (!responseText) {
        const html = await this.page.content();
        const preMatch = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
        if (preMatch) {
          responseText = preMatch[1].replace(/<[^>]+>/g, '').trim();
        }
      }

      if (!responseText) {
        responseText = await this.page.evaluate(() => {
          const pre = document.querySelector('pre');
          return pre ? pre.textContent : '';
        });
      }

      console.log('response received');

      return {
        content: responseText,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('failed to get response:', error.message);
      throw error;
    }
  }

  async close() {
    if (this.browser) {
      console.log('closing browser...');
      await this.browser.close();
      this.browser = null;
      this.context = null;
      this.page = null;
    }
  }

  async keepAlive() {
    console.log('\nbrowser staying open');
    console.log('press Ctrl+C to exit\n');
    await new Promise(() => {});
  }
}