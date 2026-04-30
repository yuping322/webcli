export default {
  id: 'zhipu',
  name: '智谱AI',
  domain: 'bigmodel.cn',
  loginUrl: 'https://bigmodel.cn/',
  dashboardUrl: 'https://bigmodel.cn/console/overview',

  async verifySession(cookies) {
    // 如果提供了API Key，直接验证通过
    const apiKey = process.env.ZHIPUAI_API_KEY;
    if (apiKey) {
      return { success: true, user: 'api-key-user', message: 'API Key 认证' };
    }

    if (!cookies || cookies.length === 0) {
      return { success: false, message: '无 Cookie 且未设置 ZHIPUAI_API_KEY' };
    }

    return { success: false, message: '智谱AI需要API Key认证，请设置 ZHIPUAI_API_KEY 环境变量' };
  },

  async checkLoggedIn(page) {
    try {
      const url = page.url();
      return url.includes('bigmodel.cn') && !url.includes('/login');
    } catch (e) {
      return false;
    }
  },

  async extractExtraAuthData(page, context) {
    return { token: process.env.ZHIPUAI_API_KEY || null };
  },

  async automatedLogin(page, credentials) {
    const apiKey = credentials.ZHIPUAI_API_KEY;
    if (!apiKey) {
      throw new Error('未发现智谱AI API Key，请设置 ZHIPUAI_API_KEY 环境变量');
    }
    return { token: apiKey };
  }
};