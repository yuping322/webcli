import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import { BrowserEngine } from './core/browser-engine.js';

// 加载全局 .env
dotenv.config({ path: path.join(import.meta.dirname, '.env') });

const SESSION_ROOT = path.resolve(import.meta.dirname, '../.sessions');

export class AuthManager {
  constructor(siteAdapter) {
    this.site = siteAdapter;
    this.sessionPath = path.join(SESSION_ROOT, `${this.site.id}.json`);
    this.engine = new BrowserEngine(siteAdapter.browserOptions || {});
  }

  // 统一处理 verifySession 的返回值（支持 boolean 或 {success, user, message} 两种格式）
  normalizeVerify(result) {
    if (typeof result === 'boolean') {
      return { success: result, user: result ? '已登录' : '', message: result ? '' : '验证失败' };
    }
    if (typeof result === 'object' && result !== null) {
      const normalized = { success: !!result.success, user: result.user || '', message: result.message || '' };
      if (result.token) normalized.token = result.token;
      return normalized;
    }
    return { success: false, user: '', message: '未知返回格式' };
  }

  sanitizeCookies(cookies) {
    return cookies.map(c => {
      const copy = { ...c };
      // Playwright expects expires as float (unix timestamp in seconds) or undefined.
      // null is an object in JS, which causes "expected float, got object" error.
      if (copy.expires === null || typeof copy.expires !== 'number') {
        delete copy.expires;
      }
      // Ensure sameSite is one of top-level capitalized values
      if (copy.sameSite) {
        const s = copy.sameSite.toLowerCase();
        if (s === 'lax') copy.sameSite = 'Lax';
        else if (s === 'strict') copy.sameSite = 'Strict';
        else if (s === 'none') copy.sameSite = 'None';
      }
      return copy;
    });
  }

  async getValidSession(options = {}) {
    const { forceRefresh = false, method = 'all' } = options;

    if (!forceRefresh) {
      const session = this.loadSession();
      if (session && session.cookies) {
        const relevantCookies = this.filterCookiesByDomain(session.cookies);
        if (relevantCookies.length === 0) {
          console.log(`⚠️ [${this.site.id}] 缓存 Session 中没有匹配的 Cookie（domain: ${this.site.domain}），将重新提取`);
        } else {
          console.log(`🔍 [${this.site.id}] 正在验证缓存 Session...`);
      const v = this.normalizeVerify(await this.site.verifySession(relevantCookies, session));
      if (v.success) {
        console.log(`✅ [${this.site.id}] 缓存验证成功: ${v.user}`);
        // Persist token from verify result back to session file for subsequent auth
        if (v.token && (!session.token || session.token !== v.token)) {
          session.token = v.token;
          fs.writeFileSync(this.sessionPath, JSON.stringify(session, null, 2));
        }
        return relevantCookies;
      }
      if (this.isNetworkError(v.message)) {
        console.warn(`⚠️ [${this.site.id}] 无法连接服务器验证缓存，继续尝试其他登录方式`);
        // 不直接 return，而是继续执行后面的登录流程
      } else {
        console.log(`⚠️ [${this.site.id}] 缓存已失效: ${v.message}`);
      }
        }
      }
    }

    let cookies = null;

    if (method === 'local' || method === 'all') {
      cookies = await this.tryLocalExtraction();
      if (cookies) return cookies;
    }

    if (method === 'auto' || method === 'all') {
      cookies = await this.tryAutomatedLogin();
      if (cookies) return cookies;
    }

    // Manual login disabled - only browser extraction + automated login
    // if (method === 'manual' || method === 'all') {
    //   return await this.tryManualCapture();
    // }

    throw new Error(`无法获取 [${this.site.id}] 的有效会话。`);
  }

  loadSession() {
    if (!fs.existsSync(this.sessionPath)) return null;
    return JSON.parse(fs.readFileSync(this.sessionPath, 'utf8'));
  }

  isNetworkError(msg) {
    return msg.includes('fetch failed') || msg.includes('ENOTFOUND') || msg.includes('ECONNREFUSED') || msg.includes('ETIMEDOUT') || msg.includes('ERR_CONNECTION') || msg.includes('NS_ERROR_CONNECTION') || msg.includes('net::ERR');
  }

  filterCookiesByDomain(cookies) {
    if (!cookies || cookies.length === 0) return [];
    const domain = this.site.domain;
    return cookies.filter(c => {
      const cookieDomain = c.domain || '';
      return cookieDomain.includes(domain) || domain.includes(cookieDomain.replace(/^\./, ''));
    });
  }

