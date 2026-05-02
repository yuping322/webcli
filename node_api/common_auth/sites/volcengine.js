export default {
  id: 'volcengine',
  name: 'Volcengine',
  domain: 'console.volcengine.com',
  loginUrl: 'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat',
  dashboardUrl: 'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return { success: false, message: 'No cookies provided' };
    }

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    try {
      const resp = await fetch(
        'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/api/chat/list',
        {
          headers: {
            'Cookie': cookieHeader,
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
            'Referer': 'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat'
          }
        }
      );

      if (resp.status === 401 || resp.status === 403) {
        return { success: false, message: 'Cookie 已失效' };
      }

      if (!resp.ok) {
        return { success: false, message: `验证失败: ${resp.status}` };
      }

      const text = await resp.text();
      // If response is HTML shell, session is not truly valid for API calls
      if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
        return { success: false, message: 'Session expired (returned HTML instead of API data)' };
      }

      // Try parse JSON; if it contains NotLogin, session is invalid
      let data;
      try { data = JSON.parse(text); } catch { data = null; }
      if (data && data.ResponseMetadata?.Error?.Code === 'NotLogin') {
        return { success: false, message: 'Cookie 已失效 (NotLogin)' };
      }

      return {
        success: true,
        user: 'volcengine-user',
        message: 'Session 验证成功'
      };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/auth/login') || url.includes('/signin')) return false;

      await page.waitForTimeout(3000);
      const chatInput = await page.$(
        'textarea, [placeholder*="输入"], [placeholder*="发送"], [class*="chat-input"], [class*="composer"]'
      );
      return !!chatInput;
    } catch (e) {
      const url = page.url();
      return !url.includes('/auth') && !url.includes('/signin') && !url.includes('/login');
    }
  },

  async extractExtraAuthData(page, context) {
    await page.goto(
      'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat',
      { waitUntil: 'networkidle', timeout: 30000 }
    );
    await page.waitForTimeout(3000);

    const result = await page.evaluate(() => {
      try {
        const cookies = document.cookie.split(';').reduce((acc, c) => {
          const [name, value] = c.trim().split('=');
          if (name && value) acc[name] = value;
          return acc;
        }, {});
        return { cookies };
      } catch (e) {
        return { cookies: {} };
      }
    });

    const extraData = {};
    if (result.cookies) {
      Object.entries(result.cookies).forEach(([name, value]) => {
        console.log(`   Cookie: ${name}`);
      });
    }

    return extraData;
  },

  async automatedLogin(page, credentials) {
    const username = credentials.VOLCENGINE_USERNAME || credentials.VOLCENGINE_EMAIL;
    const password = credentials.VOLCENGINE_PASSWORD;

    if (!username || !password) throw new Error('未发现 Volcengine 账号凭证');

    console.log('🔑 正在执行 Volcengine 自动填表登录...');

    await page.waitForTimeout(3000);

    const emailInput = await page.$('input[type="text"], input[name="username"], input[placeholder*="邮箱"], input[placeholder*="账号"]');
    if (emailInput) {
      await emailInput.fill(username);
      console.log('   ✓ 已填写账号');
      await page.waitForTimeout(500);
    }

    const passwordInput = await page.$('input[type="password"]');
    if (passwordInput) {
      await passwordInput.fill(password);
      console.log('   ✓ 已填写密码');
      await page.waitForTimeout(500);

      const submitBtn = await page.$(
        'button[type="submit"], button:has-text("登录"), button:has-text("Sign in")'
      );
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(8000);
  }
};
