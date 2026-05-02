import { chromium } from 'playwright';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const chromeUserDataDir = path.join(os.homedir(), 'Library/Application Support/Google/Chrome');
const chromeProfileDirectory = process.env.KIMI_CHROME_PROFILE || 'Default';

function toPlaywrightCookies(cookies) {
  return cookies.map(c => {
    const pc = {
      name: c.name,
      value: c.value,
      domain: c.domain || 'www.kimi.com',
      path: c.path || '/',
    };
    if (typeof c.expires === 'number' && !Number.isNaN(c.expires) && c.expires > 0) {
      pc.expires = c.expires;
    }
    if (c.httpOnly !== undefined) pc.httpOnly = !!c.httpOnly;
    if (c.secure !== undefined) pc.secure = !!c.secure;
    if (c.sameSite) {
      const s = c.sameSite.charAt(0).toUpperCase() + c.sameSite.slice(1).toLowerCase();
      if (['Strict', 'Lax', 'None'].includes(s)) pc.sameSite = s;
    }
    return pc;
  });
}

function getAccessToken(cookies, sessionData) {
  if (sessionData?.localStorage?.access_token) return sessionData.localStorage.access_token;
  const kimiAuth = cookies?.find(c => c.name === 'kimi-auth');
  if (kimiAuth?.value) return kimiAuth.value;
  return null;
}

