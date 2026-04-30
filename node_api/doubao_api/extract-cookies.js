import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SESSION_PATH = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/doubao.json';

async function connectAndExtract() {
  console.log('🔌 Connecting to Chrome via remote debugging...');

  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  console.log(`Connected. Pages: ${browser.contexts().length}`);

  const defaultContext = browser.contexts()[0];
  const page = defaultContext.pages().find(p => p.url().includes('doubao.com'));

  let context = defaultContext;

  if (!page) {
    console.log('No Doubao tab found, creating new one...');
    const newPage = await defaultContext.newPage();
    await newPage.goto('https://www.doubao.com/chat/', { waitUntil: 'load', timeout: 30000 });
    await newPage.waitForTimeout(5000);
  }

  console.log('🍪 Extracting cookies via CDP...');

  const cdpSession = await context.newCDPSession(context.pages()[0]);
  const { cookies } = await cdpSession.send('Network.getAllCookies');

  const flowCurSec = cookies.find(c => c.name === 'flow_cur_user_sec_id');
  console.log(`flow_cur_user_sec_id: ${flowCurSec ? (flowCurSec.value || '(empty)') : 'NOT FOUND'}`);
  console.log(`ttwid: ${cookies.find(c => c.name === 'ttwid') ? 'present' : 'NOT FOUND'}`);

  console.log(`Total cookies: ${cookies.length}`);
  cookies.forEach(c => {
    const val = c.value.substring(0, 30) || '(empty)';
    console.log(`  ${c.name}=${val} (domain:${c.domain}, httpOnly:${c.httpOnly})`);
  });

  const sessionData = {
    cookies: cookies.map(c => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      expires: c.expires,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite
    })),
    timestamp: Date.now(),
    capturedAt: new Date().toISOString(),
    url: 'https://www.doubao.com/chat/',
    user: 'cdp-extraction',
    login: { loggedIn: true, mode: 'cdp-extraction' }
  };

  const sessionDir = path.dirname(SESSION_PATH);
  if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });
  fs.writeFileSync(SESSION_PATH, JSON.stringify(sessionData, null, 2));
  console.log(`\n💾 Session saved to ${SESSION_PATH}`);

  await browser.close();
}

connectAndExtract().catch(console.error);