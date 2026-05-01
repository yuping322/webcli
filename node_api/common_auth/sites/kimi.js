import { chromium } from 'playwright';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const chromeUserDataDir = path.join(os.homedir(), 'Library/Application Support/Google/Chrome');
const chromeProfileDirectory = process.env.KIMI_CHROME_PROFILE || 'Default';

export default {
  id: 'kimi',
  name: 'Kimi',
  domain: 'kimi.com',
  loginUrl: 'https://www.kimi.com/',
  dashboardUrl: 'https://www.kimi.com/',

  async verifySession(cookies, sessionData = {}) {
    if (!cookies || cookies.length === 0) return { success: false, message: '无 Cookie' };

    let browser = null;
    try {
      browser = await chromium.launch({ headless: true });
      const ctx = await browser.newContext();
      const sanitizedCookies = cookies.map(c => ({
        name: c.name,
        value: c.value,
        domain: c.domain || 'www.kimi.com',
        path: c.path || '/',
        secure: c.secure ?? true,
      }));
      await ctx.addCookies(sanitizedCookies);
      if (sessionData?.localStorage && typeof sessionData.localStorage === 'object') {
        await ctx.addInitScript((lsData) => {
          for (const [k, v] of Object.entries(lsData)) {
            try { window.localStorage.setItem(k, v); } catch {}
          }
        }, sessionData.localStorage);
      }
      const page = await ctx.newPage();
      await page.goto('https://www.kimi.com/', { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(3000);

      const kimiAuth = cookies.find(c => c.name === 'kimi-auth');
      if (kimiAuth?.value) {
        await page.evaluate((token) => {
          try { localStorage.setItem('kimi-auth', token); } catch {}
          try { localStorage.setItem('token', token); } catch {}
        }, kimiAuth.value);
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(2000);
      }

      const loggedIn = await this._checkLoggedInOnPage(page);
      if (!loggedIn) return { success: false, message: 'Cookie 已失效' };

      const userName = await page.evaluate(async () => {
        try {
          const r = await fetch('https://www.kimi.com/api/user', { credentials: 'include' });
          if (r.ok) {
            const d = await r.json();
            if (d.is_anonymous) return null;
            return d.name || d.data?.user_name || d.data?.username || 'kimi-user';
          }
        } catch {}
        return null;
      });

      return { success: true, user: userName || 'kimi-user', message: 'Session 验证成功' };
    } catch (e) {
      if (e.message.includes('Timeout') || e.message.includes('ERR_CONNECTION') ||
          e.message.includes('net::ERR') || e.message.includes('fetch failed')) {
        return { success: true, user: 'kimi-user', message: '验证超时，信任本地 Cookie' };
      }
      return { success: false, message: e.message };
    } finally {
      if (browser) await browser.close().catch(() => {});
    }
  },

  async _checkLoggedInOnPage(page) {
    try {
      const result = await page.evaluate(async () => {
        const bodyText = document.body?.innerText || '';
        if (bodyText.includes('登录以同步历史会话')) return false;
        try {
          const r = await fetch('https://www.kimi.com/api/user?t=' + Date.now(), { credentials: 'include' });
          if (r.ok) {
            const d = await r.json();
            return !d.is_anonymous && !!(d.id || d.data?.id);
          }
          return false;
        } catch {
          return false;
        }
      });
      return result;
    } catch {
      return false;
    }
  },

  async checkLoggedIn(page) {
    return this._checkLoggedInOnPage(page);
  },

  async detectLoggedOutHint(page) {
    try {
      return await page.evaluate(() => {
        const bodyText = document.body?.innerText || '';
        return bodyText.includes('登录以同步历史会话');
      });
    } catch {
      return false;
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

  async restoreSession(page, context, cookies, sessionData) {
    await context.addCookies(cookies);
    if (sessionData?.localStorage && typeof sessionData.localStorage === 'object') {
      await context.addInitScript((lsData) => {
        for (const [k, v] of Object.entries(lsData)) {
          try { window.localStorage.setItem(k, v); } catch {}
        }
      }, sessionData.localStorage);
    }
  },

  async localExtractWithBrowser() {
    console.log(`   🔑 Chrome user data: ${chromeUserDataDir}`);
    console.log(`   🔑 Chrome profile: ${chromeProfileDirectory}`);

    let wasChromeRunning = false;
    try {
      const busy = (await import('child_process')).execSync('pgrep -x "Google Chrome"', { encoding: 'utf8', timeout: 3000 }).trim();
      if (busy) {
        wasChromeRunning = true;
        console.log(`   ⚠️ Chrome 正在运行，正在退出 Chrome...`);
        (await import('child_process')).execSync('osascript -e \'tell application "Google Chrome" to quit\'', { timeout: 5000 });
        for (let i = 0; i < 30; i++) {
          try {
            (await import('child_process')).execSync('pgrep -x "Google Chrome"', { encoding: 'utf8', timeout: 1000 });
            await new Promise(r => setTimeout(r, 500));
          } catch { break; }
        }
        console.log(`   ✓ Chrome 已退出`);
      }
    } catch {}

    let pContext = null;
    try {
      pContext = await chromium.launchPersistentContext(chromeUserDataDir, {
        headless: true,
        args: [
          `--profile-directory=${chromeProfileDirectory}`,
          '--disable-blink-features=AutomationControlled',
          '--no-sandbox'
        ]
      });

      const pages = pContext.pages();
      const page = pages.length > 0 ? pages[0] : await pContext.newPage();

      console.log(`   🌐 正在打开 Kimi...`);
      await page.goto('https://www.kimi.com/', { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(5000);

      const authInfo = await this.inspectPageAuth(page);
      console.log(`   🧭 页面: ${authInfo.title || '-'} (${authInfo.url || '-'})`);
      console.log(`   🧪 /api/user: ok=${authInfo.userOk}, anonymous=${authInfo.isAnonymous}, user=${authInfo.userName || authInfo.userId || '-'}`);
      if (authInfo.loggedOutHint) {
        console.warn('   ⚠️ Chrome 当前 Profile 的 Kimi 页面显示“登录以同步历史会话”，不是完整登录态');
      }

      const cookies = await pContext.cookies();
      console.log(`   ✓ 提取到 ${cookies.length} 个 Cookie`);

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
        console.log(`   ✓ localStorage 提取到 ${Object.keys(localStorageData).length} 个键`);
      } catch (e) {
        console.warn(`   ⚠️ localStorage 提取失败: ${e.message}`);
      }

      let storageState = null;
      try {
        storageState = await pContext.storageState();
        console.log(`   ✓ storageState 提取到 ${storageState.cookies?.length || 0} 个 Cookie / ${storageState.origins?.length || 0} 个 Origin`);
      } catch (e) {
        console.warn(`   ⚠️ storageState 提取失败: ${e.message}`);
      }

      if (wasChromeRunning) {
        console.log(`   🔄 重启 Chrome（之前已退出）...`);
        await pContext.close();
        pContext = null;
        (await import('child_process')).execSync('open -a "Google Chrome"', { timeout: 5000 });
      }

      return { cookies, localStorage: localStorageData, storageState, authInfo };
    } finally {
      if (pContext) await pContext.close().catch(() => {});
    }
  },

  async postNavigateRestore(page, context, cookies, sessionData) {
    const kimiAuth = cookies.find(c => c.name === 'kimi-auth');
    if (kimiAuth?.value) {
      await page.evaluate((token) => {
        try { localStorage.setItem('kimi-auth', token); } catch {}
        try { localStorage.setItem('token', token); } catch {}
      }, kimiAuth.value);
    }

    if (sessionData?.localStorage && typeof sessionData.localStorage === 'object') {
      await page.evaluate((lsData) => {
        for (const [k, v] of Object.entries(lsData)) {
          try { localStorage.setItem(k, v); } catch {}
        }
      }, sessionData.localStorage);
    }

    await context.addCookies(cookies);
    await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
  },

  async automatedLogin(page, credentials) {
    const username = credentials.KIMI_USERNAME || credentials.KIMI_EMAIL;
    const password = credentials.KIMI_PASSWORD;
    if (!username || !password) throw new Error('未发现 Kimi 账号凭证');

    console.log('🔑 正在执行 Kimi 自动填表登录...');
    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("登录"), a:has-text("登录")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="邮箱"]');
    if (emailInput) {
      await emailInput.fill(username);
      console.log('   ✓ 已填写邮箱');
      await page.waitForTimeout(500);
    } else {
      const phoneInput = await page.$('input[placeholder*="手机"]');
      if (phoneInput) {
        await phoneInput.fill(username);
        console.log('   ✓ 已填写手机号');
        await page.waitForTimeout(500);
      }
    }

    const passwordInput = await page.$('input[type="password"]');
    if (passwordInput) {
      await passwordInput.fill(password);
      console.log('   ✓ 已填写密码');
      await page.waitForTimeout(500);
      const submitBtn = await page.$('button:has-text("登录"), button[type="submit"]');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(8000);
  }
};