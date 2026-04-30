const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  console.log('正在启动浏览器...');
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  console.log('正在打开 DeepSeek...');
  await page.goto('https://chat.deepseek.com/', { waitUntil: 'networkidle' });
  
  // 等待页面加载
  await page.waitForTimeout(3000);
  
  // 检查是否已登录
  const isLoggedIn = await page.evaluate(() => {
    return document.body.innerText.includes('发送') || 
           document.body.innerText.includes('Send') ||
           document.querySelector('textarea') !== null;
  });
  
  if (!isLoggedIn) {
    console.log('⚠️ 未检测到登录状态，请在浏览器中手动登录...');
    console.log('登录后按 Enter 继续...');
    await new Promise(resolve => {
      process.stdin.once('data', () => resolve());
    });
  } else {
    console.log('✓ 检测到已登录');
  }
  
  // 获取 Token
  await page.goto('https://chat.deepseek.com/api/v0/users', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  const token = await page.evaluate(() => {
    // 从 Cookie 获取
    const cookies = document.cookie;
    const match = cookies.match(/userToken=([^;]+)/);
    return match ? match[1] : null;
  });
  
  if (token) {
    console.log('✓ 获取到 Token:', token.substring(0, 50) + '...');
    
    // 保存到 .env
    const envPath = path.join(__dirname, '.env');
    let envContent = fs.readFileSync(envPath, 'utf8');
    envContent = envContent.replace(/DEEPSEEK_TOKEN=.*/, `DEEPSEEK_TOKEN=${token}`);
    fs.writeFileSync(envPath, envContent);
    console.log('✓ Token 已保存到 .env');
  } else {
    console.log('❌ 未找到 Token，尝试从网络请求获取...');
    
    // 监听网络请求获取 Token
    const requests = [];
    page.on('request', req => {
      const auth = req.headers()['authorization'];
      if (auth) {
        console.log('✓ 从请求头获取 Token:', auth.substring(0, 50) + '...');
        const envPath = path.join(__dirname, '.env');
        let envContent = fs.readFileSync(envPath, 'utf8');
        envContent = envContent.replace(/DEEPSEEK_TOKEN=.*/, `DEEPSEEK_TOKEN=${auth.replace('Bearer ', '')}`);
        fs.writeFileSync(envPath, envContent);
        console.log('✓ Token 已保存到 .env');
      }
    });
    
    // 触发一个请求
    await page.goto('https://chat.deepseek.com/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
  }
  
  await browser.close();
  console.log('完成！');
})();
