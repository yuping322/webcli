export default {
  id: 'kimi',
  name: 'Kimi',
  domain: 'kimi.com',
  loginUrl: 'https://kimi.com/',
  dashboardUrl: 'https://kimi.com/',

  async verifySession(cookies) {
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    try {
      const resp = await fetch('https://www.kimi.com/api/user', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
        }
      });

      if (resp.ok) {
        const json = await resp.json();
        return {
          success: true,
          user: json.data?.user_name || json.data?.username || 'kimi-user',
          message: 'Session 验证成功'
        };
      }

      if (resp.status === 401 || resp.status === 403) {
        return { success: false, message: 'Cookie 已失效' };
      }

      return { success: false, message: `验证失败: ${resp.status}` };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/auth/login') || url.includes('/signin')) return false;

      const chatInput = await page.$('textarea, [placeholder*="输入"], .chat-input, [class*="composer"]');
      return !!chatInput;
    } catch (e) {
      const url = page.url();
      return !url.includes('/auth') && !url.includes('/signin');
    }
  },

  async extractExtraAuthData(page, context) {
    await page.goto('https://www.kimi.com/api/config', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);

    const result = await page.evaluate(() => {
      try {
        const scripts = document.querySelectorAll('script');
        for (const script of scripts) {
          const text = script.textContent || '';
          const tokenMatch = text.match(/(?:access_token|session_token|token)\s*[=:]\s*["']([^"']+)["']/i);
          if (tokenMatch) return { token: tokenMatch[1] };
        }
      } catch (e) {}
      return { token: null };
    });

    if (result.token) {
      console.log(`   ✓ 提取到 token`);
      return { token: result.token };
    }

    console.warn(`   ⚠️ 未找到额外认证数据`);
    return { token: null };
  },

  async automatedLogin(page, credentials) {
    const username = credentials.KIMI_USERNAME || credentials.KIMI_EMAIL;
    const password = credentials.KIMI_PASSWORD;

    if (!username || !password) throw new Error('未发现 Kimi 账号凭证');

    console.log('🔑 正在执行 Kimi 自动填表登录...');

    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("登录"), a:has-text("登录"), button:has-text("Sign in")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="邮箱"], input[placeholder*="手机"]');
    if (emailInput) {
      await emailInput.fill(username);
      console.log('   ✓ 已填写账号');
      await page.waitForTimeout(500);

      const nextBtn = await page.$('button:has-text("下一步"), button:has-text("Next"), button[type="submit"]');
      if (nextBtn) await nextBtn.click();
      await page.waitForTimeout(3000);
    }

    const passwordInput = await page.$('input[type="password"]');
    if (passwordInput) {
      await passwordInput.fill(password);
      console.log('   ✓ 已填写密码');
      await page.waitForTimeout(500);

      const submitBtn = await page.$('button:has-text("登录"), button:has-text("Sign in"), button[type="submit"]');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(5000);
  }
};