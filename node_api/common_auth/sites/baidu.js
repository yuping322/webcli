export default {
  id: 'baidu',
  name: '百度文心',
  domain: 'baidu.com',
  loginUrl: 'https://ernie.baidu.com/',
  dashboardUrl: 'https://ernie.baidu.com/',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return false;
    }

    try {
      const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
      const resp = await fetch('https://ernie.baidu.com/api/v1/user/info', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
          'Referer': 'https://ernie.baidu.com/'
        }
      });

      if (resp.ok) {
        const json = await resp.json();
        const userId = json.data?.biz_data?.user?.id;
        const name = json.data?.biz_data?.user?.name || json.name || '';
        return {
          success: true,
          user: name || `User-${userId}` || 'logged-in',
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

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/login') || url.includes('/signin')) return false;

      const chatInput = await page.$('textarea[placeholder*="请输入"], textarea[placeholder*="发送"], .chat-input, [contenteditable="true"], [class*="input"]');
      return !!chatInput;
    } catch (e) {
      const url = page.url();
      return !url.includes('/login') && !url.includes('/signin');
    }
  },

  async extractExtraAuthData(page, context) {
    return { token: null };
  },

  async automatedLogin(page, credentials) {
    const username = credentials.BAIDU_USERNAME;
    const password = credentials.BAIDU_PASSWORD;

    if (!username || !password) throw new Error('未发现百度账号凭证');

    console.log('🔑 正在执行百度自动填表登录...');

    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("登录"), a:has-text("登录"), [class*="login"]');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const isEmail = username.includes('@');

    if (isEmail) {
      const emailTab = await page.$('text="用户名登录", text="邮箱"');
      if (emailTab) await emailTab.click();
      await page.waitForTimeout(1000);

      const emailInput = await page.$('input[type="text"], input[name="userName"], input[placeholder*="邮箱"]');
      if (emailInput) {
        await emailInput.fill(username);
        console.log('   ✓ 已填写用户名/邮箱');
        await page.waitForTimeout(500);
      }
    } else {
      const phoneTab = await page.$('text="短信登录"');
      if (phoneTab) await phoneTab.click();
      await page.waitForTimeout(1000);

      const phoneInput = await page.$('input[type="tel"], input[name="phone"], input[placeholder*="手机"]');
      if (phoneInput) {
        await phoneInput.fill(username);
        console.log('   ✓ 已填写手机号');
        await page.waitForTimeout(500);
      }
    }

    const passwordInput = await page.$('input[type="password"], input[name="password"]');
    if (passwordInput) {
      await passwordInput.fill(password);
      console.log('   ✓ 已填写密码');
      await page.waitForTimeout(500);

      const submitBtn = await page.$('button:has-text("登录"), button:has-text("确认"), button[type="submit"]');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击登录提交');
    }

    await page.waitForTimeout(5000);
  }
};