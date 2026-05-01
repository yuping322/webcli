import { chromium } from 'playwright';
import path from 'path';

const profilePath = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome/Default');

(async () => {
  const browser = await chromium.launchPersistentContext(profilePath, { headless: false, args: ['--no-sandbox'] });
  const page = browser.pages()[0] || await browser.newPage();

  page.on('requestfinished', async (request) => {
    if (!request.url().includes('ChatService/Chat')) return;
    const response = await request.response();
    if (!response) return;
    console.log('\n=== Chat Response via requestfinished ===');
    console.log('URL:', request.url());
    console.log('Status:', response.status());
    console.log('Headers:', JSON.stringify(Object.fromEntries(response.headers()), null, 2));
    try {
      const buf = await response.body();
      console.log('Body length:', buf.length);
      console.log('Body hex (first 100):', Buffer.from(buf).toString('hex').substring(0, 100));
      
      // Decode
      let off = 0;
      while (off + 5 <= buf.length) {
        const flag = buf[off];
        const len = new DataView(buf.buffer, off + 1, 4).getUint32(0, false);
        off += 5;
        const msg = new TextDecoder().decode(buf.slice(off, off + len));
        console.log(`  [flag=${flag}, len=${len}]:`, msg.substring(0, 500));
        off += len;
      }
    } catch(e) {
      console.log('Body error:', e.message);
    }
  });

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(5000);

  const input = await page.$('[contenteditable="true"]');
  if (input) {
    await input.click();
    await page.type('[contenteditable="true"]', 'hello, 1+1=?');
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter');
    console.log('Message sent, waiting...');
    await page.waitForTimeout(20000);
  } else {
    console.log('No input found');
    await page.waitForTimeout(30000);
  }

  await browser.close();
})();