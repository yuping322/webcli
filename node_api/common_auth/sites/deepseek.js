export default {
  id: 'deepseek',
  name: 'DeepSeek',
  domain: 'deepseek.com',
  loginUrl: 'https://chat.deepseek.com/',
  dashboardUrl: 'https://chat.deepseek.com/',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      const token = process.env.DEEPSEEK_TOKEN;
      if (token) {
        return this.verifyWithToken(token);
      }
      return false;
    }

    try {
      const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
      const resp = await fetch('https://chat.deepseek.com/api/v0/users', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
        }
      });

      if (resp.ok) {
        const json = await resp.json();
        const userId = json.data?.biz_data?.user?.id;
        const email = json.email || json.data?.biz_data?.user?.email || '';
        return {
          success: true,
          user: email || `User-${userId}` || 'logged-in',
          message: 'Cookie 验证成功'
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

  async verifyWithToken(token) {
    try {
      const resp = await fetch('https://chat.deepseek.com/api/v0/users', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
        }
      });

      if (resp.ok) {
        const json = await resp.json();
        const userId = json.data?.biz_data?.user?.id;
        const email = json.email || json.data?.biz_data?.user?.email || '';
        return {
          success: true,
          user: email || `User-${userId}` || 'token-user',
          message: 'Token 验证成功'
        };
      }
      return { success: false, message: 'Token 已失效' };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/auth/login') || url.includes('/signin')) return false;

      const chatInput = await page.$('textarea[placeholder*="发送"], textarea[placeholder*="Message"], .chat-input');
      return !!chatInput;
    } catch (e) {
      const url = page.url();
      return !url.includes('/auth') && !url.includes('/signin');
    }
  },

  async localExtractWithBrowser() {
    const { chromium } = await import('playwright');
    const os = await import('os');
    const path = await import('path');

    const chromeProfilePath = path.default.join(os.default.homedir(),
      'Library', 'Application Support', 'Google', 'Chrome', 'Default');

    console.log(`   🔑 使用 Chrome profile: ${chromeProfilePath}`);

    let context = null;
    try {
      context = await chromium.launchPersistentContext(chromeProfilePath, {
        headless: false,
        args: ['--disable-blink-features=AutomationControlled']
      });
    } catch (e) {
      console.warn(`   ⚠️ 无法打开 Chrome profile（Chrome 可能正在运行）: ${e.message}`);
      console.log(`   💡 请关闭 Chrome 后重试，或使用 `);
      throw e;
    }

    try {
      const pages = context.pages();
      const page = pages.length > 0 ? pages[0] : await context.newPage();

      console.log(`   🌐 正在打开 DeepSeek...`);
      await page.goto('https://chat.deepseek.com', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(5000);

      let isLoggedIn = await this.checkLoggedIn(page);
      if (!isLoggedIn) {
        const url = page.url();
        console.log(`   ⚠️ 检测到未登录（${url}），请手动登录...`);
        console.log(`   ⏳ 等待登录（最多 3 分钟）...`);
        for (let i = 0; i < 18; i++) {
          await page.waitForTimeout(10000);
          isLoggedIn = await this.checkLoggedIn(page);
          if (isLoggedIn) {
            console.log(`   ✓ 检测到登录成功`);
            break;
          }
        }
      } else {
        console.log(`   ✓ 检测到已登录`);
      }

      const cookies = await context.cookies();

      const cookieStr = await page.evaluate(() => document.cookie);
      const match = cookieStr.match(/userToken=([^;]+)/);

      if (match) {
        console.log(`   ✓ 从 httpOnly cookie 提取到 userToken`);
        return cookies;
      }

      console.log(`   ⚠️ 未找到 userToken cookie`);
      return cookies;
    } finally {
      if (context) await context.close();
    }
  },

  async extractExtraAuthData(page, context) {
    try {
      const isPageAvailable = page && page.context() && page.context().browser();

      if (isPageAvailable) {
        await page.goto('https://chat.deepseek.com/api/v0/users', { waitUntil: 'networkidle', timeout: 15000 });
        await page.waitForTimeout(2000);

        const cookieStr = await page.evaluate(() => document.cookie);
        const match = cookieStr.match(/userToken=([^;]+)/);

        if (match) {
          console.log(`   ✓ 从 httpOnly cookie 提取到 userToken`);
          return { token: match[1] };
        }
      }

      const cookies = await context.cookies();
      const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

      if (cookieHeader) {
        try {
          const resp = await fetch('https://chat.deepseek.com/api/v0/users', {
            headers: {
              'Cookie': cookieHeader,
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
            }
          });

          if (resp.ok) {
            const data = await resp.json();
            const token = data.token || data.data?.biz_data?.token;
            if (token) {
              console.log(`   ✓ 从 API 响应提取到 token`);
              return { token };
            }
          }
        } catch (e) {
          console.warn(`   ⚠️ API token 提取失败: ${e.message}`);
        }
      }

      console.warn(`   ⚠️ 未找到 userToken`);
      return { token: null };
    } catch (e) {
      console.warn(`   ⚠️ extractExtraAuthData 失败: ${e.message}`);
      return { token: null };
    }
  },

  async automatedLogin(page, credentials) {
    const username = credentials.DEEPSEEK_USERNAME || credentials.DEEPSEEK_EMAIL || credentials.DEEPSEEK_MOBILE;
    const password = credentials.DEEPSEEK_PASSWORD;

    if (!username || !password) throw new Error('未发现 DeepSeek 账号凭证');

    console.log('🔑 正在执行 DeepSeek 自动填表登录...');

    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("登录"), button:has-text("Sign in"), a:has-text("登录")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const isEmail = username.includes('@');

    if (isEmail) {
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

      const phoneInput = await page.$('input[type="tel"], input[name="mobile"], input[placeholder*="手机"]');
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