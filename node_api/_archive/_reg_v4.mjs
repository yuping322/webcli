/**
 * Registration script for quantgpt_v4_alpha_csi1000
 * Full Playwright flow: create → extract context → save → run backtest
 * 
 * The API-based backtest fails for new strategies (50001),
 * so we use Playwright throughout to ensure full context extraction.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { SESSION_FILE, OUTPUT_ROOT } from './joinquant_strategy/paths.js';

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v4_alpha_csi1000/strategy.py';
const STRATEGY_NAME = 'quantgpt_v4_alpha_csi1000';

const BACKTEST_CONFIG = {
  startTime: '2023-01-01',
  endTime: '2025-12-31',
  baseCapital: '1000000',
  frequency: 'day'
};

function normalizeCookies(cookies) {
  return cookies.map(c => {
    const e = c.expires;
    let expires = undefined;
    if (e != null && typeof e === 'object') {
      expires = (e.low != null) ? Number(e.low) : undefined;
    } else if (e != null && typeof e === 'bigint') {
      expires = Number(e);
    } else if (e != null) {
      expires = Number(e);
    }
    if (expires != null && (expires < 0 || expires > 2147483647)) {
      expires = 2147483647;
    }
    return { ...c, expires };
  });
}

/**
 * Extract backtest parameters from the edit page HTML
 * by evaluating JS in the Playwright page context.
 */
async function extractContextFromPage(page, algorithmId) {
  return await page.evaluate((aid) => {
    // Try to get from various sources in the JQ page

    // Method 1: window.tokenData
    let token = '';
    if (typeof window.tokenData !== 'undefined' && window.tokenData.value) {
      token = window.tokenData.value;
    }

    // Method 2: Find hidden token input
    if (!token) {
      const tokenInput = document.querySelector('input[name="token"]');
      if (tokenInput) token = tokenInput.value;
    }

    // Get userId from various sources
    let userId = '';
    const userIdInput = document.querySelector('input[name="algorithm[userId]"]');
    if (userIdInput) userId = userIdInput.value;
    
    if (!userId && typeof window.user_id !== 'undefined') {
      userId = String(window.user_id);
    }

    // Get pyVersion
    let pyVersion = '3';
    const pyInput = document.querySelector('input[name="backtest[pyVersion]"]');
    if (pyInput) pyVersion = pyInput.value || '3';

    // Get backtest type
    let backtestType = '1';
    const typeInput = document.querySelector('input[name="backtest[type]"]');
    if (typeInput) backtestType = typeInput.value || '1';

    // Get strategy name
    let name = '';
    const titleBox = document.querySelector('#title-box');
    if (titleBox) name = titleBox.value;
    if (!name) name = document.title.replace(' - 聚宽', '').trim();

    return {
      algorithmId: aid,
      token,
      userId,
      pyVersion,
      backtestType,
      name
    };
  }, algorithmId);
}

