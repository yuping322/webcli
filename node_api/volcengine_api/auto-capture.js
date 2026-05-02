#!/usr/bin/env node

import { chromium } from 'playwright';
import { loadVolcengineSession } from './request/ensure-session.js';
import fs from 'fs';
import path from 'path';

const OUTPUT_FILE = 'data/auto-capture.json';

async function autoCapture() {
  if (!fs.existsSync('data')) fs.mkdirSync('data', { recursive: true });

  const session = loadVolcengineSession();
  if (!session) {
    console.log('❌ 没有找到 Volcengine session，请先运行 --login');
    process.exit(1);
  }

  console.log('🍪 使用已保存的 session cookies');
  console.log(`👤 用户: ${session.user}`);
  console.log(`📊 ${session.cookies.length} 个 cookies`);

  const context = await chromium.launchPersistentContext(
    './data/chrome-profile',
    { headless: false, viewport: { width: 1280, height: 800 } }
  );

  const page = context.pages()[0] || await context.newPage();

  const captured = [];

  page.on('request', req => {
    const url = req.url();
    // 捕获所有 volcengine 相关的 API 请求
    if (url.includes('volcengine.com') || url.includes('volces.com')) {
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
    // 捕获所有 volcengine 相关的 API 响应
    if (url.includes('volcengine.com') || url.includes('volces.com')) {
      try {
        const ct = resp.headers()['content-type'] || '';
        let body = null;
        if (ct.includes('json')) {
          body = await resp.json();
        } else if (ct.includes('text') || ct.includes('event-stream')) {
          body = await resp.text();
          if (body && body.length > 5000) body = body.substring(0, 5000) + '...[truncated]';
        }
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
  console.log('⏳ 等待页面加载完成...');
  await new Promise(r => setTimeout(r, 3000));

  // 检查是否需要登录
  const currentUrl = page.url();
  if (currentUrl.includes('/auth/login')) {
    console.log('⚠️  页面重定向到登录页，请手动登录');
    console.log('');
    console.log('📋 登录后请发送一条消息，然后按 Ctrl+C 保存抓包数据');
    console.log('⏱️  等待 60 秒...');

    await new Promise(resolve => {
      setTimeout(() => resolve(), 60000);
    });
  } else {
    console.log('');
    console.log('📋 请在浏览器中发送一条消息，30秒后自动保存...');
    await new Promise(r => setTimeout(r, 30000));
  }

  console.log('');
  console.log(`📝 保存 ${captured.length} 条请求到 ${OUTPUT_FILE}`);
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(captured, null, 2));

  console.log('');
  console.log('━━━━ API 端点汇总 ━━━━');
  const endpoints = [...new Set(captured.filter(r => r.type === 'request').map(r => r.url))];
  endpoints.forEach(ep => console.log(`  ${ep}`));
  console.log('━━━━━━━━━━━━━━━━━━━━━');

  await context.close();
  process.exit(0);
}

autoCapture().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});
