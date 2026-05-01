import { chromium } from 'playwright';
import fs from 'fs';

(async () => {
  const s = JSON.parse(fs.readFileSync('../.sessions/kimi.json', 'utf8'));
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  await context.addCookies(s.cookies);
  const page = await context.newPage();

  page.on('request', req => {
    if (req.url().includes('ChatService')) {
      console.log('\n=== GRPC REQUEST ===');
      console.log('URL:', req.url());
      console.log('METHOD:', req.method());
      const h = req.headers();
      Object.entries(h).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
    }
  });

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(3000);

  const input = await page.$('[contenteditable="true"]');
  if (input) {
    await input.click();
    await page.keyboard.type('hi', { delay: 10 });
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(8000);
  } else {
    await page.waitForTimeout(30000);
  }

  await browser.close();
})();