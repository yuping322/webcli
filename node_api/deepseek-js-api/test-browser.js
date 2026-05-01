#!/usr/bin/env node

import { chromium } from 'playwright';

const TEST_MESSAGE = '测试排序算法有哪些';
const LOGIN_TIMEOUT = 300000;

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('🚀 启动 DeepSeek 浏览器测试...\n');

  const browser = await chromium.launch({
    headless: false,
    args: ['--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai'
  });

  const page = await context.newPage();

  try {
    console.log('🌐 打开 DeepSeek...');
    await page.goto('https://chat.deepseek.com/', {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    console.log('⏳ 等待页面加载...');
    await sleep(5000);

    let isLoggedIn = await checkLogin(page);
    if (!isLoggedIn) {
      console.log('');
      console.log('⚠️  检测到未登录');
      console.log('');
      console.log('请在打开的浏览器中完成登录，然后：');
      console.log('  1. 确保看到 DeepSeek 聊天界面');
      console.log('  2. 看到输入框和发送按钮');
      console.log('  3. 回到终端按回车继续');
      console.log('');
      console.log('💡 等待你的操作... (最多 5 分钟)...');
      console.log('');

      await Promise.race([
        new Promise(resolve => {
          process.stdin.once('data', () => {
            console.log('✅ 继续执行...');
            resolve();
          });
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('登录超时')), LOGIN_TIMEOUT))
      ]);

      await page.reload({ waitUntil: 'networkidle' });
      await sleep(2000);

      isLoggedIn = await checkLogin(page);
      if (!isLoggedIn) {
        throw new Error('仍未登录，请先登录 DeepSeek');
      }
    }

    console.log('✅ 已登录，开始发送消息...\n');

    const response = await sendMessage(page, TEST_MESSAGE);

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📨 DeepSeek 响应:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(response);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('\n✅ 测试完成！');

  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

async function checkLogin(page) {
  const url = page.url();

  if (url.includes('/auth/login') || url.includes('/signin') || url.includes('/login')) {
    return false;
  }

  try {
    const textarea = await page.locator('textarea[placeholder*="发送"], textarea[placeholder*="Message"], textarea[placeholder*="输入"]').first();
    if (textarea) {
      const isVisible = await textarea.isVisible({ timeout: 3000 }).catch(() => false);
      if (isVisible) return true;
    }
  } catch {}

  try {
    const userInfo = await page.locator('[class*="user"], [class*="avatar"], button[aria-label*="用户"]').first();
    if (userInfo) {
      const isVisible = await userInfo.isVisible({ timeout: 3000 }).catch(() => false);
      if (isVisible) return true;
    }
  } catch {}

  return url.includes('chat.deepseek.com');
}

async function sendMessage(page, message) {
  console.log('📝 发送消息:', message.substring(0, 50) + (message.length > 50 ? '...' : ''));

  const selectors = [
    'textarea[placeholder*="发送"]',
    'textarea[placeholder*="Message"]',
    'textarea[placeholder*="输入"]',
    'textarea[placeholder*="请输入"]',
    'textarea'
  ];

  let inputElement = null;
  for (const selector of selectors) {
    try {
      inputElement = await page.waitForSelector(selector, { timeout: 3000, state: 'visible' });
      if (inputElement) {
        console.log('✓ 找到输入框:', selector);
        break;
      }
    } catch {
      console.log('✗ 未找到:', selector);
      continue;
    }
  }

  if (!inputElement) {
    throw new Error('未找到输入框');
  }

  await inputElement.click();
  await page.waitForTimeout(300);
  await inputElement.focus();

  await page.keyboard.type(message, { delay: 30 });
  await page.waitForTimeout(500);

  const sendSelectors = [
    'button[data-testid="send-button"]',
    'button:has-text("发送")',
    'button:has-text("Send")',
    'button svg[class*="icon"]',
    'button[type="submit"]'
  ];

  let sent = false;
  for (const selector of sendSelectors) {
    try {
      const button = await page.locator(selector).first();
      const isVisible = await button.isVisible({ timeout: 1000 }).catch(() => false);
      if (isVisible) {
        await button.click();
        console.log('✓ 点击发送按钮:', selector);
        sent = true;
        break;
      }
    } catch {
      continue;
    }
  }

  if (!sent) {
    console.log('⚠️  未找到发送按钮，尝试按 Enter');
    await page.keyboard.press('Enter');
  }

  console.log('📤 消息已发送');
  console.log('⏳ 等待回复...\n');

  try {
    await page.waitForSelector('button:has-text("停止"), button:has-text("Stop"), [data-testid="stop-button"]', {
      timeout: 5000,
      state: 'visible'
    }).catch(() => {});

    await page.waitForSelector('button:has-text("停止"), button:has-text("Stop"), [data-testid="stop-button"]', {
      timeout: 120000,
      state: 'hidden'
    }).catch(() => {});

    await page.waitForTimeout(5000);

    const responseText = await extractLastResponse(page);

    return responseText || '（未能提取响应内容）';

  } catch (error) {
    console.error('❌ 获取回复失败:', error.message);
    return '（获取回复失败）';
  }
}

async function extractLastResponse(page) {
  const selectors = [
    '[class*="markdown"]',
    '[class*="message-content"]',
    '[class*="response"]',
    '[data-testid*="message"]',
    'div[class*="agent"]',
    'div[class*="conversation"]'
  ];

  for (const selector of selectors) {
    try {
      const elements = await page.locator(selector).all();
      if (elements.length > 0) {
        console.log('✓ 找到', elements.length, '个元素:', selector);

        for (let i = elements.length - 1; i >= 0; i--) {
          const el = elements[i];
          const text = await el.innerText().catch(() => null);
          if (text && text.trim().length > 20 && !text.includes(TEST_MESSAGE)) {
            console.log('  -> 使用第', i + 1, '个元素');
            return text.trim();
          }
        }
      }
    } catch {
      continue;
    }
  }

  const bodyText = await page.locator('body').innerText();
  const lines = bodyText.split('\n').filter(line => line.trim().length > 0);
  const lastLines = lines.slice(-20).join('\n');

  return lastLines;
}

main().catch(error => {
  console.error('❌ 错误:', error);
  process.exit(1);
});
