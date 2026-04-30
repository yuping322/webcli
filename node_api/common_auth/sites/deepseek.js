export default {
  id: 'deepseek',
  name: 'DeepSeek',
  domain: 'deepseek.com',
  loginUrl: 'https://chat.deepseek.com/',
  dashboardUrl: 'https://chat.deepseek.com/',
  
  async verifySession(cookies) {
    // DeepSeek 使用 Token 认证
    const token = process.env.DEEPSEEK_TOKEN;
    if (!token) return false;
    
    try {
      const resp = await fetch('https://chat.deepseek.com/api/v0/users', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
        }
      });
      
      if (!resp.ok) return false;
      const json = await resp.json();
      return json && (json.email || json.mobile || json.data?.biz_data?.user?.id);
    } catch (e) {
      return false;
    }
  },
  
  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/auth/login') || url.includes('/signin')) return false;
      
      // 检查是否有聊天输入框
      const chatInput = await page.$('textarea[placeholder*="发送"], textarea[placeholder*="Message"], .chat-input');
      return !!chatInput;
    } catch (e) {
      const url = page.url();
      return !url.includes('/auth') && !url.includes('/signin');
    }
  },
  
  async automatedLogin(page, credentials) {
    const username = credentials.DEEPSEEK_USERNAME || credentials.DEEPSEEK_EMAIL || credentials.DEEPSEEK_MOBILE;
    const password = credentials.DEEPSEEK_PASSWORD;
    
    if (!username || !password) throw new Error('未发现 DeepSeek 账号凭证');
    
    console.log('🔑 正在执行 DeepSeek 自动填表登录...');
    
    await page.waitForTimeout(3000);
    
    // 点击登录按钮（如果在首页）
    const loginBtn = await page.$('button:has-text("登录"), button:has-text("Sign in"), a:has-text("登录")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }
    
    // 判断是邮箱还是手机号
    const isEmail = username.includes('@');
    
    if (isEmail) {
      // 切换到邮箱登录（如果需要）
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
      // 切换到手机号登录（如果需要）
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
    
    // 填写密码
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
