import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const SESSION_FILE = path.join(import.meta.dirname, '../.sessions', 'kimi.json');

(async () => {
  const sessionData = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  await context.addCookies(sessionData.cookies);
  
  const apiData = [];
  
  await page.route('**/apiv2/**', async (route, request) => {
    const url = request.url();
    const postData = request.postData() || '';
    
    const response = await route.fetch();
    let body = '';
    try { body = await response.text(); } catch {}
    
    apiData.push({ url, postData: postData.substring(0, 1000), responseBody: body.substring(0, 2000) });
  });
  
  await page.goto('https://kimi.com/', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(3000);
  
  const chatInput = await page.$('[contenteditable="true"], textarea, .chat-input-editor, [placeholder*="Ask"]');
  if (chatInput) {
    await chatInput.click();
    await page.keyboard.type('Hello, 1+1=?', { delay: 10 });
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter');
    console.log('Message sent, waiting for response...');
    await page.waitForTimeout(15000);
  }
  
  for (const d of apiData) {
    if (d.url.includes('ChatService/Chat') || d.url.includes('chat.v1')) {
      console.log('\n=== URL:', d.url);
      console.log('POST:', d.postData);
      console.log('RESP:', d.responseBody);
    }
  }
  
  await browser.close();
})();