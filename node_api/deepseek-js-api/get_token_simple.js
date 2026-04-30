const { chromium } = require('playwright');

(async () => {
  console.log('启动浏览器并打开 DeepSeek...');
  const browser = await chromium.launch({ 
    headless: false,
    args: ['--remote-debugging-port=9222'] 
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  await page.goto('https://chat.deepseek.com/');
  console.log('等待页面加载...');
  await page.waitForTimeout(5000);
  
  // 检查登录状态
  const needsLogin = await page.evaluate(() => {
    return document.body.innerText.includes('登录') || 
           document.body.innerText.includes('Sign in') ||
           !document.querySelector('textarea');
  });
  
  if (needsLogin) {
    console.log('⚠️ 请先在浏览器中登录，登录后按 Enter...');
    process.stdin.once('data', async () => {
      await getToken();
    });
  } else {
    await getToken();
  }
  
  async function getToken() {
    console.log('正在获取 Token...');
    // 发送一个请求来触发 API 调用
    await page.reload();
    await page.waitForTimeout(3000);
    
    // 监听请求获取 Authorization
    page.on('request', async (req) => {
      const auth = req.headers()['authorization'];
      if (auth && auth.includes('eyJ')) {
        console.log('\n✅ 获取到 Token:');
        console.log(auth.replace('Bearer ', ''));
        
        // 保存到 .env
        const fs = require('fs');
        const envPath = require('path').join(__dirname, '.env');
        let env = fs.readFileSync(envPath, 'utf8');
        env = env.replace(/DEEPSEEK_TOKEN=.*/, `DEEPSEEK_TOKEN=${auth.replace('Bearer ', '')}`);
        fs.writeFileSync(envPath, env);
        console.log('\n✅ 已保存到 .env 文件');
        
        await browser.close();
        process.exit(0);
      }
    });
    
    // 触发一个 API 请求
    await page.goto('https://chat.deepseek.com/api/v0/users');
    await page.waitForTimeout(2000);
  }
})();
