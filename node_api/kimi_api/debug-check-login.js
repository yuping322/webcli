import { chromium } from 'playwright';
import path from 'path';

const profilePath = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome/Default');

(async () => {
  const browser = await chromium.launchPersistentContext(profilePath, { 
    headless: false, 
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled']
  });
  const page = browser.pages()[0] || await browser.newPage();

  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(5000);

  const title = await page.title();
  const url = page.url();
  console.log('URL:', url);
  console.log('Title:', title);

  // Check if logged in
  const kimiAuth = await page.evaluate(() => {
    return document.cookie.split('; ').find(c => c.startsWith('kimi-auth=')) || 'NOT FOUND';
  });
  console.log('kimi-auth cookie:', kimiAuth ? kimiAuth.substring(0, 50) + '...' : 'NONE');

  const pageText = await page.evaluate(() => document.body.innerText.substring(0, 500));
  console.log('Page text:', pageText);
  
  const hasInput = await page.$('[contenteditable="true"]') !== null;
  console.log('Has chat input:', hasInput);

  // Check localStorage for auth
  const lsKeys = await page.evaluate(() => {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      keys.push(localStorage.key(i));
    }
    return keys;
  });
  console.log('localStorage keys:', lsKeys);

  // Take screenshot
  await page.screenshot({ path: 'kimi-state.png', fullPage: false });
  console.log('Screenshot saved to kimi-state.png');

  // Wait for user to check
  console.log('\nWaiting 20s for you to check the screenshot...');
  await page.waitForTimeout(20000);
  
  await browser.close();
})();