/**
 * Run backtest on existing v4 strategy with modal handling
 */
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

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
  console.log('='.repeat(60));
  console.log(`Run v4 backtest on ${algorithmId}`);
  console.log('='.repeat(60));

  const sessionData = loadJson(SESSION_FILE);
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

    // Listen for build response (backtest start)
    const buildResponses = [];
    page.on('response', async (resp) => {
      if (resp.url().includes('/algorithm/index/build')) {
        try {
          buildResponses.push(JSON.parse(await resp.text()));
        } catch {}
      }
    });

    // Navigate to edit page
    console.log('\n[1] Opening edit page...');
    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Set backtest config
    console.log('[2] Setting config...');
    await page.evaluate(() => {
      const si = document.querySelector('#startTime');
      const ei = document.querySelector('#endTime');
      if (si) { si.removeAttribute('readonly'); si.value = '2023-01-01'; si.dispatchEvent(new Event('change')); }
      if (ei) { ei.removeAttribute('readonly'); ei.value = '2025-12-31'; ei.dispatchEvent(new Event('change')); }
    });
    await page.waitForTimeout(500);

    // Click 运行回测
    console.log('[3] Clicking 运行回测...');
    await page.evaluate(() => {
      const btn = document.querySelector('#full-backtest-button');
      if (btn) btn.click();
    });

    // Wait for modal
    await page.waitForTimeout(3000);

    // Click 确定 in the modal
    console.log('[4] Handling modal...');
    const confirmClicked = await page.evaluate(() => {
      // Find visible modal
      const modals = document.querySelectorAll('.modal, .bootstrap-dialog');
      for (const modal of modals) {
        if (modal.classList.contains('in') || (modal.style && modal.style.display === 'block')) {
          // Find the confirm button
          const buttons = modal.querySelectorAll('button');
          for (const btn of buttons) {
            if (btn.classList.contains('btn-primary') || btn.textContent.includes('确定')) {
              btn.click();
              return { found: true, text: btn.textContent.trim() };
            }
          }
          return { found: true, text: 'modal-visible-but-no-confirm-btn' };
        }
      }
      return { found: false };
    });
    console.log(`    Modal: ${JSON.stringify(confirmClicked)}`);

    // Wait for backtest to start
    await page.waitForTimeout(10000);
    const urlAfter = page.url();
    console.log(`\n[5] URL: ${urlAfter}`);

    // Check for backtestId
    let backtestId = null;
    const btMatch = urlAfter.match(/backtestId=([^&]+)/);
    if (btMatch) {
      backtestId = btMatch[1];
    } else if (buildResponses.length > 0) {
      for (const resp of buildResponses) {
        if (resp.data && resp.data.backtestId) {
          backtestId = resp.data.backtestId;
          break;
        }
        // Check for error messages
        if (resp.msg) console.log(`    Build response msg: ${resp.msg}`);
      }
    }

    if (!backtestId) {
      console.log('    ❌ No backtestId found. Checking page for errors...');
      const errors = await page.evaluate(() => {
        const results = [];
        // Check for error messages on page
        const body = document.body.textContent || '';
        const errorIdx = body.indexOf('错误');
        if (errorIdx >= 0) results.push(body.slice(Math.max(0, errorIdx-20), errorIdx+80));
        const errIdx = body.toLowerCase().indexOf('error');
        if (errIdx >= 0) results.push(body.slice(Math.max(0, errIdx-20), errIdx+80));
        return results;
      });
      errors.forEach((e, i) => console.log(`    Error[${i}]: ${e}`));
      await page.screenshot({ path: '/tmp/v4_fail.png', fullPage: true });
      await browser.close();
      process.exit(1);
    }

    console.log(`    ✅ Backtest ID: ${backtestId}`);

    // Poll for results
    console.log('\n[6] Polling...');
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
        if (stats?.data && (stats.data.report_done_seconds || stats.data.annual_return || stats.data.total_return)) {
          console.log('\n    ✅ Completed!');
          completed = true;
          console.log('\n=== KEY METRICS ===');
          const s = stats.data;
          ['annual_return', 'total_return', 'max_drawdown', 'sharpe', 'alpha', 'beta', 'information_ratio', 'win_rate'].forEach(k => {
            if (s[k] !== undefined && s[k] !== null) console.log(`  ${k}: ${typeof s[k] === 'number' ? s[k].toFixed(4) : s[k]}`);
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

    if (!completed) console.log('\n    Poll timeout');
    await browser.close();
    console.log(`\n✅ JQ URL: https://www.joinquant.com/algorithm/backtest?backtestId=${backtestId}`);

  } catch (err) {
    console.error('\n❌ Error:', err.message);
    await browser.close().catch(() => {});
    process.exit(1);
  }
}

main();
