export default {
  id: '10jqka',
  name: '问财回测/同花顺',
  domain: '.10jqka.com.cn',
  loginUrl: 'https://backtest.10jqka.com.cn/backtest/app.html#/strategybacktest',
  dashboardUrl: 'https://backtest.10jqka.com.cn/backtest/app.html#/strategybacktest',
  
  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) return { success: false, message: '无 Cookie' };
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    try {
      const res = await fetch('https://backtest.10jqka.com.cn/tradebacktest/yieldbacktest', {
        method: 'POST',
        headers: { 
          'Cookie': cookieHeader,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query: '测试' }),
        signal: AbortSignal.timeout(10000)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.errorcode !== -401) {
        return { success: true, user: '已登录', message: 'Cookie 验证成功' };
      }
      if (data.errorcode === -401) return { success: false, message: '未授权或 Cookie 已失效' };
      if (res.status === 401 || res.status === 403) return { success: false, message: `Cookie 已失效 (HTTP ${res.status})` };
      return { success: false, message: `验证失败: HTTP ${res.status}` };
    } catch (e) {
      return { success: false, message: `验证请求失败: ${e.message}` };
    }
  },

  async checkLoggedIn(page) {
    // 检查左上角是否有 "登录" 文本
    const loginLink = await page.$('a:has-text("登录")');
    return !loginLink;
  },

  async automatedLogin(page, credentials) {
    const username = credentials.THSQUANT_USERNAME || credentials.THS_USER || credentials.username;
    const password = credentials.THSQUANT_PASSWORD || credentials.THS_PASS || credentials.password;
    
    if (!username || !password) throw new Error('未发现同花顺账号凭证 (THSQUANT_USERNAME/PASSWORD)');
    
    console.log('🔑 正在执行 10jqka 自动填表登录...');
    
    // 点击登录触发弹窗 (如果没自动弹)
    const loginLink = await page.$('a:has-text("登录")');
    if (loginLink) await loginLink.click();
    
    const iframeElement = await page.waitForSelector('iframe[src*="upass.10jqka.com.cn"]', { timeout: 30000 });
    const frame = await iframeElement.contentFrame();
    
    await frame.click('a:has-text("密码登录")').catch(() => {});
    await frame.fill('input#uname', username);
    await frame.fill('input#passwd', password);
    await frame.click('#account_pannel .submit_btn');
    
    // 等待登录 Iframe 消失
    await page.waitForFunction(() => !document.querySelector('iframe[src*="upass.10jqka.com.cn"]'), { timeout: 60000 });
  }
};
