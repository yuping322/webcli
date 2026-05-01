export default {
  id: 'thsquant',
  name: '同花顺量化 (thsquant)',
  domain: '.10jqka.com.cn',
  loginUrl: 'https://quant.10jqka.com.cn/view/study-index.html',
  dashboardUrl: 'https://quant.10jqka.com.cn/view/study-index.html',
  
  async verifySession(cookies) {
    if (!cookies || cookies.length === 0) return { success: false, message: '无 Cookie' };
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const res = await fetch('https://quant.10jqka.com.cn/platform/user/getauthdata', {
      headers: {
        'Cookie': cookieHeader,
        'Accept': 'application/json',
        'Referer': 'https://quant.10jqka.com.cn/view/study-index.html'
      }
    });
    const data = await res.json().catch(() => ({}));
    if (data.errorcode === 0) {
      return { success: true, user: data.result?.user_id || '已登录' };
    }
    return { success: false, message: data.errormsg || 'Cookie 失效' };
  },

  async checkLoggedIn(page) {
    // 1. 检查是否存在登录按钮 (优先通过 ID 检查)
    const isLoginBtnVisible = await page.evaluate(() => {
      const btn = document.querySelector('#header_signup, .login-btn-header');
      if (!btn) return false;
      const rect = btn.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && window.getComputedStyle(btn).visibility !== 'hidden';
    });
    
    if (isLoginBtnVisible) return false;

    // 2. 检查是否有已登录的标志
    const isLoggedIn = await page.evaluate(() => {
      // 同花顺量化登录后通常会有这些元素
      const userIndicators = document.querySelector('.user-info, .username-link, .head-img, .head_img, #header_user, .user-name');
      if (userIndicators) return true;
      
      const bodyText = document.body.innerText;
      // “退出登录”是比较稳健的登录标志
      if (bodyText.includes('退出登录') || bodyText.includes('个人中心')) return true;
      
      // 检查全局变量 (同花顺常用的)
      if (window.v_username || window.USER_NAME) return true;
      
      return false;
    });

    return isLoggedIn;
  },

  async automatedLogin(page, credentials) {
    const username = credentials.THSQUANT_USERNAME || credentials.THS_USER;
    const password = credentials.THSQUANT_PASSWORD || credentials.THS_PASS;
    
    if (!username || !password) throw new Error('未发现同花顺量化账号凭证 (THSQUANT_USERNAME/PASSWORD)');
    
    console.log('🔑 正在执行 THSQuant 自动填表登录...');
    
    // 1. 等待登录按钮并点击（如果表单没直接显示）
    const loginTrigger = await page.$('#header_signup, .login-btn-header');
    if (loginTrigger) {
      await loginTrigger.click();
      await page.waitForTimeout(3000);
    }

    // 2. 处理跨域 iframe
    await page.waitForTimeout(3000);
    // 尝试查找包含登录表单的 iframe
    let iframeElement = null;
    for (let i = 0; i < 10; i++) {
      const iframes = await page.$$('iframe');
      for (const iframe of iframes) {
        const src = await iframe.getAttribute('src');
        if (src && src.includes('upass.10jqka')) {
          iframeElement = iframe;
          break;
        }
      }
      if (iframeElement) break;
      await page.waitForTimeout(1000);
    }
    if (!iframeElement) {
      // 如果没找到特定 iframe，尝试最后一个 iframe（通常登录 iframe会后加载）
      const iframes = await page.$$('iframe');
      if (iframes.length > 0) {
        iframeElement = iframes[iframes.length - 1];
      }
    }
    if (!iframeElement) throw new Error('无法找到登录 iframe');
    const frame = await iframeElement.contentFrame();
    if (!frame) throw new Error('无法获取登录 iframe');

    // 3. 点击"密码登录"标签
    await frame.click('a:has-text("密码登录")').catch(() => {});
    await page.waitForTimeout(1000);

    // 4. 填表
    await frame.fill('input#username, input[name="username"]', username);
    await frame.fill('input#password, input[name="password"]', password);
    
    // 5. 点击登录
    const submitBtn = await frame.$('#loginBtn, button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
    } else {
      await frame.keyboard.press('Enter');
    }
    
    // 等待登录成功后的调整
    await page.waitForNavigation({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
  }
};
