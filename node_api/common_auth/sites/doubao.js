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
      const resp = await fetch('https://www.doubao.com/api/chat/v2/conversations', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
          'Referer': 'https://www.doubao.com/chat/'
        }
      });

      if (resp.ok) {
        return {
          success: true,
          user: 'doubao-user',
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
      if (url.includes('/auth/login') || url.includes('/signin') || url.includes('/login')) return false;

      await page.waitForTimeout(2000);
      const chatInput = await page.$('textarea, [placeholder*="输入"], [placeholder*="发送"], .chat-input, [class*="composer"], [class*="input"]');
      return !!chatInput;
    } catch (e) {
      const url = page.url();
      return !url.includes('/auth') && !url.includes('/signin') && !url.includes('/login');
    }
  },

  async extractExtraAuthData(page, context) {
    await page.goto('https://www.doubao.com/chat/', { waitUntil: 'networkidle', timeout: 15000 });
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
    const username = credentials.DOUBAO_USERNAME || credentials.DOUBAO_PHONE;
    const password = credentials.DOUBAO_PASSWORD;

    if (!username || !password) throw new Error('未发现 Doubao 账号凭证');

    console.log('🔑 正在执行 Doubao 自动填表登录...');

    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("登录"), button:has-text("Sign in"), a:has-text("登录")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const isPhone = /^\d+$/.test(username);

    if (!isPhone) {
      const emailTab = await page.$('text="邮箱登录", text="Email"');
      if (emailTab) {
        await emailTab.click();
        await page.waitForTimeout(1000);
      }

      const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="邮箱"]');
      if (emailInput) {
        await emailInput.fill(username);
        console.log('   ✓ 已填写邮箱');
        await page.waitForTimeout(500);
      }
    } else {
      const phoneTab = await page.$('text="手机号登录", text="Mobile"');
      if (phoneTab) {
        await phoneTab.click();
        await page.waitForTimeout(1000);
      }

      const phoneInput = await page.$('input[type="tel"], input[name="phone"], input[placeholder*="手机"]');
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

      const submitBtn = await page.$('button:has-text("登录"), button:has-text("Sign in"), button[type="submit"]');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击提交');
    }

    await page.waitForTimeout(5000);
  }
};