export default {
  id: 'kimi',
  name: 'Kimi',
  domain: 'kimi.com',
  loginUrl: 'https://www.kimi.com/',
  dashboardUrl: 'https://www.kimi.com/',

  async verifySession(cookies, sessionData = {}) {
    if ((!cookies || cookies.length === 0) && !sessionData?.localStorage?.access_token) {
      return { success: false, message: '无 Cookie 且无 access_token' };
    }

    const httpResult = await this._verifyViaHttp(cookies, sessionData);
    if (httpResult !== null) return httpResult;

    return this._verifyViaBrowser(cookies, sessionData);
  },

  async _verifyViaHttp(cookies, sessionData = {}) {
    const accessToken = getAccessToken(cookies, sessionData);
    if (!accessToken) return null;

    try {
      const resp = await fetch('https://www.kimi.com/api/user', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'User-Agent': sessionData.userAgent || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
          'Accept': 'application/json',
          'Referer': 'https://www.kimi.com/',
        },
        signal: AbortSignal.timeout(10000),
      });

      if (resp.status === 401 || resp.status === 403) {
        return { success: false, message: 'access_token 已失效 (HTTP 401/403)' };
      }

      if (resp.ok) {
        const text = await resp.text();
        try {
          const d = JSON.parse(text);
          if (d.is_anonymous) {
            return { success: false, message: 'access_token 标识为匿名用户' };
          }
          const userName = d.name || 'kimi-user';
          return { success: true, user: userName, message: 'HTTP 验证成功' };
        } catch {
          return { success: false, message: 'API 响应解析失败' };
        }
      }

      return null;
    } catch (e) {
      if (e.name === 'TimeoutError' || e.message?.includes('fetch failed') || e.message?.includes('ENOTFOUND') || e.message?.includes('ECONNREFUSED')) {
        return null;
      }
      return { success: false, message: `HTTP 验证异常: ${e.message}` };
    }
  },

  async _verifyViaBrowser(cookies, sessionData = {}) {
    let browser = null;
    try {
      browser = await chromium.launch({ headless: true });
      const ctx = await browser.newContext();
      if (cookies?.length > 0) await ctx.addCookies(toPlaywrightCookies(cookies));

      const lsData = { ...(sessionData?.localStorage || {}) };
      const accessToken = getAccessToken(cookies, sessionData);
      if (accessToken) {
        if (!lsData['access_token']) lsData['access_token'] = accessToken;
        if (!lsData['kimi-auth']) lsData['kimi-auth'] = accessToken;
        if (!lsData['token']) lsData['token'] = accessToken;
      }

      if (Object.keys(lsData).length > 0) {
        await ctx.addInitScript((data) => {
          for (const [k, v] of Object.entries(data)) {
            try { window.localStorage.setItem(k, v); } catch {}
          }
        }, lsData);
      }

      const page = await ctx.newPage();
      await page.goto('https://www.kimi.com/', { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(3000);

      const loggedIn = await this._checkLoggedInOnPage(page);
      if (!loggedIn) return { success: false, message: 'Session 已失效' };

      const userName = await page.evaluate(async () => {
        const token = localStorage.getItem('access_token') || localStorage.getItem('kimi-auth');
        if (!token) return null;
        try {
          const r = await fetch('https://www.kimi.com/api/user', {
            headers: { 'Authorization': 'Bearer ' + token },
          });
          if (r.ok) {
            const d = await r.json();
            if (d.is_anonymous) return null;
            return d.name || 'kimi-user';
          }
        } catch {}
        return null;
      });

      return { success: true, user: userName || 'kimi-user', message: 'Browser 验证成功' };
    } catch (e) {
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
        const token = localStorage.getItem('access_token') || localStorage.getItem('kimi-auth');
        if (!token) return false;
        try {
          const r = await fetch('https://www.kimi.com/api/user?t=' + Date.now(), {
            headers: { 'Authorization': 'Bearer ' + token },
          });
          if (r.ok) {
            const d = await r.json();
            return !d.is_anonymous && !!d.id;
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
      // Wait a bit for the page to fully render
      await page.waitForTimeout(1000);
      const bodyText = await page.evaluate(() => {
        return document.body?.innerText || '';
      });
      // Only return true if the logged out hint is clearly visible
      // and not just part of loading state
      return bodyText.includes('登录以同步历史会话');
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
    if (cookies?.length > 0) await context.addCookies(toPlaywrightCookies(cookies));
    if (sessionData?.localStorage && typeof sessionData.localStorage === 'object') {
      await context.addInitScript((lsData) => {
        for (const [k, v] of Object.entries(lsData)) {
          try { window.localStorage.setItem(k, v); } catch {}
        }
      }, sessionData.localStorage);
    }
  },

  async inspectPageAuth(page) {
    try {
      const result = await page.evaluate(async () => {
        const token = localStorage.getItem('access_token') || localStorage.getItem('kimi-auth');
        if (!token) return { isAnonymous: true, userName: null, userId: null, userOk: false };
        try {
          const r = await fetch('https://www.kimi.com/api/user?t=' + Date.now(), {
            headers: { 'Authorization': 'Bearer ' + token },
          });
          if (r.ok) {
            const d = await r.json();
            return {
              isAnonymous: !!d.is_anonymous,
              userName: d.name || null,
              userId: d.id || null,
              userOk: true,
            };
          }
          return { isAnonymous: true, userName: null, userId: null, userOk: false };
        } catch {
          return { isAnonymous: true, userName: null, userId: null, userOk: false };
        }
      });

      const title = await page.title().catch(() => '');
      const url = page.url();
      const loggedOutHint = await this.detectLoggedOutHint(page);

      return {
        title,
        url,
        userOk: result.userOk,
        isAnonymous: result.isAnonymous,
        userName: result.userName,
        userId: result.userId,
        loggedOutHint,
      };
    } catch {
      return { title: '', url: '', userOk: false, isAnonymous: true, userName: null, userId: null, loggedOutHint: false };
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
        console.warn('   ⚠️ Chrome 当前 Profile 的 Kimi 页面显示"登录以同步历史会话"，不是完整登录态');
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
        if (localStorageData.access_token) {
          console.log(`   ✓ access_token 存在 (长度: ${localStorageData.access_token.length})`);
        } else {
          console.warn(`   ⚠️ localStorage 中没有 access_token`);
        }
      } catch (e) {
        console.warn(`   ⚠️ localStorage 提取失败: ${e.message}`);
      }

      if (wasChromeRunning) {
        console.log(`   🔄 重启 Chrome（之前已退出）...`);
        await pContext.close();
        pContext = null;
        (await import('child_process')).execSync('open -a "Google Chrome"', { timeout: 5000 });
      }

      return { cookies, localStorage: localStorageData, authInfo };
    } finally {
      if (pContext) await pContext.close().catch(() => {});
    }
  },

  async postNavigateRestore(page, context, cookies, sessionData) {
    const lsData = { ...(sessionData?.localStorage || {}) };
    const accessToken = getAccessToken(cookies, sessionData);
    if (accessToken) {
      if (!lsData['access_token']) lsData['access_token'] = accessToken;
      if (!lsData['kimi-auth']) lsData['kimi-auth'] = accessToken;
      if (!lsData['token']) lsData['token'] = accessToken;
    }

    if (Object.keys(lsData).length > 0) {
      await page.evaluate((data) => {
        for (const [k, v] of Object.entries(data)) {
          try { localStorage.setItem(k, v); } catch {}
        }
      }, lsData);
    }

    if (cookies?.length > 0) await context.addCookies(toPlaywrightCookies(cookies));

    // Wait for the page to recognize the localStorage changes
    // Don't reload as it can disrupt the session
    await page.waitForTimeout(2000);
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
