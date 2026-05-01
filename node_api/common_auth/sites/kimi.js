export default {
  id: 'kimi',
  name: 'Kimi',
  domain: 'kimi.com',
  loginUrl: 'https://kimi.com/',
  dashboardUrl: 'https://kimi.com/',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) return { success: false, message: '无 Cookie' };

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const deviceId = Math.random().toString(36).substring(2, 15) + Date.now();

    try {
      const resp = await fetch('https://www.kimi.com/api/user', {
        method: 'GET',
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
          'x-msh-platform': 'web',
          'x-msh-device-id': deviceId,
          'x-msh-version': '1.0.0',
          'x-traffic-id': deviceId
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
        const body = await resp.text().catch(() => '');
        return { success: false, message: 'Cookie 已失效' };
      }

      return { success: false, message: `验证失败: ${resp.status}` };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async checkLoggedIn(page) {
    try {
      const result = await page.evaluate(async () => {
        try {
          const r = await fetch('https://www.kimi.com/api/user?t=' + Date.now(), {
            credentials: 'include'
          });
          if (r.ok) {
            const data = await r.json();
            return { loggedIn: true, user: data.data?.user_name || data.data?.username || '' };
          }
          return { loggedIn: false };
        } catch {
          return { loggedIn: true };
        }
      });
      return result.loggedIn;
    } catch {
      return true;
    }
  },

  async extractExtraAuthData(page, context) {
    return { token: null };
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