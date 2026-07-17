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
    page.on('request', req => {
      if (req.url().includes('/algorithm/index/build')) {
        console.log('\n=== BUILD REQUEST ===');
        console.log('Body:', req.postData());
      }
    });
    page.on('response', res => {
      if (res.url().includes('/algorithm/index/build')) {
        res.text().then(t => console.log('BUILD RESPONSE:', t)).catch(() => {});
      }
    });

    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${ALGORITHM_ID}`, {
      waitUntil: 'networkidle', timeout: 30000
    });
    console.log('Page loaded');
    await new Promise(r => setTimeout(r, 3000));
    
    // Close any modal/dialog
    const modalClose = await page.$('[class*="close"], .modal .btn-default, .modal button, .bootstrap-dialog .close, .bootstrap-dialog button');
    if (modalClose) {
      console.log('Closing modal:', await modalClose.textContent().catch(() => 'unknown'));
      await modalClose.click().catch(() => {});
      await new Promise(r => setTimeout(r, 1000));
    }
    
    // Dismiss any bootstrap dialog
    await page.evaluate(() => {
      document.querySelectorAll('.modal, .bootstrap-dialog').forEach(el => {
        el.style.display = 'none';
        el.classList.remove('in');
      });
    }).catch(() => {});
    await new Promise(r => setTimeout(r, 500));
    
    // Click the run button
    const btn = await page.$('#run_backtest, [data-action="run"], button:has-text("运行回测"), a:has-text("运行回测"), button:has-text("运行"), a:has-text("运行")');
    if (btn) {
      console.log('Clicking run button');
      await btn.click();
    } else {
      console.log('Run button not found, trying snapshot...');
      const allText = await page.evaluate(() => document.body.innerText);
      const lines = allText.split('\n').filter(l => l.includes('运行') || l.includes('回测'));
      console.log('Lines containing 运行/回测:', lines.slice(0, 10));
      
      // Try all buttons
      const allBtns = await page.$$('button, a.btn');
      for (const b of allBtns) {
        const txt = await b.textContent().catch(() => '');
        if (txt.includes('运行') || txt.includes('回测')) console.log('Found element:', txt, await b.getAttribute('class').catch(()=>''), await b.getAttribute('id').catch(()=>''));
      }
    }
    
    await new Promise(r => setTimeout(r, 30000));
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
