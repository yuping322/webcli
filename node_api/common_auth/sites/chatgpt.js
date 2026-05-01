import { createProxyFetch } from '../../common/proxy-utils.js';
import { chromium } from 'playwright';

const _fetch = createProxyFetch();

export default {
  id: 'chatgpt',
  name: 'ChatGPT',
  domain: 'chatgpt.com',
  loginUrl: 'https://chatgpt.com/auth/login',
  dashboardUrl: 'https://chatgpt.com/',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return { success: false, message: '无 Cookie' };
    }

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

    const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
    const browser = await chromium.launch({
      headless: true,
      args: proxy ? [`--proxy-server=${proxy}`] : []
    });

    try {
      const context = await browser.newContext();
      const page = await context.newPage();

      await context.addCookies(cookies.map(c => ({
        name: c.name,
        value: c.value,
        domain: c.domain || 'chatgpt.com',
        path: c.path || '/',
        secure: c.secure ?? true,
        httpOnly: c.httpOnly ?? false
      })));

      await page.goto('https://chatgpt.com/', {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });

      const url = page.url();
      if (url.includes('/auth/login') || url.includes('/signup') || url.includes('/auth/')) {
        await browser.close();
        return { success: false, message: '未登录 (被重定向到登录页)' };
      }

      const chatInput = await page.$('[data-testid="chat-input"], textarea[placeholder*="Message"], textarea');
      if (chatInput) {
        await browser.close();
        return { success: true, user: 'chatgpt-user', message: 'Session 验证成功' };
      }

      const pageContent = await page.content();
      if (pageContent.includes('chatgpt') || pageContent.includes('ChatGPT')) {
        await browser.close();
        return { success: true, user: 'chatgpt-user', message: 'Session 验证成功' };
      }

      await browser.close();
      return { success: false, message: '无法确认登录状态' };

    } catch (e) {
      await browser.close().catch(() => {});
      const msg = e.message || '';
      if (msg.includes('fetch failed') || msg.includes('ENOTFOUND') || msg.includes('ECONNREFUSED') ||
          msg.includes('ETIMEDOUT') || msg.includes('ERR_CONNECTION') || msg.includes('net::ERR') ||
          msg.includes('aborted due to timeout') || msg.includes('timeout') || msg.includes('Timeout')) {
        console.warn(`⚠️ [chatgpt] 验证超时，信任已提取的 Cookie`);
        return { success: true, user: 'chatgpt-user', message: '验证超时，信任本地 Cookie' };
      }
      return { success: false, message: `验证请求失败: ${msg}` };
    }
  },

