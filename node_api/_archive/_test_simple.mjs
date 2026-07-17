/**
 * Test: Create new strategy with simple code, then run backtest.
 * This tests if the workflow works at all.
 */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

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

const SIMPLE_CODE = `from jqdata import *
def initialize(context):
    set_option('use_real_price', True)
    g.stocks = get_index_stocks('000300.XSHG')
    run_monthly(handle, 1)
def handle(context):
    cash = context.portfolio.total_value / len(g.stocks)
    for s in g.stocks:
        order_target_value(s, cash)
`;

async function main() {
  console.log('='.repeat(60));
  console.log('Test: Create + simple code + run backtest');
  console.log('='.repeat(60));

  const sessionData = loadJson(SESSION_FILE);
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  try {
    const ctx = await browser.newContext();
    const jqCookies = normalizeCookies(
      sessionData.cookies.filter(c => c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com')
    );
    await ctx.addCookies(jqCookies);
    const page = await ctx.newPage();

    // Capture network requests for debugging
    page.on('response', async (resp) => {
      if (resp.url().includes('/algorithm/index/build')) {
        const text = await resp.text();
        console.log('\n  BUILD RESPONSE:', text.slice(0, 300));
      }
      if (resp.url().includes('/algorithm/index/save')) {
        const text = await resp.text();
        if (text.length < 100) console.log('  SAVE RESPONSE:', text);
      }
    });

    // Capture console errors
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.log(`  CONSOLE ERROR: ${msg.text().slice(0, 200)}`);
      }
    });

    // Create new strategy
    console.log('\n[1] Creating new strategy...');
    await page.goto('https://www.joinquant.com/algorithm/index/new?type=stock', {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);

    let match = page.url().match(/algorithmId=([^&]+)/);
    if (!match) throw new Error('Failed to create strategy');
    const algorithmId = match[1];
    console.log(`    algorithmId: ${algorithmId}`);

    // Set code via CodeMirror
    console.log('\n[2] Setting code...');
    const codeSet = await page.evaluate((c) => {
      let editor = window.codeEditor;
      if (!editor) {
        const cm = document.querySelector('.CodeMirror');
        if (cm && cm.CodeMirror) editor = cm.CodeMirror;
      }
      if (editor) { editor.setValue(c); return true; }
      return false;
    }, SIMPLE_CODE);
    console.log(`    Code set: ${codeSet}`);
    await page.waitForTimeout(2000);

    // Set config
    console.log('\n[3] Setting config...');
    await page.evaluate(() => {
      const si = document.querySelector('#startTime');
      const ei = document.querySelector('#endTime');
      if (si) { si.removeAttribute('readonly'); si.value = '2023-01-01'; }
      if (ei) { ei.removeAttribute('readonly'); ei.value = '2025-12-31'; }
    });
    await page.waitForTimeout(1000);

    // Click run
    console.log('\n[4] Clicking 运行回测...');
    await page.evaluate(() => {
      const btn = document.querySelector('#full-backtest-button');
      if (btn) btn.click();
    });
    await page.waitForTimeout(3000);

    // Handle modal
    console.log('[5] Handling modal...');
    await page.evaluate(() => {
      for (const modal of document.querySelectorAll('.modal')) {
        if (modal.classList.contains('in') || modal.style.display === 'block') {
          for (const btn of modal.querySelectorAll('button')) {
            if (btn.classList.contains('btn-primary') || btn.textContent.includes('确定')) {
              btn.click();
              return;
            }
          }
        }
      }
    });

    // Wait and check
    await page.waitForTimeout(15000);
    const finalUrl = page.url();
    console.log(`\n[6] Final URL: ${finalUrl}`);

    const btMatch = finalUrl.match(/backtestId=([^&]+)/);
    if (btMatch) {
      console.log(`\n✅ BACKTEST STARTED! ID: ${btMatch[1]}`);

      // Poll for results
      const client = new JoinQuantStrategyClient({ sessionPayload: sessionData });
      const maxWaitMs = 300 * 1000;
      const startMs = Date.now();
      let completed = false;

      while (Date.now() - startMs < maxWaitMs) {
        await new Promise(r => setTimeout(r, 30000));
        try {
          const stats = await client.getBacktestStats(btMatch[1]);
          process.stdout.write('.');
          if (stats?.data && (stats.data.sharpe !== undefined || stats.data.report_done_seconds)) {
            console.log('\n✅ Done!');
            console.log(JSON.stringify(stats.data, null, 2));
            completed = true;
            break;
          }
        } catch (e) { process.stdout.write('x'); }
      }
      if (!completed) console.log('\nPoll timeout');
    } else {
      // Check for error
      const bodyText = await page.textContent('body');
      console.log('\n❌ No backtest started');
      
      // Capture error details
      const pageInfo = await page.evaluate(() => {
        // Look for error messages or validation messages
        const errs = [];
        document.querySelectorAll('.alert, .error, .text-danger, [class*="error"], [class*="alert"]').forEach(el => {
          if (el.textContent.trim()) errs.push(el.textContent.trim().slice(0, 200));
        });
        const title = document.title;
        const notifications = [];
        document.querySelectorAll('.notification, .toast, .message').forEach(el => {
          if (el.textContent.trim()) notifications.push(el.textContent.trim().slice(0, 200));
        });
        return { errors: errs, title, notifications };
      });
      console.log('  Page info:', JSON.stringify(pageInfo, null, 2));
      
      // Capture network errors
      await page.screenshot({ path: '/tmp/test_simple_fail.png', fullPage: true });
      const html = await page.content();
      fs.writeFileSync('/tmp/test_simple_fail.html', html, 'utf8');
      console.log('  Saved: /tmp/test_simple_fail.*');
    }

    await browser.close();
  } catch (err) {
    console.error('\n❌ Error:', err.message);
    await browser.close().catch(() => {});
  }
}

main();
