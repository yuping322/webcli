/** Debug: check what error occurs when running backtest */
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';
import fs from 'node:fs';

const algorithmId = '55e5ba0f06e5a74d07626aba693f318f';

function normalizeCookies(cookies) {
  return cookies.map(c => {
    const e = c.expires;
    let expires = undefined;
    if (e != null && typeof e === 'object') expires = (e.low != null) ? Number(e.low) : undefined;
    else if (e != null && typeof e === 'bigint') expires = Number(e);
    else if (e != null) expires = Number(e);
    if (expires != null && (expires < 0 || expires > 2147483647)) expires = 2147483647;
    return { ...c, expires };
  });
}

async function main() {
  const sessionData = loadJson(SESSION_FILE);
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });

  try {
    const ctx = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
    });
    const jqCookies = normalizeCookies(
      sessionData.cookies.filter(c => c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com')
    );
    await ctx.addCookies(jqCookies);
    const page = await ctx.newPage();

    // Listen for network requests
    const responses = [];
    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/algorithm/index/build') || url.includes('/algorithm/index/save')) {
        try {
          const body = await response.text();
          responses.push({ url: url.slice(0, 100), status: response.status(), body: body.slice(0, 500) });
        } catch {}
      }
    });

    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('error') || text.includes('50001') || text.includes('Error') || text.includes('失败')) {
        console.log(`  CONSOLE: [${msg.type()}] ${text.slice(0, 200)}`);
      }
    });

    // Navigate to edit page
    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Set the code and config
    await page.evaluate((c) => {
      // Set code
      let editor = null;
      if (typeof window.codeEditor !== 'undefined') editor = window.codeEditor;
      else {
        const cm = document.querySelector('.CodeMirror');
        if (cm && cm.CodeMirror) editor = cm.CodeMirror;
      }
      if (editor) editor.setValue(c);

      // Set config
      const si = document.querySelector('#startTime');
      const ei = document.querySelector('#endTime');
      if (si) { si.removeAttribute('readonly'); si.value = '2023-01-01'; }
      if (ei) { ei.removeAttribute('readonly'); ei.value = '2025-12-31'; }
    }, "from jqdata import *\ndef initialize(context):\n    set_option('use_real_price', True)\n    g.security = get_index_stocks('000300.XSHG')\ndef handle_data(context, data):\n    pass");

    await page.waitForTimeout(1000);

    // Click full-backtest-button
    const btnResult = await page.evaluate(() => {
      const btn = document.querySelector('#full-backtest-button');
      if (!btn) return { found: false };
      
      // Get btn properties
      const rect = btn.getBoundingClientRect();
      const style = window.getComputedStyle(btn);
      
      // Trigger click via different methods
      btn.removeAttribute('style');
      const evt = new MouseEvent('click', { bubbles: true, cancelable: true });
      btn.dispatchEvent(evt);
      
      return {
        found: true,
        rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
        pointerEvents: style.pointerEvents,
        className: btn.className,
        id: btn.id,
        text: btn.textContent.trim().slice(0, 30)
      };
    });
    console.log('Button info:', JSON.stringify(btnResult, null, 2));

    await page.waitForTimeout(10000);

    // Check the URL and page
    console.log('\nURL after click:', page.url());
    console.log('\nPage title:', await page.title());

    // Check for error modals
    const errorEl = await page.evaluate(() => {
      const errEls = document.querySelectorAll('.error, .alert, .modal, [class*="error"], [class*="alert"]');
      const results = [];
      for (const el of errEls) {
        if (el.offsetParent !== null || el.classList.contains('modal')) {
          results.push({
            tag: el.tagName,
            id: el.id,
            class: el.className,
            text: (el.textContent || '').trim().slice(0, 200),
            display: window.getComputedStyle(el).display
          });
        }
      }
      return results.slice(0, 5);
    });
    if (errorEl.length > 0) {
      console.log('\nError elements found:');
      console.log(JSON.stringify(errorEl, null, 2));
    }

    // Check for recent response
    if (responses.length > 0) {
      console.log('\nBackend responses:');
      console.log(JSON.stringify(responses, null, 2));
    }

    // Check page body for '50001' or key error messages
    const bodyText = await page.textContent('body');
    const keywords = ['50001', '错误', '失败', 'error', 'SyntaxError', 'NameError', 'ImportError'];
    for (const kw of keywords) {
      const idx = bodyText.indexOf(kw);
      if (idx >= 0) {
        console.log(`\nFound "${kw}" at pos ${idx}:`);
        console.log(`  ...${bodyText.slice(Math.max(0,idx-30), idx+150)}...`);
      }
    }

    await page.screenshot({ path: '/tmp/v4_debug.png', fullPage: true });
    console.log('\nScreenshot saved to /tmp/v4_debug.png');

    // Save page HTML
    const html = await page.content();
    fs.writeFileSync('/tmp/v4_debug.html', html, 'utf8');
    console.log('HTML saved to /tmp/v4_debug.html');

    await browser.close();
  } catch (err) {
    console.error('Error:', err.message);
    await browser.close().catch(() => {});
  }
}

main();
