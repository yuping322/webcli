import fs from 'node:fs';
import path from 'node:path';
import { SESSION_FILE } from '../paths.js';
import { ensureAuth } from '../../common_auth/auto-login.js';
import { RiceQuantNotebookClient } from './ricequant-notebook-client.js';
import { BrowserEngine } from '../../common_auth/core/browser-engine.js';

function resolveSessionFile(sessionFile) {
  return path.resolve(sessionFile || SESSION_FILE);
}

function isSessionExpired(sessionData) {
  if (!sessionData?.capturedAt) return true;
  const capturedAt = new Date(sessionData.capturedAt);
  const now = new Date();
  const hoursSinceCapture = (now - capturedAt) / (1000 * 60 * 60);
  return hoursSinceCapture > 24 * 7;
}

function hasValidCookies(sessionData) {
  if (!sessionData?.cookies || !Array.isArray(sessionData.cookies)) return false;
  const now = Date.now() / 1000;
  const validCookies = sessionData.cookies.filter(cookie => {
    if (cookie.name === 'RQSESSION' || cookie.name === 'session') return true;
    if (cookie.expires && cookie.expires > 0 && cookie.expires < now) return false;
    return true;
  });
  return validCookies.length >= 2;
}

async function fetchNotebookCookiesAndState(notebookUrl, existingCookies, sessionFile) {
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
    
    // Use the tree view to get proper cookies and pageState, not /lab
    const visitUrl = notebookUrl.includes('/lab') 
      ? notebookUrl.replace('/lab', '/tree') 
      : notebookUrl;
    
    console.warn('   访问 notebook URL:', visitUrl);
    await page.goto(visitUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);
    console.warn('   页面 URL:', page.url());
    console.warn('   页面 title:', await page.title());
    
    // 提取 pageState
    const pageState = await page.evaluate(() => {
      const state = { url: window.location.href };
      
      if (document.body) {
        state.bodyDataset = { ...document.body.dataset };
      }

      try {
        if (window.Jupyter) {
          state.notebook = {
            baseUrl: window.Jupyter.notebook?.base_url || window.Jupyter?.base_url
          };
        }
      } catch (e) {}
      
      return state;
    });

    const cookies = await context.cookies();
    
    // 更新 session 文件
    const session = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
    session.cookies = cookies;
    session.pageState = pageState;
    session.directNotebookUrl = page.url();
    session.timestamp = Date.now();
    fs.writeFileSync(sessionFile, JSON.stringify(session, null, 2));

    return { cookies, pageState };
  } finally {
    await browser.close();
  }
}

export async function ensureRiceQuantNotebookSession(options = {}) {
  const sessionFile = resolveSessionFile(options.sessionFile);
  let notebookUrl = options.notebookUrl;

  if (!notebookUrl) {
    if (fs.existsSync(sessionFile)) {
      try {
        const sessionData = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
        notebookUrl = sessionData.directNotebookUrl || sessionData.notebookUrl;
        if (notebookUrl) {
          console.warn(`从 session 文件读取 notebookUrl: ${notebookUrl}`);
        }
      } catch {}
    }
  }

  if (!notebookUrl) {
    throw new Error('ensureRiceQuantNotebookSession 缺少 notebookUrl');
  }

  if (fs.existsSync(sessionFile) && !options.forceRefresh) {
    try {
      const sessionData = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));

      if (!isSessionExpired(sessionData) && sessionData.login?.loggedIn && hasValidCookies(sessionData)) {
        console.warn('✓ 使用现有 session（未过期）');
        console.warn(`  Session 文件: ${sessionFile}`);
        console.warn(`  Session 时间: ${sessionData.capturedAt}`);

        const client = new RiceQuantNotebookClient({
          sessionFile,
          notebookUrl,
          outputRoot: options.outputRoot
        });

        try {
          const xsrfToken = client.xsrfToken;
          const hasValidXsrf = xsrfToken && xsrfToken.length > 0;
          const hasValidSession = client.cookieJar.some(c =>
            c.name === 'jupyterhub-session-id' ||
            c.name === 'jupyterhub-hub-login' ||
            c.name === 'jupyterhub-user-user_497381'
          );

          if (hasValidXsrf && hasValidSession) {
            console.warn('✓ Session 验证成功（cookies有效）');
            return {
              sessionFile,
              refreshed: false,
              reason: 'existing-session-valid'
            };
          } else {
            throw new Error('缺少必要的认证 cookies');
          }
        } catch (verifyError) {
          console.warn(`✗ Session 验证失败: ${verifyError.message}`);
          console.warn('  需要重新登录...');
        }
      } else {
        if (isSessionExpired(sessionData)) {
          console.warn('✗ Session 已过期（超过7天）');
        } else if (!sessionData.login?.loggedIn) {
          console.warn('✗ Session 未登录');
        } else if (!hasValidCookies(sessionData)) {
          console.warn('✗ Session cookies 无效');
        }
      }
    } catch (error) {
      console.warn(`✗ 读取 session 失败: ${error.message}`);
    }
  }

  console.warn('开始获取新 session...');
  const auth = await ensureAuth('ricequant', {
    forceRefresh: true,
    method: 'all'
  });

  // 访问 notebook URL 获取 cookies 和 pageState
  console.warn('🔍 访问 notebook 页面获取 jupyter cookies 和 pageState...');
  await fetchNotebookCookiesAndState(notebookUrl, auth.cookies, auth.sessionFile);

  return {
    sessionFile: auth.sessionFile,
    refreshed: true,
    reason: 'captured-new-session',
    cookies: auth.cookies
  };
}