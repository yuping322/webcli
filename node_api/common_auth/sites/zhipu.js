export default {
  id: 'zhipu',
  name: '智谱AI',
  domain: 'bigmodel.cn',
  loginUrl: 'https://bigmodel.cn/',
  dashboardUrl: 'https://bigmodel.cn/console/overview',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return false;
    }

    try {
      const token = this.extractToken(cookies);
      if (!token) {
        return { success: false, message: '未找到 bigmodel_token_production' };
      }

      const resp = await fetch('https://open.bigmodel.cn/api/paas/v4/models', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36'
        }
      });

      if (resp.ok) {
        return {
          success: true,
          user: 'zhipu-user',
          message: 'Token 验证成功'
        };
      }

      if (resp.status === 401 || resp.status === 403) {
        return { success: false, message: 'Token 已失效' };
      }

      return { success: false, message: `验证失败: ${resp.status}` };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  extractToken(cookies) {
    const tokenCookie = cookies.find(c => c.name === 'bigmodel_token_production');
    return tokenCookie?.value || null;
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      if (url.includes('/login') || url.includes('/signin')) return false;
      return url.includes('bigmodel.cn') && !url.includes('/login');
    } catch (e) {
      const url = page.url();
      return !url.includes('/login') && !url.includes('/signin');
    }
  },

  async extractExtraAuthData(page, context) {
    await page.goto('https://bigmodel.cn/usercenter/proj-mgmt/apikeys', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    const apiKey = await page.evaluate(() => {
      const elements = document.querySelectorAll('code, [class*="key"], [class*="token"]');
      for (const el of elements) {
        const text = el.textContent.trim();
        if (text && text.length > 20 && (text.startsWith('sk.') || text.startsWith('!'))) {
          return text;
        }
      }
      const inputs = document.querySelectorAll('input[readonly], input[disabled]');
      for (const input of inputs) {
        const val = input.value || '';
        if (val.length > 20 && (val.startsWith('sk.') || val.startsWith('!'))) {
          return val;
        }
      }
      return null;
    });

    if (apiKey) {
      console.log(`   ✓ 提取到 API Key`);
      return { token: apiKey };
    }

    console.warn(`   ⚠️ 未找到 API Key`);
    return { token: null };
  },

  async automatedLogin(page, credentials) {
    const apiKey = credentials.ZHIPUAI_API_KEY;

    if (!apiKey) throw new Error('未发现智谱AI API Key，请设置 ZHIPUAI_API_KEY 环境变量');

    await page.goto('https://bigmodel.cn/usercenter/proj-mgmt/apikeys', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    return { token: apiKey };
  }
};