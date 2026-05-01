import { chromium } from 'playwright';
import fs from 'fs';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('request', req => {
    if (req.url().includes('/api/device/') || req.url().includes('/api/config')) {
      console.log('REQ', req.method(), req.url());
      console.log('  HEADERS:', JSON.stringify(req.headers(), null, 2));
      console.log('  BODY:', req.postData() || '(empty)');
    }
  });

  page.on('response', async resp => {
    if (resp.url().includes('/api/device/') || resp.url().includes('/api/config')) {
      console.log('RES', resp.status(), resp.url());
      console.log('  BODY:', await resp.text());
    }
  });

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(5000);

  const cookies = await context.cookies();
  console.log('\n=== COOKIES ===');
  cookies.forEach(c => console.log(`${c.name} -> ${c.value.substring(0, 20)}... domain:${c.domain}`));

  await browser.close();
})();