async checkLoggedIn(page) {
    const url = page.url();
    if (url.includes('/auth/login') || url.includes('/signup') || url.includes('/auth/')) return false;

    try {
      const chatInput = await page.$('[data-testid="chat-input"], textarea[placeholder*="Message"], textarea');
      return !!chatInput;
    } catch (e) {
      return !url.includes('/auth');
    }
  },

  async extractExtraAuthData(page, context) {
    try {
      const localStorage = await page.evaluate(() => {
        const data = {};
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          data[key] = window.localStorage.getItem(key);
        }
        return data;
      });
      return { localStorage };
    } catch {
      return {};
    }
  },

  async localExtractWithBrowser() {
    const { chromium } = await import('playwright');
    const os = await import('os');
    const path = await import('path');

    const chromeProfilePath = path.default.join(os.default.homedir(),
      'Library', 'Application Support', 'Google', 'Chrome', 'Default');

    console.log(`   🔑 使用 Chrome profile: ${chromeProfilePath}`);

    let context = null;
    try {
      context = await chromium.launchPersistentContext(chromeProfilePath, {
        headless: true,
        args: ['--disable-blink-features=AutomationControlled']
      });
    } catch (e) {
      console.warn(`   ⚠️ 无法打开 Chrome profile（Chrome 可能正在运行）: ${e.message}`);
      console.log(`   💡 请关闭 Chrome 后重试，或使用 --method=manual 手动登录`);
      throw e;
    }

    try {
      const pages = context.pages();
      const page = pages.length > 0 ? pages[0] : await context.newPage();

      console.log(`   🌐 正在打开 ChatGPT...`);
      await page.goto('https://chatgpt.com/', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(5000);

      const url = page.url();
      if (url.includes('/auth/login') || url.includes('/signup') || url.includes('/auth/')) {
        console.log(`   ⚠️ 检测到未登录（当前 URL: ${url}），等待登录（最多 3 分钟）...`);
        for (let i = 0; i < 18; i++) {
          await page.waitForTimeout(10000);
          const currentUrl = page.url();
          if (!currentUrl.includes('/auth/login') && !currentUrl.includes('/signup') && !currentUrl.includes('/auth/')) {
            console.log(`   ✓ 检测到登录成功`);
            break;
          }
        }
      } else {
        console.log(`   ✓ 检测到已登录`);
      }

      const cookies = await context.cookies();
      let localStorageData = {};
      try {
        localStorageData = await page.evaluate(() => {
          const data = {};
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            data[key] = window.localStorage.getItem(key);
          }
          return data;
        });
        console.log(`   ✓ 从 localStorage 提取到 ${Object.keys(localStorageData).length} 个键`);
      } catch (e) {
        console.warn(`   ⚠️ localStorage 提取失败: ${e.message}`);
      }

      return { cookies, localStorage: localStorageData };
    } finally {
      if (context) await context.close();
    }
  },

  async restoreSession(page, context, cookies, sessionData) {
    await context.addCookies(cookies);

    const sessionTokenCookie = cookies.find(c =>
      c.name === '__Secure-next-auth.session-token.0' ||
      c.name === '__Secure-next-auth.session-token'
    );

    if (sessionTokenCookie) {
      await page.evaluate((token) => {
        try { localStorage.setItem('nextauth.session-token', token); } catch {}
      }, sessionTokenCookie.value);
    }

    if (sessionData?.localStorage && typeof sessionData.localStorage === 'object') {
      await page.evaluate((lsData) => {
        for (const [k, v] of Object.entries(lsData)) {
          try { localStorage.setItem(k, v); } catch {}
        }
      }, sessionData.localStorage);
    }

    try {
      await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    } catch (e) {
      // ignore
    }
  },

  async postNavigateRestore(page, context, cookies, sessionData) {
    await page.waitForTimeout(2000);

    const sessionTokenCookie = cookies.find(c =>
      c.name === '__Secure-next-auth.session-token.0' ||
      c.name === '__Secure-next-auth.session-token'
    );

    if (sessionTokenCookie) {
      await page.evaluate((token) => {
        try { localStorage.setItem('nextauth.session-token', token); } catch {}
      }, sessionTokenCookie.value);
    }

    if (sessionData?.localStorage && typeof sessionData.localStorage === 'object') {
      await page.evaluate((lsData) => {
        for (const [k, v] of Object.entries(lsData)) {
          try { localStorage.setItem(k, v); } catch {}
        }
      }, sessionData.localStorage);
    }

    try {
      await context.addCookies(cookies);
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
    } catch (e) {
      const msg = e.message || '';
      if (msg.includes('Target page') || msg.includes('browser has been closed') || msg.includes('closed')) {
        console.warn(`⚠️ [chatgpt] 页面在 restore 时关闭，跳过 reload`);
        return;
      }
      console.warn(`⚠️ [chatgpt] postNavigateRestore reload 失败: ${msg}`);
    }
  },

  async automatedLogin(page, credentials) {
    const username = credentials.CHATGPT_USERNAME || credentials.OPENAI_EMAIL;
    const password = credentials.CHATGPT_PASSWORD || credentials.OPENAI_PASSWORD;

    if (!username || !password) throw new Error('未发现 ChatGPT 账号凭证');

    console.log('🔑 正在执行 ChatGPT 自动填表登录...');

    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("Log in"), button:has-text("登录"), a:has-text("Log in")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(2000);
    }

    const emailInput = await page.$('input[type="email"], input[name="email"], input[id="email"]');
    if (emailInput) {
      await emailInput.fill(username);
      console.log('   ✓ 已填写邮箱');
      await page.waitForTimeout(500);

      const continueBtn = await page.$('button:has-text("Continue"), button[type="submit"], button:has-text("Next")');
      if (continueBtn) await continueBtn.click();
      await page.waitForTimeout(2000);
    }

    const passwordInput = await page.$('input[type="password"], input[name="password"]');
    if (passwordInput) {
      await passwordInput.fill(password);
      console.log('   ✓ 已填写密码');
      await page.waitForTimeout(500);

      const submitBtn = await page.$('button:has-text("Continue"), button[type="submit"], button:has-text("Log in")');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(5000);
  }
};