  async saveSessionWithVerify(cookies, url = '', extraData = {}) {
    console.log(`🛡️ [${this.site.id}] 正在执行最终验证...`);
    const v = this.normalizeVerify(await this.site.verifySession(cookies, extraData));

    let loggedIn = v.success;
    const isNetErr = !v.success && this.isNetworkError(v.message);

    if (isNetErr) {
      console.warn(`⚠️ [${this.site.id}] 无法连接服务器验证 (${v.message})，直接使用本地 Cookie`);
      loggedIn = true;
    } else if (!v.success) {
      console.error(`❌ [${this.site.id}] 验证失败: ${v.message}`);
      return false;
    }

    const data = {
      cookies,
      timestamp: Date.now(),
      capturedAt: new Date().toISOString(),
      url,
      user: v.user || (isNetErr ? 'local-extract' : 'unknown'),
      token: v.token || null,
      login: {
        loggedIn,
        mode: 'auth-manager',
        verified: v.success, // 新增：明确标记是否经过验证
        message: isNetErr ? '网络不可达，未经验证' : v.message
      },
      ...extraData
    };
    if (!fs.existsSync(SESSION_ROOT)) fs.mkdirSync(SESSION_ROOT, { recursive: true });
    fs.writeFileSync(this.sessionPath, JSON.stringify(data, null, 2));
    console.log(`💾 [${this.site.id}] Session 已存档。`);
     return true;
   }

  async tryLocalExtraction() {
    console.log(`🔍 [${this.site.id}] 尝试从本地浏览器提取...`);

    if (this.site.localExtractWithBrowser) {
      try {
        const result = await this.site.localExtractWithBrowser();
        const cookies = Array.isArray(result) ? result : result?.cookies;
        const extraData = (result && !Array.isArray(result) && result.localStorage) ? { localStorage: result.localStorage } : {};
        if (cookies && cookies.length > 0) {
          const success = await this.saveSessionWithVerify(cookies, this.site.loginUrl, extraData);
          if (success) return cookies;
        }
      } catch (e) {
        console.warn(`⚠️ [${this.site.id}] 浏览器提取失败: ${e.message}`);
      }
    }

    const extractorPath = path.join(import.meta.dirname, 'core/extractor.py');
    try {
      const output = execSync(`python3 "${extractorPath}" "${this.site.domain}"`, { encoding: 'utf8' });
      const cookies = JSON.parse(output);
      if (cookies && cookies.length > 0) {
        const success = await this.saveSessionWithVerify(cookies, this.site.loginUrl);
        if (success) return cookies;
      }
    } catch (e) {
      console.warn(`⚠️ [${this.site.id}] 本地提取失败: ${e.message}`);
    }
    return null;
  }

  async tryAutomatedLogin() {
    if (this.site.apiLogin) {
      console.log(`🤖 [${this.site.id}] 尝试执行 API 登录...`);
      try {
        const cookies = await this.site.apiLogin(process.env);
        if (cookies && cookies.length > 0) {
          const success = await this.saveSessionWithVerify(cookies, this.site.loginUrl);
          if (success) return cookies;
        }
      } catch (e) {
        console.warn(`⚠️ [${this.site.id}] API 登录失败: ${e.message}`);
      }
    }

    console.log(`🤖 [${this.site.id}] 尝试执行浏览器自动化登录...`);
    const { browser, context } = await this.engine.launchContext();
    const page = await context.newPage();
    try {
      await page.goto(this.site.loginUrl, { waitUntil: 'load', timeout: 60000 });
      await this.site.automatedLogin(page, process.env);
      
const loggedIn = await this.site.checkLoggedIn(page);
      if (loggedIn) {
        if (this.site.dashboardUrl) {
          await page.goto(this.site.dashboardUrl, { waitUntil: 'networkidle', timeout: 15000 });
        }
        const cookies = this.site.cookieDomains
          ? await context.cookies(this.site.cookieDomains)
          : await context.cookies();
        const success = await this.saveSessionWithVerify(cookies, page.url());
        if (success && this.site.extractExtraAuthData) {
          try {
            const extraData = await this.site.extractExtraAuthData(page, context) || {};
            if (extraData && Object.keys(extraData).length > 0) {
              const session = this.loadSession();
              if (session) {
                Object.assign(session, extraData);
                fs.writeFileSync(this.sessionPath, JSON.stringify(session, null, 2));
              }
            }
          } catch (e) {
            console.warn(`⚠️ [${this.site.id}] 提取额外认证数据失败: ${e.message}`);
          }
        }
        if (success) return cookies;
      }
    } catch (e) {
      if (e.message?.includes('未发现') || e.message?.includes('credential') || e.message?.includes('账号')) {
        throw new Error(`[${this.site.id}] 缺少登录凭证: ${e.message}`);
      }
      console.warn(`⚠️ [${this.site.id}] 浏览器登录失败: ${e.message}`);
      if (e.message?.includes('Timeout') || e.message?.includes('ERR_CONNECTION') || e.message?.includes('NS_ERROR_CONNECTION') || e.message?.includes('net::ERR')) {
        console.warn(`💡 提示: 无法连接 ${this.site.domain}，请尝试设置 HTTPS_PROXY 环境变量`);
        console.warn(`   export HTTPS_PROXY=http://127.0.0.1:7890`);
      }
    } finally {
      await browser.close();
    }
    return null;
  }

