/**
 * Final attempt: Use an EXISTING strategy's algorithmId, 
 * overwrite code, and run backtest
 */
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';
import fs from 'node:fs';

const CODE_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v4_alpha_csi1000/strategy.py';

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
  console.log('='.repeat(60));
  console.log('QuantGPT v4 Backtest Runner');
  console.log('='.repeat(60));

  const code = fs.readFileSync(CODE_FILE, 'utf8');
  const sessionData = loadJson(SESSION_FILE);

  // Step 1: Get an existing strategy's algorithmId
  // Use quantgpt_v3_real_csi1000 (08a7f3a9f36dc1bafbfed4600f870988)
  // This strategy already works for backtesting
  const algorithmId = '08a7f3a9f36dc1bafbfed4600f870988'; // quantgpt_v3_real_csi1000

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  try {
    const ctx = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    });
    const jqCookies = normalizeCookies(
      sessionData.cookies.filter(c => c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com')
    );
    await ctx.addCookies(jqCookies);
    const page = await ctx.newPage();

    // Navigate to strategy edit page
    console.log(`\n[1] Opening strategy ${algorithmId}...`);
    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);
    console.log(`    URL: ${page.url()}`);

    // Rename the strategy so we can identify it later
    console.log('\n[2] Renaming to quantgpt_v4_alpha_csi1000...');
    await page.evaluate(() => {
      const titleBox = document.querySelector('#title-box');
      if (titleBox) {
        titleBox.value = 'quantgpt_v4_alpha_csi1000';
        titleBox.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    // Set the code via CodeMirror
    console.log('\n[3] Setting v4 code via CodeMirror...');
    const codeSet = await page.evaluate((c) => {
      let editor = null;
      if (typeof window.codeEditor !== 'undefined') editor = window.codeEditor;
      else {
        const cm = document.querySelector('.CodeMirror');
        if (cm && cm.CodeMirror) editor = cm.CodeMirror;
      }
      if (editor) {
        editor.setValue(c);
        return true;
      }
      return false;
    }, code);
    console.log(`    Code set: ${codeSet}`);
    await page.waitForTimeout(2000); // Wait for auto-save

    // Save via the page (click save or trigger auto-save)
    console.log('\n[4] Saving...');
    await page.evaluate(() => {
      // Try triggering save by dispatching an event
      const textarea = document.querySelector('#code');
      if (textarea) {
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    await page.waitForTimeout(2000);

    // Set backtest config
    console.log('\n[5] Setting backtest config...');
    await page.evaluate(() => {
      const si = document.querySelector('#startTime');
      const ei = document.querySelector('#endTime');
      if (si) { si.removeAttribute('readonly'); si.value = '2023-01-01'; si.dispatchEvent(new Event('change')); }
      if (ei) { ei.removeAttribute('readonly'); ei.value = '2025-12-31'; ei.dispatchEvent(new Event('change')); }
    });
    await page.waitForTimeout(500);

    // Click "运行回测"
    console.log('\n[6] Clicking 运行回测...');
    await page.evaluate(() => {
      const btn = document.querySelector('#full-backtest-button');
      if (btn) btn.click();
    });

    // Wait for and handle modal
    await page.waitForTimeout(3000);
    console.log('[7] Handling modal...');
    const modalResult = await page.evaluate(() => {
      const modals = document.querySelectorAll('.modal, .bootstrap-dialog');
      for (const modal of modals) {
        if (modal.classList.contains('in') || (modal.style && modal.style.display === 'block')) {
          const buttons = modal.querySelectorAll('button');
          for (const btn of buttons) {
            if (btn.classList.contains('btn-primary') || btn.textContent.includes('确定')) {
              btn.click();
              return { ok: true, btnText: btn.textContent.trim() };
            }
          }
        }
      }
      return { ok: false };
    });
    console.log(`    Modal: ${JSON.stringify(modalResult)}`);

    // Wait for backtest to process
    await page.waitForTimeout(15000);
    const urlAfter = page.url();
    console.log(`\n[8] URL after: ${urlAfter}`);

    // Check for backtestId
    let backtestId = null;
    const btMatch = urlAfter.match(/backtestId=([^&]+)/);
    if (btMatch) {
      backtestId = btMatch[1];
    } else {
      // Try to find via the page content
      console.log('    No backtestId in URL, checking page...');
      const pageInfo = await page.evaluate(() => {
        const bd = document.body.textContent || '';
        const errorIdx = bd.indexOf('错误');
        const errIdx = bd.toLowerCase().indexOf('error');
        return {
          hasError: errorIdx >= 0,
          errorContext: errorIdx >= 0 ? bd.slice(Math.max(0, errorIdx-30), errorIdx+100) : '',
          title: document.title,
          url: window.location.href
        };
      });
      console.log(`    ${JSON.stringify(pageInfo, null, 2)}`);
      await page.screenshot({ path: '/tmp/v4_final_fail.png', fullPage: true });
      console.log('    Screenshot: /tmp/v4_final_fail.png');
    }

    if (!backtestId) {
      console.log('\n❌ Failed to start backtest');
      await browser.close();
      process.exit(1);
    }

    console.log(`\n✅ Backtest ID: ${backtestId}`);

    // Poll for results
    console.log('\n[9] Polling...');
    const client = new JoinQuantStrategyClient({ sessionPayload: sessionData });
    const maxWaitMs = 600 * 1000;
    const pollMs = 30 * 1000;
    const startMs = Date.now();
    let completed = false;

    while (Date.now() - startMs < maxWaitMs) {
      await new Promise(resolve => setTimeout(resolve, pollMs));
      try {
        const stats = await client.getBacktestStats(backtestId);
        process.stdout.write('.');
        if (stats?.data && (stats.data.report_done_seconds || stats.data.sharpe !== undefined)) {
          console.log('\n\n✅ Completed!');
          completed = true;
          console.log('\n=== KEY METRICS ===');
          const s = stats.data;
          ['annual_return', 'total_return', 'max_drawdown', 'sharpe', 'alpha', 'beta', 'information_ratio', 'win_rate', 'volatility'].forEach(k => {
            if (s[k] !== undefined && s[k] !== null) {
              const v = typeof s[k] === 'number' ? s[k].toFixed(4) : s[k];
              console.log(`  ${k}: ${v}`);
            }
          });

          const fullReport = await client.getFullReport(backtestId, {});
          const resultPath = client.writeArtifact(`backtest-v4-${backtestId}`, fullReport);
          console.log(`\nFull report: ${resultPath}`);
          break;
        }
      } catch (e) {
        process.stdout.write('x');
      }
    }

    if (!completed) console.log('\n    ⚠️ Poll timeout');
    await browser.close();
    console.log(`\n🔗 JQ URL: https://www.joinquant.com/algorithm/backtest?backtestId=${backtestId}`);

  } catch (err) {
    console.error('\n❌ Error:', err.message);
    await browser.close().catch(() => {});
    process.exit(1);
  }
}

main();
