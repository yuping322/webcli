import { createProxyFetch } from '../../common/proxy-utils.js';
import { chromium } from 'playwright';

const _fetch = createProxyFetch();

export default {
  id: 'gemini',
  name: 'Gemini',
  domain: '.google.com',
  loginUrl: 'https://gemini.google.com/',
  dashboardUrl: 'https://gemini.google.com/app',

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
        domain: c.domain || '.google.com',
        path: c.path || '/',
        secure: c.secure ?? true,
        httpOnly: c.httpOnly ?? false
      })));

      await page.goto('https://gemini.google.com/app', {
        waitUntil: 'load',
        timeout: 30000
      });

      const url = page.url();
      if (url.includes('/signin') || url.includes('accounts.google.com')) {
        await browser.close();
        return { success: false, message: '未登录 (被重定向到登录页)' };
      }

      const chatInput = await page.$('textarea[placeholder*="Enter"], textarea, .chat-input, [aria-label*="Enter"]');
      if (chatInput) {
        await browser.close();
        return { success: true, user: 'gemini-user', message: 'Session 验证成功' };
      }

      const pageContent = await page.content();
      if (pageContent.includes('gemini') || pageContent.includes('Gemini')) {
        await browser.close();
        return { success: true, user: 'gemini-user', message: 'Session 验证成功' };
      }

      await browser.close();
      return { success: false, message: '无法确认登录状态' };

    } catch (e) {
      await browser.close().catch(() => {});
      const msg = e.message || '';
      if (msg.includes('fetch failed') || msg.includes('ENOTFOUND') || msg.includes('ECONNREFUSED') ||
          msg.includes('ETIMEDOUT') || msg.includes('ERR_CONNECTION') || msg.includes('net::ERR') ||
          msg.includes('aborted due to timeout') || msg.includes('timeout') || msg.includes('Timeout')) {
        console.warn(`⚠️ [gemini] 验证超时，信任已提取的 Cookie`);
        return { success: true, user: 'gemini-user', message: '验证超时，信任本地 Cookie' };
      }
      return { success: false, message: `验证请求失败: ${msg}` };
    }
  },

  async checkLoggedIn(page) {
    try {
      const chatInput = await page.$('textarea[placeholder*="Enter"], textarea, .chat-input');
      const signInBtn = await page.$('button:has-text("Sign in"), a:has-text("Sign in")');
      return !!chatInput && !signInBtn;
    } catch (e) {
      const url = page.url();
      return !url.includes('/signin') && !url.includes('/accounts.google.com');
    }
  },

  async automatedLogin(page, credentials) {
    const username = credentials.GEMINI_USERNAME || credentials.GOOGLE_EMAIL;
    const password = credentials.GEMINI_PASSWORD || credentials.GOOGLE_PASSWORD;

    if (!username || !password) throw new Error('未发现 Google/Gemini 账号凭证');

    console.log('🔑 正在执行 Gemini 自动填表登录...');

    await page.waitForTimeout(3000);

    const signInBtn = await page.$('button:has-text("Sign in"), a:has-text("Sign in")');
    if (signInBtn) {
      await signInBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const emailInput = await page.$('input[type="email"], input[name="email"]');
    if (emailInput) {
      await emailInput.fill(username);
      console.log('   ✓ 已填写邮箱');
      await page.waitForTimeout(500);

      const nextBtn = await page.$('button:has-text("Next"), button[type="submit"]');
      if (nextBtn) await nextBtn.click();
      await page.waitForTimeout(3000);
    }

    const passwordInput = await page.$('input[type="password"]');
    if (passwordInput) {
      await passwordInput.fill(password);
      console.log('   ✓ 已填写密码');
      await page.waitForTimeout(500);

      const nextBtn = await page.$('button:has-text("Next"), button[type="submit"]');
      if (nextBtn) await nextBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(5000);
  }
};
