import { chromium } from 'playwright';
import { loadVolcengineSession } from './request/ensure-session.js';
import fs from 'fs';
import path from 'path';

const OUTPUT_DIR = 'data';
const CAPTURE_FILE = path.join(OUTPUT_DIR, 'ark-api-capture.json');

export async function captureArkAPI() {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const session = loadVolcengineSession();
  if (!session) {
    console.log('❌ 没有找到 Volcengine session，请先运行 --login');
    process.exit(1);
  }

  console.log('🍪 使用已保存的 session cookies');
  console.log(`👤 用户: ${session.user}`);
  console.log(`📊 ${session.cookies.length} 个 cookies`);

  const TARGET_URL = process.env.ARK_URL || 
    'https://console.volcengine.com/ark/region:ark+cn-beijing/experience/chat?modelId=doubao-seed-2-0-pro-260215';

  const context = await chromium.launchPersistentContext(
    process.env.HOME + '/Library/Application Support/Google/Chrome',
    { headless: false, viewport: { width: 1280, height: 800 } }
  );

  const page = context.pages()[0] || await context.newPage();

  const captured = [];

  page.on('request', req => {
    const url = req.url();
    if (url.includes('console.volcengine.com') && url.includes('/api/')) {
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
    if (url.includes('console.volcengine.com') && url.includes('/api/')) {
      try {
        const ct = resp.headers()['content-type'] || '';
        let body = null;
        if (ct.includes('json')) {
          body = await resp.json();
        } else if (ct.includes('text') || ct.includes('event-stream')) {
          body = await resp.text();
          if (body && body.length > 2000) body = body.substring(0, 2000) + '...[truncated]';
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

  console.log('🌐 正在打开 ARK 页面...');
  await page.goto(TARGET_URL, { waitUntil: 'networkidle', timeout: 60000 });
  console.log('✅ 页面已加载: ' + page.url());

  console.log('');
  console.log('📋 请在浏览器中发送一条测试消息，然后按 Ctrl+C 保存抓包数据');
  console.log('');

  process.on('SIGINT', () => {
    console.log('\n\n📝 正在保存抓包数据...');
    fs.writeFileSync(CAPTURE_FILE, JSON.stringify(captured, null, 2));
    console.log(`✅ 已保存 ${captured.length} 条请求到 ${CAPTURE_FILE}`);

    console.log('');
    console.log('━━━━ API 端点汇总 ━━━━');
    const endpoints = [...new Set(captured.filter(r => r.type === 'request').map(r => r.url))];
    endpoints.forEach(ep => console.log(`  ${ep}`));
    console.log('━━━━━━━━━━━━━━━━━━━━━');

    context.close().then(() => process.exit(0));
  });

  // Keep running
  await new Promise(() => {});
}
