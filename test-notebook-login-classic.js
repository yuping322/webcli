
import { BrowserEngine } from './node_api/common_auth/core/browser-engine.js';
import fs from 'node:fs';
import path from 'node:path';

async function test() {
  const sessionFile = path.resolve('./node_api/.sessions/ricequant.json');
  const sessionData = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
  
  const engine = new BrowserEngine({ headless: false });
  const { browser, context } = await engine.launchContext([]);
  
  const sanitizedCookies = sessionData.cookies.map(c => {
    let expires = -1;
    if (typeof c.expires === 'number' && !Number.isNaN(c.expires)) {
      expires = c.expires;
    } else if (c.expires instanceof Date) {
      expires = c.expires.getTime() / 1000;
    }
    return {
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path || '/',
      expires,
      httpOnly: !!c.httpOnly,
      secure: !!c.secure,
      sameSite: (c.sameSite || 'Lax').charAt(0).toUpperCase() + (c.sameSite || 'Lax').slice(1).toLowerCase()
    };
  });
  await context.addCookies(sanitizedCookies);
  
  const page = await context.newPage();
  const notebookUrl = 'https://www.ricequant.com/research/user/user_497381'; // no /lab
  await page.goto(notebookUrl, { waitUntil: 'networkidle', timeout: 60000 });
  
  console.log('Page URL after navigation:', page.url());
  console.log('Page title:', await page.title());
  
  await page.waitForTimeout(10000);
  
  const cookies = await context.cookies();
  const pageState = await page.evaluate(() => {
    const state = { url: window.location.href };
    if (document.body) {
      state.bodyDataset = { ...document.body.dataset };
    }
    try {
      if (window.Jupyter) {
        state.notebook = { baseUrl: window.Jupyter.notebook?.base_url || window.Jupyter?.base_url };
      }
    } catch(e) {}
    return state;
  });
  
  sessionData.cookies = cookies;
  sessionData.pageState = pageState;
  sessionData.directNotebookUrl = page.url();
  sessionData.timestamp = Date.now();
  fs.writeFileSync(sessionFile, JSON.stringify(sessionData, null, 2));
  console.log('Updated session file');
  
  await browser.close();
}

test().catch(console.error);
