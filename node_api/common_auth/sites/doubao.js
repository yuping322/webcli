export default {
  id: 'doubao',
  name: 'Doubao',
  domain: 'doubao.com',
  loginUrl: 'https://www.doubao.com/chat/',
  dashboardUrl: 'https://www.doubao.com/chat/',

  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) {
      return { success: false, message: 'No cookies provided' };
    }

    const flowSec = cookies.find(c => c.name === 'flow_cur_user_sec_id');
    if (!flowSec || !flowSec.value) {
      const ttwid = cookies.find(c => c.name === 'ttwid');
      if (!ttwid || !ttwid.value) {
        return { success: false, message: '缺少认证 cookie' };
      }
    }

    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    try {
      const resp = await fetch('https://www.doubao.com/chat/completion', {
        method: 'POST',
        headers: {
          'Cookie': cookieHeader,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
          'Referer': 'https://www.doubao.com/chat/',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          client_meta: {
            local_conversation_id: 'verify_' + Date.now(),
            conversation_id: '',
            bot_id: '7338286299411103781',
            last_section_id: '',
            last_message_index: null
          },
          messages: [{
            local_message_id: 'verify_msg',
            content_block: [],
            message_status: 0
          }]
        })
      });

      const text = await resp.text();
      if (text.includes('"code":0') || text.includes('SSE_HEARTBEAT') || text.includes('event:')) {
        return { success: true, user: 'doubao-user', message: 'Session 验证成功' };
      }
      if (text.includes('710012001')) {
        return { success: false, message: '登录已过期，请重新登录' };
      }
      return { success: false, message: 'Session 无效' };
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async checkLoggedIn(page) {
    try {
      await page.waitForTimeout(5000);

      const cdpSession = await page.context().newCDPSession(page);
      const { cookies } = await cdpSession.send('Network.getAllCookies');
      const flowSec = cookies.find(c => c.name === 'flow_cur_user_sec_id');
      if (flowSec && flowSec.value) {
        console.log(`   ✓ flow_cur_user_sec_id present: ${flowSec.value.substring(0, 20)}...`);
        return true;
      }

      console.log('   ⚠️ flow_cur_user_sec_id is empty, user not logged in');
      return false;
    } catch (e) {
      console.log('   ⚠️ checkLoggedIn error:', e.message);
      return false;
    }
  },

  async extractExtraAuthData(page, context) {
    try {
      const cdpSession = await context.newCDPSession(page);
      const { cookies } = await cdpSession.send('Network.getAllCookies');
      const flowSec = cookies.find(c => c.name === 'flow_cur_user_sec_id');
      if (flowSec && flowSec.value) {
        console.log(`   ✓ flow_cur_user_sec_id = ${flowSec.value.substring(0, 30)}...`);
        return { flow_cur_user_sec_id: flowSec.value };
      }
      console.log('   ⚠️ flow_cur_user_sec_id not found');
    } catch (e) {
      console.log('   ⚠️ extractExtraAuthData error:', e.message);
    }
    return {};
  },

  async automatedLogin(page, credentials) {
    const username = credentials.DOUBAO_USERNAME || credentials.DOUBAO_PHONE;
    const password = credentials.DOUBAO_PASSWORD;

    if (!username || !password) throw new Error('未发现 Doubao 账号凭证');

    console.log('🔑 正在执行 Doubao 自动填表登录...');

    await page.waitForTimeout(5000);

    const loginBtn = await page.$('button:has-text("登录")');
    if (loginBtn) {
      await loginBtn.click();
      console.log('   ✓ 点击登录按钮');
      await page.waitForTimeout(3000);
    }

    const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="邮箱"], input[placeholder*="手机"]');
    if (emailInput) {
      await emailInput.fill(username);
      console.log('   ✓ 已填写账号');
      await page.waitForTimeout(500);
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