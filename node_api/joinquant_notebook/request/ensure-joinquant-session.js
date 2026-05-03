import fs from 'node:fs';
import path from 'node:path';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { BrowserEngine } from '../../common_auth/core/browser-engine.js';
import { SESSION_FILE, DEFAULT_NOTEBOOK_URL } from '../paths.js';
import { JoinQuantClient } from './joinquant-client.js';

function resolveSessionFile(sessionFile) {
  return path.resolve(sessionFile || SESSION_FILE);
}

async function manualResearchLogin(notebookUrl) {
  console.warn('👤 启动浏览器进行手动研究页面登录...');
  console.warn('   请在浏览器中登录 JoinQuant 并授权研究页面');
  const engine = new BrowserEngine({ headless: false });
  const { browser, context } = await engine.launchContext([]);
  const page = await context.newPage();
  await page.goto(notebookUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

  let attempts = 0;
  const maxAttempts = 120;
  while (attempts < maxAttempts) {
    await page.waitForTimeout(3000);
    const currentUrl = page.url();
    console.warn(`   当前页面: ${currentUrl}`);

    if (currentUrl.includes('/user/login') || currentUrl.includes('/user/login/index')) {
      console.warn('   检测到登录页，请完成登录...');
    } else if (currentUrl.includes('/hub/login') || currentUrl.includes('/hub/api/oauth2/authorize')) {
      console.warn('🔐 检测到 OAuth 授权页面，正在自动授权...');
      await page.waitForTimeout(1000);
      const authorizeBtn = page.locator('button:has-text("Authorize"), button:has-text("授权"), input:has-text("Authorize")');
      if (await authorizeBtn.count() > 0) {
        await authorizeBtn.first().click({ force: true });
        console.warn('   ✓ 已点击授权按钮');
      }
    } else if (currentUrl.includes('/notebooks/') || currentUrl.includes('/tree/')) {
      console.warn('   ✓ 已进入 notebook 页面，正在获取 cookies...');
      const cookies = await context.cookies();
      await browser.close();
      return cookies;
    }
    attempts++;
  }
  await browser.close();
  throw new Error('手动登录超时（2分钟），请重新运行命令');
}

async function fetchXsrfCookie(notebookUrl, existingCookies) {
  const engine = new BrowserEngine({ headless: true });
  const { browser, context } = await engine.launchContext([]);
  try {
    const sanitizedCookies = existingCookies.map(c => {
      let expires = -1;
      if (typeof c.expires === 'number' && !Number.isNaN(c.expires)) {
        expires = c.expires;
      } else if (c.expires instanceof Date) {
        expires = c.expires.getTime() / 1000;
      }
      return {
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path || '/',
        expires,
        httpOnly: !!c.httpOnly,
        secure: !!c.secure,
        sameSite: (c.sameSite || 'Lax').charAt(0).toUpperCase() + (c.sameSite || 'Lax').slice(1).toLowerCase()
      };
    });
    await context.addCookies(sanitizedCookies);
    const page = await context.newPage();
    
    console.warn('   访问 notebook URL:', notebookUrl);
    await page.goto(notebookUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);
    console.warn('   页面 URL:', page.url());
    console.warn('   页面 title:', await page.title());

    const currentUrl = page.url();
    if (currentUrl.includes('/user/login') || currentUrl.includes('/user/login/index')) {
      throw new Error('Notebook 页面重定向到登录页，当前 session 对 research 域无效，请先在浏览器中访问研究页面并登录');
    }

    if (currentUrl.includes('/hub/login') || currentUrl.includes('/hub/api/oauth2/authorize')) {
      console.warn('🔐 检测到 OAuth 授权页面，正在自动授权...');
      await page.waitForTimeout(1000);
      const authorizeBtn = page.locator('button:has-text("Authorize"), button:has-text("授权"), input:has-text("Authorize")');
      if (await authorizeBtn.count() > 0) {
        await authorizeBtn.first().click({ force: true });
        console.warn('   ✓ 已点击授权按钮');
        await page.waitForURL(url => !url.includes('/hub/login') && !url.includes('/hub/api/oauth2/authorize'), { timeout: 15000 }).catch(() => null);
        await page.waitForTimeout(3000);
      } else {
        console.warn('   ⚠️ 未找到授权按钮，页面内容:', await page.content().then(c => c.slice(0, 500)));
      }
      console.warn('   授权后页面 URL:', page.url());
    }
    
    await page.waitForTimeout(2000);
    const cookies = await context.cookies();
    if (Array.isArray(cookies)) {
      const jupyterCookies = cookies.filter(c => String(c.name).toLowerCase().includes('jupyter'));
      console.warn('   Jupyter cookies after visit:', jupyterCookies.map(c => c.name).join(', '));
    } else {
      console.warn('   Cookies type:', typeof cookies);
    }
    return cookies;
  } finally {
    await browser.close();
  }
}

export async function ensureJoinQuantSession(options = {}) {
  const sessionFile = resolveSessionFile(options.sessionFile);
  let notebookUrl = options.notebookUrl;

  if (!notebookUrl && fs.existsSync(sessionFile)) {
    try {
      const sessionData = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
      notebookUrl = sessionData.directNotebookUrl || sessionData.notebookUrl;
    } catch {
    }
  }

  if (!notebookUrl) {
    notebookUrl = DEFAULT_NOTEBOOK_URL;
  }

  if (fs.existsSync(sessionFile) && !options.forceRefresh) {
    try {
      const client = new JoinQuantClient({
        sessionFile,
        notebookUrl,
        outputRoot: options.outputRoot
      });
      await client.getNotebookMetadata();
      return {
        sessionFile,
        refreshed: false,
        reason: 'existing-session-valid'
      };
    } catch (error) {
      const msg = String(error?.stack || error?.message || error || '');
      if (!/(ENOENT|Unexpected token|缺少 `_xsrf` cookie|请求失败 401|请求失败 403|接口未返回 JSON|Failed to fetch|fetch failed|ECONNRESET|socket hang up|404)/i.test(msg)) {
        return {
          sessionFile,
          refreshed: false,
          reason: 'existing-session-valid-but-target-notebook-missing'
        };
      }
    }
  }

  console.warn('🔐 通过统一认证获取 JoinQuant 登录态...');
  const auth = await ensureAuth('joinquant', {
    forceRefresh: true,
    method: options.method || 'all',
  });

  const isResearchUrl = notebookUrl.includes('notebooks') || notebookUrl.includes('/research');
  if (!isResearchUrl) {
    return {
      sessionFile: auth.sessionFile,
      refreshed: true,
    };
  }

  console.warn('🔍 访问 notebook 页面获取 _xsrf cookie...');
  let updatedCookies;
  let hasXsrf = false;

  try {
    updatedCookies = await fetchXsrfCookie(notebookUrl, auth.cookies);
    hasXsrf = updatedCookies.some(c => c.name === '_xsrf' && c.domain.includes('joinquant.com'));
  } catch (e) {
    if (String(e.message).includes('重定向到登录页')) {
      console.warn('⚠️ 本地 session 对 research 页面无效，尝试自动化登录...');
    } else {
      throw e;
    }
  }

  if (!hasXsrf) {
    try {
      const automatedAuth = await ensureAuth('joinquant', {
        forceRefresh: true,
        method: 'auto',
      });
      updatedCookies = await fetchXsrfCookie(notebookUrl, automatedAuth.cookies);
      hasXsrf = updatedCookies.some(c => c.name === '_xsrf' && c.domain.includes('joinquant.com'));
      if (!hasXsrf) {
        throw new Error('自动化登录后仍未能获取 `_xsrf` cookie，请检查账号密码或 JoinQuant 页面结构是否变更');
      }
    } catch (loginErr) {
      if (String(loginErr.message).includes('缺少登录凭证')) {
        console.warn('⚠️ 未配置自动化登录凭证，尝试手动研究页面登录...');
        updatedCookies = await manualResearchLogin(notebookUrl);
        hasXsrf = updatedCookies.some(c => c.name === '_xsrf' && c.domain.includes('joinquant.com'));
        if (!hasXsrf) {
          throw new Error('手动登录后仍未能获取 `_xsrf` cookie');
        }
      } else {
        throw loginErr;
      }
    }
  }

  const session = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
  session.cookies = updatedCookies;
  session.timestamp = Date.now();
  fs.writeFileSync(sessionFile, JSON.stringify(session, null, 2));
  console.warn('✅ _xsrf cookie 已获取并更新');

  return {
    sessionFile: auth.sessionFile,
    refreshed: true,
  };
}
