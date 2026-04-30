export default {
  id: 'doubao',
  name: 'Doubao',
  domain: 'doubao.com',
  loginUrl: 'https://www.doubao.com/chat/',
  dashboardUrl: 'https://www.doubao.com/chat/',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return { success: false, message: 'No cookies provided' };
    }

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    try {
      const resp = await fetch('https://www.doubao.com/alice/user/launch', {
        method: 'POST',
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
          'Referer': 'https://www.doubao.com/chat/',
          'Content-Type': 'application/json'
        },
        body: '{}'
      });

      if (resp.ok) {
        const json = await resp.json();
        if (json && json.ret === 0) {
          const user = json.data?.user_name || json.data?.username || 'doubao-user';
          return { success: true, user, message: 'Session 验证成功' };
        }
        if (json && json.ret === 710012001) {
          return { success: false, message: '登录已过期' };
        }
        return { success: true, user: 'doubao-user', message: 'Session valid' };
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
      await page.waitForTimeout(3000);

      const loginBtn = await page.$('button:has-text("登录")');
      if (!loginBtn) {
        return true;
      }

      const loginBtnVisible = await loginBtn.isVisible().catch(() => false);
      if (!loginBtnVisible) {
        return true;
      }

      const loginBtnText = await loginBtn.textContent().catch(() => '');
      if (loginBtnText === '') return true;

      const chatInput = await page.$('textarea[placeholder*="发消息"]');
      if (chatInput) {
        const isVisible = await chatInput.isVisible().catch(() => false);
        if (isVisible) return true;
      }

      return false;
    } catch (e) {
      return false;
    }
  },

  async extractExtraAuthData(page, context) {
    await page.goto('https://www.doubao.com/chat/', { waitUntil: 'networkidle', timeout: 30000 });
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

    if (result.cookies) {
      Object.entries(result.cookies).forEach(([name, value]) => {
        console.log(`   Cookie: ${name}=${value.substring(0, 30) || '(empty)'}`);
      });
    }

    return {};
  },

  async automatedLogin(page, credentials) {
    const username = credentials.DOUBAO_USERNAME || credentials.DOUBAO_PHONE;
    const password = credentials.DOUBAO_PASSWORD;

    if (!username || !password) throw new Error('未发现 Doubao 账号凭证');

    console.log('🔑 正在执行 Doubao 自动填表登录...');

    await page.waitForTimeout(3000);

    const isPhone = /^\d+$/.test(username);
    const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="邮箱"], input[placeholder*="手机"]');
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

      const submitBtn = await page.$('button:has-text("登录"), button:has-text("Sign in"), button[type="submit"]');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(5000);
  }
};