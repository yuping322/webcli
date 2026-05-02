#!/usr/bin/env node
/**
 * Spawn RiceQuant Notebook Server if it's down (503)
 */
import fs from 'node:fs';
import { BrowserEngine } from './node_api/common_auth/core/browser-engine.js';

const SESSION_FILE = './node_api/.sessions/ricequant.json';
const SPAWN_URL = 'https://www.ricequant.com/research/hub/spawn/user_497381';

async function main() {
  if (!fs.existsSync(SESSION_FILE)) {
    console.error('Session file not found:', SESSION_FILE);
    process.exit(1);
  }

  const session = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
  const cookies = session.cookies || [];

  const engine = new BrowserEngine({ headless: true });
  const { browser, context } = await engine.launchContext([]);

  try {
    await context.addCookies(cookies.map(c => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path || '/',
      expires: c.expires || -1,
      httpOnly: !!c.httpOnly,
      secure: !!c.secure,
      sameSite: (c.sameSite || 'Lax').charAt(0).toUpperCase() + (c.sameSite || 'Lax').slice(1).toLowerCase()
    })));

    const page = await context.newPage();
    console.error('Visiting spawn URL...');
    await page.goto(SPAWN_URL, { waitUntil: 'networkidle', timeout: 30000 });

    console.error('Page URL:', page.url());
    console.error('Page title:', await page.title());

    // Check if there's a "Start My Server" button
    const startButton = await page.$('text=Start My Server');
    if (startButton) {
      console.error('Clicking "Start My Server" button...');
      await startButton.click();
    }

    // Wait for spawn/redirect to complete
    await page.waitForTimeout(5000);

    // Check if we're now on the tree/lab page
    const url = page.url();
    console.error('Final URL:', url);

    if (url.includes('/tree') || url.includes('/lab')) {
      console.error('Server appears to be running!');
      // Save updated cookies
      const updatedCookies = await context.cookies();
      session.cookies = updatedCookies;
      fs.writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2));
      console.error('Session updated.');
    } else {
      console.error('Server may still be spawning. Check the browser window.');
    }
  } finally {
    await browser.close();
  }
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
