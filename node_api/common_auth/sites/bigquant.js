export default {
  id: 'bigquant',
  name: 'BigQuant',
  domain: '.bigquant.com',
  loginUrl: 'https://bigquant.com',
  dashboardUrl: 'https://bigquant.com/',
  
  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) return { success: false, message: '无 Cookie' };
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    try {
      const resp = await fetch('https://bigquant.com/bigapis/auth/v1/users/me', {
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
        }
      });

      if (!resp.ok) return { success: false, message: `HTTP ${resp.status}` };
      const json = await resp.json();
      if (json.code === 0 && json.data && (json.data.username || json.data.id)) {
        return { success: true, user: json.data.username || json.data.id };
      }
      return { success: false, message: json.message || '未登录' };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async checkLoggedIn(page) {
    try {
      // 等待页面稳定，确保元素已渲染
      await page.waitForTimeout(1000);

      // 多重验证策略：检查登录按钮不存在 AND 用户元素存在
      const loginBtn = await page.$('button:has-text("登录"), .login-btn, [data-testid="login-button"]');
      const userAvatar = await page.$('[class*="avatar"], [class*="user"], .user-info, .user-name, [data-testid="user-menu"]');
      const url = page.url();

      // 核心逻辑：登录按钮必须不存在 且 至少检测到一种用户元素，才认为已登录
      const noLoginButton = !loginBtn;
      const hasUserIndicator = !!userAvatar || url.includes('/studio') || url.includes('/aistudio');

      return noLoginButton && hasUserIndicator;
    } catch (e) {
      // Fallback: 通过 URL 判断（最后手段）
      const url = page.url();
      return !url.includes('/login') && (url.includes('/studio') || url.includes('/aistudio') || url === 'https://bigquant.com/' || url === 'https://bigquant.com');
    }
  },

  async automatedLogin(page, credentials) {
    const username = credentials.BIGQUANT_USERNAME || credentials.BIGQUANT_USER;
    const password = credentials.BIGQUANT_PASSWORD || credentials.BIGQUANT_PASS;

    if (!username || !password) throw new Error('未发现 BigQuant 账号凭证（需要 BIGQUANT_USERNAME/BIGQUANT_USER 和 BIGQUANT_PASSWORD/BIGQUANT_PASS 环境变量）');

    console.log('🔑 正在执行 BigQuant 自动填表登录...');

    // 策略：等待登录按钮可交互后点击，而非固定等待
    const loginBtnSelectors = ['button:has-text("登录")', '.login-btn', '[data-testid="login-button"]', 'a:has-text("登录")'];
    let loginBtn = null;
    for (const sel of loginBtnSelectors) {
      try {
        loginBtn = await page.waitForSelector(sel, { timeout: 5000 });
        if (loginBtn) break;
      } catch { /* continue */ }
    }
    if (!loginBtn) {
      throw new Error('未找到登录按钮，页面可能未加载完成或前端结构已变更');
    }
    await loginBtn.click();
    console.log('   ✓ 点击登录按钮打开模态框');

    // 等待模态框/登录表单出现
    await page.waitForTimeout(1000);

    // 尝试切换到密码登录（如果当前是扫码/手机登录）
    const passwordTabSelectors = ['text=密码登录', '.password-tab', '[data-testid="password-tab"]'];
    for (const sel of passwordTabSelectors) {
      try {
        const tab = await page.$(sel);
        if (tab) {
          await tab.click();
          console.log('   ✓ 切换到密码登录模式');
          break;
        }
      } catch { /* continue */ }
    }

    // 等待输入框出现（使用多重选择器）
    const usernameSelectors = ['input[placeholder*="用户名"]', 'input[type="text"]', 'input[name="username"]', 'input[name="loginName"]', '.ant-modal-content input[type="text"]'];
    const passwordSelectors = ['input[placeholder*="密码"]', 'input[type="password"]', 'input[name="password"]', '.ant-modal-content input[type="password"]'];

    let usernameInput = null;
    let passwordInput = null;

    for (const sel of usernameSelectors) {
      usernameInput = await page.$(sel);
      if (usernameInput) break;
    }
    for (const sel of passwordSelectors) {
      passwordInput = await page.$(sel);
      if (passwordInput) break;
    }

    if (!usernameInput || !passwordInput) {
      throw new Error('未找到用户名或密码输入框，请检查 BigQuant 登录页面 DOM 结构是否已变更');
    }

    // 清除已有内容并填入（处理可能的 autofill 冲突）
    await usernameInput.evaluate(el => el.value = '');
    await usernameInput.type(username, { delay: 50 });
    console.log('   ✓ 已填写用户名');

    await passwordInput.evaluate(el => el.value = '');
    await passwordInput.type(password, { delay: 50 });
    console.log('   ✓ 已填写密码');

    // 提交：优先找明确的提交按钮，其次按 Enter
    const submitSelectors = ['.ant-modal-content button:has-text("登录")', 'button[type="submit"]', '.ant-btn-primary', 'button:has-text("登录")'];
    let submitted = false;
    for (const sel of submitSelectors) {
      try {
        const btn = await page.$(sel);
        if (btn) {
          await btn.click({ force: true });
          console.log('   ✓ 点击提交按钮');
          submitted = true;
          break;
        }
      } catch { /* continue */ }
    }
    if (!submitted) {
      await page.keyboard.press('Enter');
      console.log('   ✓ 按 Enter 提交');
    }

    // 等待登录状态稳定（通过 checkLoggedIn 轮询，而非固定等待）
    console.log('   ⏳ 等待登录完成...');
    let attempts = 0;
    const maxAttempts = 10;
    while (attempts < maxAttempts) {
      await page.waitForTimeout(2000);
      const isLoggedIn = await this.checkLoggedIn(page);
      if (isLoggedIn) {
        console.log('   ✓ 登录状态确认');
        return;
      }
      // 检查是否有验证码弹窗
      const captcha = await page.$('.captcha, .ant-modal:has(.captcha), [class*="captcha"], [id*="captcha"], iframe[src*="captcha"]');
      if (captcha) {
        console.warn('   ⚠️ 检测到验证码弹窗，自动登录可能受阻');
        throw new Error('登录出现验证码弹窗，无法自动完成，请手动登录后重试');
      }
      attempts++;
    }
    throw new Error('登录超时，未能确认登录状态');
  }
};
