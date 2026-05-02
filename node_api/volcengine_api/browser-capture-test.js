#!/usr/bin/env node

import { chromium } from 'playwright';
import fs from 'fs';

const OUTPUT_FILE = 'data/browser-capture.json';

async function browserCaptureTest() {
  if (!fs.existsSync('data')) fs.mkdirSync('data', { recursive: true });

  const browser = await chromium.launch({
    headless: false,
    args: ['--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36',
  });

  const page = await context.newPage();

  const captured = [];

  page.on('request', req => {
    const url = req.url();
    if (url.includes('volcengine.com') || url.includes('volces.com')) {
      console.log(`[REQUEST] ${req.method()} ${url}`);
      captured.push({
        type: 'request',
        url,
        method: req.method(),
        headers: req.headers(),
        postData: req.postData() || null,
        timestamp: Date.now(),
      });
    }
  });

  page.on('response', async resp => {
    const url = resp.url();
    if (url.includes('volcengine.com') || url.includes('volces.com')) {
      try {
        const ct = resp.headers()['content-type'] || '';
        let body = null;
        if (ct.includes('json')) {
          body = await resp.json();
        } else if (ct.includes('text') || ct.includes('event-stream')) {
          body = await resp.text();
          if (body && body.length > 2000) body = body.substring(0, 2000) + '...[truncated]';
        }
        console.log(`[RESPONSE] ${resp.status} ${url}`);
        captured.push({
          type: 'response',
          url,
          status: resp.status(),
          headers: resp.headers(),
          contentType: ct,
          body,
          timestamp: Date.now(),
        });
      } catch (e) {}
    }
  });

  const TARGET_URL = 'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat?modelId=doubao-seed-2-0-pro-260215';

  console.log('🌐 正在打开 ARK 页面...');
  await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 60000 });
  console.log('✅ 页面已加载');

  console.log('');
  console.log('⏳ 请在浏览器中手动登录（如果需要）并发送一条消息');
  console.log('⏱️  等待 60 秒...');

  await new Promise(resolve => setTimeout(resolve, 60000));

  console.log('');
  console.log(`📝 保存 ${captured.length} 条请求到 ${OUTPUT_FILE}`);
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(captured, null, 2));

  console.log('');
  console.log('━━━━ API 端点汇总 ━━━━');
  const endpoints = [...new Set(captured.filter(r => r.type === 'request').map(r => r.url))];
  endpoints.forEach(ep => console.log(`  ${ep}`));
  console.log('━━━━━━━━━━━━━━━━━━━━━');

  await browser.close();
  process.exit(0);
}

browserCaptureTest().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});
