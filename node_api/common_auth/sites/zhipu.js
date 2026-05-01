export default {
  id: 'zhipu',
  name: '智谱AI',
  domain: 'bigmodel.cn',
  loginUrl: 'https://bigmodel.cn/',
  dashboardUrl: 'https://bigmodel.cn/console/overview',
  sessionFileName: 'zhipu.json',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return { success: false, message: '无 Cookie，请先登录' };
    }

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

    try {
      const resp = await fetch('https://bigmodel.cn/console/overview', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
        },
        redirect: 'manual'
      });

      if (resp.status === 302) {
        const location = resp.headers.get('location') || '';
        if (location.includes('/login') || location.includes('/passport')) {
          return { success: false, message: 'Cookie 已失效（被重定向到登录页）' };
        }
      }

      if (resp.ok) {
        return { success: true, user: 'bigmodel-user', message: 'Cookie 验证通过' };
      }

      if (resp.status === 401 || resp.status === 403) {
        return { success: false, message: 'Cookie 已失效' };
      }

      return { success: true, user: 'cookie-user', message: `Cookie 存在 (HTTP ${resp.status})` };
    } catch {
      return { success: cookies.length > 0, user: 'cookie-based', message: 'Cookie 存在（未能远程验证）' };
    }
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/login') || url.includes('/passport') || url.includes('/signin')) {
        return false;
      }

      const hasLoginBtn = await page.$('a[href*="login"], button:has-text("登录")');
      if (hasLoginBtn) return false;

      return true;
    } catch {
      return false;
    }
  },

  async extractExtraAuthData(page, context) {
    return { token: null };
  },

  async automatedLogin(page, credentials) {
    const username = credentials.ZHIPUAI_USERNAME || credentials.ZHIPUAI_EMAIL;
    const password = credentials.ZHIPUAI_PASSWORD;

    if (!username || !password) throw new Error('未发现智谱AI账号凭证（设置 ZHIPUAI_USERNAME / ZHIPUAI_PASSWORD）');

    console.log('🔑 正在执行智谱AI自动填表登录...');

    await page.waitForTimeout(3000);

    const loginBtn = await page.$('button:has-text("登录"), a:has-text("登录"), [class*="login"]');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const isEmail = username.includes('@');

    if (isEmail) {
      const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="邮箱"], input[placeholder*="账号"]');
      if (emailInput) {
        await emailInput.fill(username);
        console.log('   ✓ 已填写邮箱');
        await page.waitForTimeout(500);
      }
    } else {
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

      const submitBtn = await page.$('button:has-text("登录"), button:has-text("确认"), button[type="submit"]');
      if (submitBtn) await submitBtn.click();
      console.log('   ✓ 点击登录提交');
    }

    await page.waitForTimeout(5000);
  }
};