async function main() {
  console.log('='.repeat(60));
  console.log('QuantGPT v4 Alpha CSI1000 Registration (Full Playwright)');
  console.log('='.repeat(60));

  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log(`[1] Code: ${code.length} chars`);

  console.log('\n[2] Launching browser with session...');
  const sessionData = loadJson(SESSION_FILE);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  let algorithmId = null;
  let context = null;

  try {
    const browserContext = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
    });

    const jqCookies = normalizeCookies(
      sessionData.cookies.filter(c =>
        c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com' || c.domain === 'joinquant.com'
      )
    );
    await browserContext.addCookies(jqCookies);
    const page = await browserContext.newPage();

    // --- Step A: Create new strategy ---
    console.log('[3] Creating new strategy...');

    // Try direct new URL first
    await page.goto('https://www.joinquant.com/algorithm/index/new?type=stock', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

    let currentUrl = page.url();
    let match = currentUrl.match(/algorithmId=([^&]+)/);

    if (!match) {
      console.log('    Direct URL failed, trying list page...');
      await page.goto('https://www.joinquant.com/algorithm/index/list', {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

      // Try clicking "新建策略" button
      try {
        const btn = page.locator('button:has-text("新建策略"), a:has-text("新建策略"), text=新建策略').first();
        await btn.waitFor({ state: 'visible', timeout: 10000 });
        await btn.click();
        await page.waitForTimeout(3000);
      } catch (e) {
        console.log('    "新建策略" click failed:', e.message);
        await page.screenshot({ path: '/tmp/v4_list_fail.png', fullPage: true });
      }

      // Look for stock strategy link
      try {
        const stockLink = page.locator('a[href*="type=stock"]').first();
        if (await stockLink.count() > 0) {
          await stockLink.click();
          await page.waitForTimeout(3000);
        }
      } catch (e) {
        console.log('    Stock link click failed:', e.message);
      }

      currentUrl = page.url();
      match = currentUrl.match(/algorithmId=([^&]+)/);
    }

    if (!match) {
      console.log('    FAILED to create strategy. URL:', currentUrl);
      await page.screenshot({ path: '/tmp/v4_create_fail.png', fullPage: true });
      const content = await page.content();
      fs.writeFileSync('/tmp/v4_create_fail.html', content, 'utf8');
      await browser.close();
      process.exit(1);
    }

    algorithmId = match[1];
    console.log(`    ✅ Created! algorithmId = ${algorithmId}`);
    console.log(`    URL: ${currentUrl}`);

    // --- Step B: Extract context from page directly ---
    console.log('\n[4] Extracting context from page...');
    await page.waitForTimeout(2000); // Wait for JS to render

    context = await extractContextFromPage(page, algorithmId);
    console.log(`    token: ${context.token ? context.token.slice(0, 15) + '...' : '❌ MISSING'}`);
    console.log(`    userId: ${context.userId || '❌ MISSING'}`);
    console.log(`    name: ${context.name}`);
    console.log(`    pyVersion: ${context.pyVersion}`);

    if (!context.token) {
      console.log('    ❌ No CSRF token! Trying fallback extraction...');
      const html = await page.content();
      // Save debug
      fs.writeFileSync('/tmp/v4_context_fail.html', html, 'utf8');
      await page.screenshot({ path: '/tmp/v4_context_fail.png', fullPage: true });
      console.log('    Debug files saved to /tmp/v4_context_fail.*');
      await browser.close();
      process.exit(1);
    }

    // --- Step C: Save code via Playwright ---
    console.log('\n[5] Saving code via Playwright...');

    // Fill in the code editor
    // JQ uses CodeMirror - we need to set code via textarea or JS
    try {
      // Method 1: Find textarea and set value
      const textarea = page.locator('textarea#code_area, textarea.code-area, textarea[name="algorithm[code]"]').first();
      if (await textarea.count() > 0) {
        await textarea.fill(code);
        console.log('    Filled textarea');
      } else {
        // Method 2: Use CodeMirror API
        await page.evaluate((c) => {
          const editors = document.querySelectorAll('.CodeMirror');
          for (const ed of editors) {
            const cm = ed.CodeMirror || (ed.parentElement && ed.parentElement.CodeMirror);
            if (cm && typeof cm.setValue === 'function') {
              cm.setValue(c);
              return true;
            }
          }
          // Try window.codeEditor or window.editor
          if (window.codeEditor && typeof window.codeEditor.setValue === 'function') {
            window.codeEditor.setValue(c);
            return true;
          }
          return false;
        }, code);
        console.log('    Set code via CodeMirror API');
      }
    } catch (e) {
      console.log('    Code fill warning:', e.message);
    }

    // Click save button
    await page.waitForTimeout(1000);
    try {
      const saveBtn = page.locator('button:has-text("保存"), a:has-text("保存"), input[value="保存"]').first();
      await saveBtn.waitFor({ state: 'visible', timeout: 5000 });
      await saveBtn.click();
      console.log('    Clicked save button');
      await page.waitForTimeout(3000);
    } catch (e) {
      console.log('    Save click warning:', e.message);
    }

    // Also save via API as backup
    console.log('[5b] Verifying save via API...');
    const client = new JoinQuantStrategyClient({
      sessionPayload: sessionData
    });
    const saveResult = await client.saveStrategy(algorithmId, STRATEGY_NAME, code, context);
    console.log(`    Save API result: ${saveResult.status === '0' || saveResult.status === 0 ? 'OK' : JSON.stringify(saveResult)}`);

    // --- Step D: Run backtest via Playwright ---
    console.log('\n[6] Running backtest via Playwright...');

    // Navigate to the edit page to re-extract fresh context
    await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Extract fresh context
    context = await extractContextFromPage(page, algorithmId);
    console.log(`    Fresh context: token=${context.token ? 'OK' : 'MISSING'}, userId=${context.userId || 'MISSING'}`);

    // Set backtest config fields
    try {
      // Set start date
      const startInput = page.locator('input[name="backtest[startTime]"], input.start-date').first();
      if (await startInput.count() > 0) {
        await startInput.fill('');
        await startInput.fill(BACKTEST_CONFIG.startTime);
      }

      // Set end date
      const endInput = page.locator('input[name="backtest[endTime]"], input.end-date').first();
      if (await endInput.count() > 0) {
        await endInput.fill('');
        await endInput.fill(BACKTEST_CONFIG.endTime);
      }

      // Set capital
      const capitalInput = page.locator('input[name="backtest[baseCapital]"], input.capital-input').first();
      if (await capitalInput.count() > 0) {
        await capitalInput.fill('');
        await capitalInput.fill(BACKTEST_CONFIG.baseCapital);
      }

      await page.waitForTimeout(500);
    } catch (e) {
      console.log('    Config fill warning:', e.message);
    }

    // Click "运行回测" button
    try {
      const runBtn = page.locator('button:has-text("运行回测"), a:has-text("运行回测"), input[value="运行回测"], .run-backtest-btn').first();
      await runBtn.waitFor({ state: 'visible', timeout: 10000 });
      await runBtn.click();
      console.log('    ✅ Clicked "运行回测"!');
      await page.waitForTimeout(5000);

      // Wait for backtest to start
      currentUrl = page.url();
      console.log(`    URL after click: ${currentUrl}`);

      // Try to get backtestId from URL
      const btMatch = currentUrl.match(/backtestId=([^&]+)/);
      if (btMatch) {
        const backtestId = btMatch[1];
        console.log(`    ✅ Backtest started! ID: ${backtestId}`);

        // Poll for results using API
        console.log('\n[7] Polling for backtest results...');
        const maxWaitMs = 600 * 1000;
        const pollMs = 30 * 1000;
        const startMs = Date.now();

        let completed = false;
        while (Date.now() - startMs < maxWaitMs) {
          await new Promise(resolve => setTimeout(resolve, pollMs));
          try {
            const stats = await client.getBacktestStats(backtestId, context);
            process.stdout.write('.');
            if (stats?.data && typeof stats.data === 'object') {
              const keys = Object.keys(stats.data);
              if (keys.includes('report_done_seconds') || keys.includes('annual_return') || keys.includes('total_return')) {
                console.log('\n    ✅ Done!');
                completed = true;
                console.log('\n=== RESULTS ===');
                console.log(JSON.stringify(stats.data, null, 2));

                const fullReport = await client.getFullReport(backtestId, context);
                const resultPath = client.writeArtifact(`backtest-v4-${backtestId}`, fullReport);
                console.log(`\nFull report saved to: ${resultPath}`);

                if (fullReport.summary) {
                  console.log('\n=== KEY METRICS ===');
                  const s = fullReport.summary;
                  ['annual_return', 'total_return', 'max_drawdown', 'sharpe', 'alpha', 'beta', 'volatility', 'information_ratio', 'win_rate'].forEach(k => {
                    if (s[k] !== undefined) console.log(`  ${k}: ${s[k]}`);
                  });
                }
                break;
              }
            }
          } catch (e) {
            process.stdout.write('x');
          }
        }

        if (!completed) {
          console.log('\n    Poll timeout');
        }
      } else {
        console.log(`    URL: ${currentUrl}`);
        // Check page for info
        const pageText = await page.textContent('body');
        console.log(`    Page contains "回测": ${pageText.includes('回测')}`);
      }
    } catch (e) {
      console.log('    Run click error:', e.message);
      await page.screenshot({ path: '/tmp/v4_run_fail.png', fullPage: true });
    }

    console.log('\n✅ Done. Check JQ for results.');

    await browser.close();
  } catch (err) {
    console.error('\n❌ Error:', err.message);
    if (err.stack) console.error(err.stack.slice(0, 800));
    await browser.close().catch(() => {});
    process.exit(1);
  }
}

main();
