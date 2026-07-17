#!/usr/bin/env node
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { launchBrowserWithSession } from './joinquant_strategy/utils/browser-session.js';

const ALGORITHM_ID = 'a006b2c3368c6761d02fb651dc6ee19c';

async function main() {
  await ensureJoinQuantSession({});
  const { browser, context, page } = await launchBrowserWithSession({
    headed: true,
    browserArgs: ['--disable-blink-features=AutomationControlled'],
    contextOptions: {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 720 }
    }
  });

  try {
    // Listen for the build request
    page.on('request', req => {
      if (req.url().includes('/algorithm/index/build')) {
        console.log('\n=== BUILD REQUEST ===');
        console.log('URL:', req.url());
        console.log('Method:', req.method());
        console.log('Headers:', JSON.stringify(req.headers(), null, 2));
        console.log('Body:', req.postData());
      }
    });
    page.on('response', res => {
      if (res.url().includes('/algorithm/index/build')) {
        console.log('\n=== BUILD RESPONSE ===');
        console.log('Status:', res.status());
        res.text().then(t => console.log('Body:', t)).catch(() => {});
      }
    });

    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${ALGORITHM_ID}`, {
      waitUntil: 'networkidle',
      timeout: 30000
    });
    console.log('Page loaded, waiting 5s for you...');
    await new Promise(r => setTimeout(r, 5000));
    console.log('Clicking the default backtest button...');
    
    // Try different selectors for the backtest button
    const btn = await page.$('[class*="backtest"], [class*="run"], [class*="build"], [class*="submit"], button:has-text("运行"), button:has-text("回测")');
    if (btn) {
      console.log('Found button:', await btn.textContent());
      await btn.click();
    } else {
      // Try looking at the page
      const text = await page.textContent('body') || '';
      const idx = text.indexOf('运行');
      console.log('Page snapshot around "运行":', text.slice(Math.max(0, idx - 50), idx + 100));
    }
    
    await new Promise(r => setTimeout(r, 60000));
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