  async tryManualCapture() {
    console.log(`👋 [${this.site.id}] 需要手动登录。正在启动浏览器...`);
    const browser = await this.engine.launchHeaded();
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      await page.goto(this.site.loginUrl, { timeout: 60000 });
    } catch (e) {
      console.warn(`⚠️ [${this.site.id}] 页面加载超时: ${e.message}`);
      if (e.message?.includes('Timeout') || e.message?.includes('ERR_CONNECTION') || e.message?.includes('net::ERR')) {
        console.warn(`💡 提示: 无法连接 ${this.site.domain}，请检查网络或设置 HTTPS_PROXY 环境变量`);
        console.warn(`   export HTTPS_PROXY=http://127.0.0.1:7890`);
      }
      console.warn(`⚠️ 浏览器可能显示空白页面，请确认能访问 ${this.site.domain} 后再登录`);
    }

    console.log('\n=========================================');
    console.log(`请在打开的浏览器中完成 [${this.site.name}] 的登录。`);
    console.log('脚本将等待您登录成功并完成验证...');
    console.log('=========================================\n');

    return new Promise((resolve, reject) => {
      let isSaving = false;

      const doSaveAndExit = async (cookies, url, message = '手动登录成功，Cookie 已存档。') => {
        if (isSaving) return;
        isSaving = true;
        clearInterval(checkInterval);
        clearTimeout(timeoutId);

        let extraData = {};
        if (this.site.extractExtraAuthData) {
          try {
            extraData = await this.site.extractExtraAuthData(page, context) || {};
          } catch (e) {
            console.warn(`⚠️ [${this.site.id}] 提取额外认证数据失败: ${e.message}`);
          }
        }

        const data = {
          cookies,
          timestamp: Date.now(),
          capturedAt: new Date().toISOString(),
          url,
          user: 'manual-login',
          login: {
            loggedIn: true,
            mode: 'manual'
          },
          ...extraData
        };
        const fs = (await import('node:fs')).default;
        const SESSION_ROOT = this.sessionPath.replace(/\/[^/]+$/, '');
        if (!fs.existsSync(SESSION_ROOT)) fs.mkdirSync(SESSION_ROOT, { recursive: true });
        fs.writeFileSync(this.sessionPath, JSON.stringify(data, null, 2));
        console.log(`💾 [${this.site.id}] ${message}`);

        await browser.close().catch(() => {});
        resolve(cookies);
      };

      const trySaveCookiesBeforeExit = async (reason) => {
        if (isSaving) return;
        isSaving = true;
        clearInterval(checkInterval);
        clearTimeout(timeoutId);

        try {
          const cookies = this.site.cookieDomains
            ? await context.cookies(this.site.cookieDomains)
            : await context.cookies();
          if (cookies && cookies.length > 0) {
            let extraData = {};
            if (this.site.extractExtraAuthData) {
              try {
                extraData = await this.site.extractExtraAuthData(page, context) || {};
              } catch (e) {
                console.warn(`⚠️ [${this.site.id}] 提取额外认证数据失败: ${e.message}`);
              }
            }

            const data = {
              cookies,
              timestamp: Date.now(),
              capturedAt: new Date().toISOString(),
              url: this.site.loginUrl,
              user: 'manual-login',
              login: {
                loggedIn: true,
                mode: 'manual'
              },
              ...extraData
            };
            const fs = (await import('node:fs')).default;
            const SESSION_ROOT = this.sessionPath.replace(/\/[^/]+$/, '');
            if (!fs.existsSync(SESSION_ROOT)) fs.mkdirSync(SESSION_ROOT, { recursive: true });
            fs.writeFileSync(this.sessionPath, JSON.stringify(data, null, 2));
            console.log(`💾 [${this.site.id}] 浏览器退出前已保存 Cookie。`);
            resolve(cookies);
            return;
          }
        } catch (e) {
          // 无法获取 cookie
        }
        reject(new Error(reason));
      };

      const checkInterval = setInterval(async () => {
        if (isSaving) return;
        try {
          if (!browser.isConnected() || page.isClosed()) {
            await trySaveCookiesBeforeExit('浏览器已被手动关闭。');
            return;
          }

          if (await this.site.checkLoggedIn(page)) {
            const cookies = this.site.cookieDomains
              ? await context.cookies(this.site.cookieDomains)
              : await context.cookies();
            await doSaveAndExit(cookies, page.url());
          }
        } catch (e) {
          if (
            e.message.includes('Target page, context or browser has been closed') ||
            e.message.includes('Browser has been closed') ||
            e.message.includes('has been closed')
          ) {
            await trySaveCookiesBeforeExit('浏览器已被手动关闭。');
            return;
          }
        }
      }, 3000);

      const timeoutId = setTimeout(async () => {
        if (isSaving) return;
        await trySaveCookiesBeforeExit('手动登录超时（5分钟）');
      }, 300000);
    });
  }

  async testSessionHeaded() {
    const session = this.loadSession();
    if (!session || !session.cookies) {
      console.error(`❌ [${this.site.id}] 找不到本地 Session，请先登录。`);
      return;
    }

    // Filter cookies to only include those relevant to the target domain
    const domain = this.site.domain;
    const relevantCookies = session.cookies.filter(c => {
      const cookieDomain = c.domain || '';
      return cookieDomain.includes(domain) || domain.includes(cookieDomain.replace(/^\./, ''));
    });

    if (relevantCookies.length === 0) {
      console.error(`❌ [${this.site.id}] Session 中没有找到与 ${domain} 相关的 Cookie。`);
      return;
    }

    console.log(`📺 [${this.site.id}] 正在启动视觉验证浏览器...`);
    const browser = await this.engine.launchHeaded();
    const context = await browser.newContext();
    const targetUrl = this.site.dashboardUrl || this.site.loginUrl;

    // Create the page first so context has a security origin
    const page = await context.newPage();

    // Add cookies after page creation to ensure Playwright can validate them against an origin
    await context.addCookies(this.sanitizeCookies(relevantCookies));

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });

    // Use postNavigateRestore to ensure all necessary localStorage keys are set
    // This is especially important for sites like Kimi that need multiple keys
    if (this.site.postNavigateRestore) {
      try {
        await this.site.postNavigateRestore(page, context, this.sanitizeCookies(relevantCookies), session);
      } catch (e) {
        console.warn(`⚠️ [${this.site.id}] postNavigateRestore 失败: ${e.message}`);
      }
    } else if (session.localStorage && typeof session.localStorage === 'object') {
      // Fallback: inject localStorage directly
      try {
        await page.evaluate((lsData) => {
          for (const [k, v] of Object.entries(lsData)) {
            try { localStorage.setItem(k, v); } catch {}
          }
        }, session.localStorage);
      } catch (e) {
        console.warn(`⚠️ [${this.site.id}] localStorage 注入失败: ${e.message}`);
      }
    }
    if (this.site.detectLoggedOutHint) {
      try {
        if (await this.site.detectLoggedOutHint(page)) {
          console.warn(`⚠️ [${this.site.id}] 页面显示"登录以同步历史会话"，当前 Session 未恢复为完整登录态。`);
        } else if (this.site.checkLoggedIn && await this.site.checkLoggedIn(page)) {
          console.log(`✅ [${this.site.id}] 页面检测为已登录。`);
        } else {
          console.warn(`⚠️ [${this.site.id}] 未检测到明确已登录状态。`);
        }
      } catch (e) {
        console.warn(`⚠️ [${this.site.id}] 视觉状态检测失败: ${e.message}`);
      }
    }

    console.log('\n=========================================');
    console.log(`正在查看 [${this.site.name}] 的视觉状态。`);
    console.log('如果页面显示已登录，说明 Session 正确。');
    console.log('请在看清楚后手动关闭浏览器。');
    console.log('=========================================\n');

    await Promise.race([
      page.waitForEvent('close', { timeout: 0 }),
      browser.contexts()[0]?.waitForEvent('close', { timeout: 0 }) || new Promise(() => {})
    ]);
    await browser.close();
  }

  async importCookies(jsonString) {
    try {
      const raw = JSON.parse(jsonString);
      const cookies = Array.isArray(raw) ? raw : (raw.cookies || []);
      if (cookies.length === 0) throw new Error('无效的 Cookie JSON 格式');
      
      const success = await this.saveSessionWithVerify(cookies, 'manual-import');
      if (success) {
        console.log(`✅ [${this.site.id}] 手动导入并验证成功！`);
        return cookies;
      }
    } catch (e) {
      console.error(`❌ 导入失败: ${e.message}`);
      throw e;
    }
  }
}
