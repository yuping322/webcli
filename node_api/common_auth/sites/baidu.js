export default {
  id: 'baidu',
  name: '百度文心',
  domain: 'baidu.com',
  loginUrl: 'https://ernie.baidu.com/',
  dashboardUrl: 'https://ernie.baidu.com/',
  cookieDomains: ['https://baidu.com', 'https://ernie.baidu.com', 'https://passport.baidu.com'],

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return { success: false, message: '无 Cookie' };
    }

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

    // 检测是否有扫码/免密登录态 Cookie（文心一言特有）
    const hasScanLogin = cookies.some(c =>
      (c.name === 'osfuid' && c.value?.length > 10) ||
      (c.name === 'XFI' && c.value?.length > 5)
    );

    // 1. 扫码/免密登录：信任从浏览器直接提取的登录态 Cookie
    if (hasScanLogin) {
      return {
        success: true,
        user: 'baidu-scan-user',
        message: '检测到扫码登录态 Cookie（osfuid/XFI）'
      };
    }

    // 2. 传统密码登录：BDUSS + passport 验证
    const BDUSS = cookies.find(c => c.name === 'BDUSS');
    if (!BDUSS || BDUSS.value?.length < 10) {
      return { success: false, message: '无有效登录态 Cookie（缺少 BDUSS 且非扫码登录）' };
    }

    const bdussExpires = BDUSS.expires ? BDUSS.expires * 1000 : 0;
    if (bdussExpires > 0 && bdussExpires < Date.now()) {
      return { success: false, message: 'BDUSS Cookie 已过期' };
    }

    try {
      const passportResp = await fetch('https://passport.baidu.com/v2/api/check', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(10000)
      });
      if (passportResp.ok) {
        const pt = await passportResp.text();
        if (pt.includes('"loginStatus":1') || pt.includes('"userId"')) {
          return { success: true, user: 'baidu-user', message: 'BDUSS Cookie 验证成功(passport)' };
        }
      }
    } catch {}

    return { success: false, message: 'BDUSS 验证失败，Cookie 可能已失效' };
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/login') || url.includes('/signin')) return false;

      const cookies = await page.context().cookies(['https://baidu.com', 'https://ernie.baidu.com', 'https://passport.baidu.com']);

      // 1. 传统密码登录：BDUSS
      const bduss = cookies.find(c => c.name === 'BDUSS');
      if (bduss && bduss.value?.length > 10) return true;

      // 2. 扫码/免密登录：文心一言特有 Cookie
      const hasScanLogin = cookies.some(c =>
        (c.name === 'osfuid' && c.value?.length > 10) ||
        (c.name === 'XFI' && c.value?.length > 5) ||
        (c.name === 'XFCS' && c.value?.length > 5) ||
        (c.name === 'XFT' && c.value?.length > 5)
      );
      if (hasScanLogin) return true;

      // 3. 页面元素兜底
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