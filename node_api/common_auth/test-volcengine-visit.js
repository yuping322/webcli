import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import path from 'node:path';

async function testVisitWithChromeCookies() {
  console.log('🔍 测试使用 Chrome Cookies 访问页面\n');
  
  // 从 Chrome 提取 cookies
  const extractorPath = path.join(import.meta.dirname, 'core/extractor.py');
  const output = execSync(`python3 "${extractorPath}" "console.volcengine.com"`, { 
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const chromeCookies = JSON.parse(output);
  console.log(`✅ 从 Chrome 提取了 ${chromeCookies.length} 个 cookies\n`);
  
  // 启动浏览器
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  
  // 添加 cookies
  await context.addCookies(chromeCookies.map(c => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    expires: c.expires,
    secure: c.secure
  })));
  
  const page = await context.newPage();
  
  console.log('正在访问: https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat');
  await page.goto('https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat', {
    waitUntil: 'networkidle',
    timeout: 30000
  });
  
  const currentUrl = page.url();
  console.log(`\n当前 URL: ${currentUrl}`);
  
  if (currentUrl.includes('/auth/login') || currentUrl.includes('/signin')) {
    console.log('❌ 被重定向到登录页面');
  } else {
    console.log('✅ 未被重定向到登录页面');
    
    // 检查 localStorage
    const localStorage = await page.evaluate(() => {
      const items = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        items[key] = localStorage.getItem(key);
      }
      return items;
    });
    
    console.log('\n=== localStorage 内容 ===');
    Object.entries(localStorage).forEach(([key, value]) => {
      const preview = value ? value.substring(0, 50) : '(empty)';
      console.log(`  ${key}: ${preview}...`);
    });
    
    // 检查是否有登录态
    const chatInput = await page.$('textarea, [placeholder*="输入"], [placeholder*="发送"]');
    if (chatInput) {
      console.log('\n✅ 检测到聊天输入框，可能已登录');
    } else {
      console.log('\n⚠️ 未检测到聊天输入框');
    }
  }
  
  console.log('\n等待 5 秒后自动关闭浏览器...');
  await page.waitForTimeout(5000);
  await browser.close();
  console.log('✅ 测试完成');
}

testVisitWithChromeCookies().catch(console.error);
