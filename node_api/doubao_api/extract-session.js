import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SESSION_PATH = '/Users/fengzhi/Downloads/git/webcli/node_api/.sessions/doubao.json';

async function extractCookies() {
  const userDataDir = path.join(process.env.HOME, 'Library/Application Support/Google/Chrome');

  console.log('🔍 Launching Chrome with user profile...');

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
  });

  const page = context.pages()[0] || await context.newPage();

  try {
    console.log('🌐 Navigating to Doubao...');
    await page.goto('https://www.doubao.com/chat/', { waitUntil: 'networkidle', timeout: 30000 });

    console.log('🍪 Extracting cookies via CDP...');
    const cdpSession = await context.newCDPSession(page);
    const { cookies } = await cdpSession.send('Network.getAllCookies');

    console.log(`Found ${cookies.length} cookies via CDP:`);
    cookies.forEach(c => {
      console.log(`  ${c.name}=${c.value.substring(0, 50)}...`);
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
      user: 'chrome-profile',
      login: {
        loggedIn: true,
        mode: 'chrome-profile-extraction'
      }
    };

    const sessionDir = path.dirname(SESSION_PATH);
    if (!fs.existsSync(sessionDir)) {
      fs.mkdirSync(sessionDir, { recursive: true });
    }

    fs.writeFileSync(SESSION_PATH, JSON.stringify(sessionData, null, 2));
    console.log(`💾 Session saved to ${SESSION_PATH}`);

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await context.close();
  }
}

extractCookies();