/**
 * quantgpt_v4_alpha_csi1000 — Registration + Backtest Runner
 *
 * Strategy: QuantGPT v4 Alpha CSI1000
 * 5-factor combo: money_flow_20(35%) + atr_6(20%) + pb_pure(15%) + davol_10(15%) + ret_3m_inv(15%)
 *
 * Approach (proven by _reg_fusion_v9.mjs):
 *   1. Playwright → create new strategy → get algorithmId
 *   2. API → getStrategyContext (extract token, userId)
 *   3. API → saveStrategy (save v4 code)
 *   4. API → runBacktest (start backtest)
 *   5. API → poll getBacktestStats → getFullReport on completion
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE, OUTPUT_ROOT } from './joinquant_strategy/paths.js';

// ============================================================
// Configuration
// ============================================================
const STRATEGY_FILE   = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v4_alpha_csi1000/strategy.py';
const STRATEGY_NAME   = 'quantgpt_v4_alpha_csi1000';

const BACKTEST_CONFIG = {
  startTime:    '2023-01-01',
  endTime:      '2025-12-31',
  baseCapital:  '1000000',
  frequency:    'day',
};

// ============================================================
// Helpers
// ============================================================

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

function formatTime(d) {
  return d.includes(':') ? d : `${d} 00:00:00`;
}

// ============================================================
// Main
// ============================================================

async function main() {
  console.log('='.repeat(70));
  console.log('  QuantGPT v4 Alpha CSI1000 — Registration + Backtest');
  console.log('  ' + new Date().toISOString());
  console.log('='.repeat(70));

  // 1. Read strategy code
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log(`\n[1] Read strategy code: ${code.length} chars / ${(code.length / 1024).toFixed(1)} KB`);

  // 2. Ensure valid JQ session
  console.log('\n[2] Ensuring JQ session...');
  await ensureJoinQuantSession({ headed: false, headless: true });
  const sessionData = loadJson(SESSION_FILE);
  console.log(`    Session: ${sessionData.cookies.length} cookies`);

  // 3. Create new strategy via Playwright
  console.log('\n[3] Creating new strategy on joinquant...');
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  let algorithmId = null;
  try {
    const ctx = await browser.newContext();
    const jqCookies = normalizeCookies(
      sessionData.cookies.filter(c =>
        c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com' || c.domain === 'joinquant.com'
      )
    );
    await ctx.addCookies(jqCookies);
    const page = await ctx.newPage();

    // Go directly to new strategy page
    await page.goto('https://www.joinquant.com/algorithm/index/new?type=stock', {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

    let url = page.url();
    let match = url.match(/algorithmId=([^&]+)/);

    if (!match) {
      console.log('    Direct URL failed, trying fallback via list page...');
      await page.goto('https://www.joinquant.com/algorithm/index/list', {
        waitUntil: 'domcontentloaded', timeout: 30000
      });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

      try {
        const btn = page.locator('text=新建策略').first();
        await btn.waitFor({ state: 'visible', timeout: 10000 });
        await btn.click();
        await page.waitForTimeout(3000);
        const stockLink = page.locator('a[href*="type=stock"]').first();
        if (await stockLink.count() > 0) {
          await stockLink.click();
          await page.waitForTimeout(3000);
        }
      } catch (e) {
        console.log('    Fallback failed:', e.message);
      }

      url = page.url();
      match = url.match(/algorithmId=([^&]+)/);
    }

    if (!match) {
      console.log('    ❌ Failed to create strategy!');
      await page.screenshot({ path: '/tmp/v4_create_fail.png', fullPage: true });
      const html = await page.content();
      fs.writeFileSync('/tmp/v4_create_fail.html', html, 'utf8');
      await browser.close();
      process.exit(1);
    }

    algorithmId = match[1];
    console.log(`    ✅ New strategy created! algorithmId = ${algorithmId}`);
  } finally {
    await browser.close();
  }

  // 4. Get strategy context (token, userId, etc.)
  console.log('\n[4] Getting strategy context via API...');
  const client = new JoinQuantStrategyClient();
  let context;
  try {
    context = await client.getStrategyContext(algorithmId);
    console.log(`    name:       ${context.name}`);
    console.log(`    token:      ${context.token ? context.token.slice(0, 16) + '...' : '❌ MISSING'}`);
    console.log(`    userId:     ${context.userId || 'N/A'}`);
    console.log(`    pyVersion:  ${context.pyVersion}`);
  } catch (e) {
    console.log(`    ❌ getStrategyContext failed: ${e.message}`);
    process.exit(1);
  }

  // 5. Save strategy code via API
  console.log('\n[5] Saving strategy code via API...');
  try {
    const saveResult = await client.saveStrategy(algorithmId, STRATEGY_NAME, code, context);
    const status = saveResult.status;
    if (status === 0 || status === '0') {
      console.log('    ✅ Code saved successfully!');
    } else {
      console.log(`    ⚠️ Save returned status=${status}, msg=${saveResult.msg || 'unknown'}`);
    }
  } catch (e) {
    console.log(`    ❌ Save failed: ${e.message}`);
    process.exit(1);
  }

  // 6. Run backtest via API
  console.log('\n[6] Submitting backtest...');
  let backtestId;
  try {
    const buildResult = await client.runBacktest(algorithmId, code, BACKTEST_CONFIG, context);
    backtestId = buildResult.backtestId;
    console.log(`    ✅ Backtest submitted! ID: ${backtestId}`);
    console.log(`    Status: ${buildResult.status}, Message: ${buildResult.msg || 'OK'}`);
  } catch (e) {
    console.log(`    ❌ runBacktest failed: ${e.message}`);
    process.exit(1);
  }

  const jqUrl = `https://www.joinquant.com/algorithm/backtest?backtestId=${backtestId}`;
  console.log(`\n    🔗 ${jqUrl}`);

  // 7. Poll for results
  console.log('\n[7] Polling for backtest results...');
  const maxWaitMs = 600 * 1000;       // 10 min
  const pollMs   = 30 * 1000;         // every 30s
  const startMs  = Date.now();
  let completed = false;
  let lastStats = null;

  while (Date.now() - startMs < maxWaitMs) {
    await new Promise(resolve => setTimeout(resolve, pollMs));
    try {
      const stats = await client.getBacktestStats(backtestId, context);
      process.stdout.write('.');

      if (stats?.data) {
        const d = stats.data;
        // Check if completed: report_done_seconds is set, OR key metrics are populated
        if (d.report_done_seconds || (d.annual_return !== undefined && d.annual_return !== null)) {
          console.log('\n    ✅ Backtest completed!');
          completed = true;
          lastStats = d;
          break;
        }
      }
    } catch (e) {
      process.stdout.write('x');
    }
  }

  if (!completed) {
    console.log('\n    ⏰ Poll timeout — backtest may still be running');
    console.log(`    Check: ${jqUrl}`);
    await client.writeArtifact(`backtest-v4-${backtestId}-timeout`, { timeout: true, algorithmId, backtestId }, 'json');
    process.exit(0);
  }

  // 8. Print key metrics
  console.log('\n' + '='.repeat(60));
  console.log('  KEY METRICS');
  console.log('='.repeat(60));

  if (lastStats) {
    const metrics = [
      ['annual_return',        '年化收益'],
      ['total_return',         '总收益'],
      ['max_drawdown',         '最大回撤'],
      ['sharpe',               'Sharpe'],
      ['alpha',                 'Alpha'],
      ['beta',                  'Beta'],
      ['volatility',           '波动率'],
      ['information_ratio',    '信息比率'],
      ['win_rate',             '胜率'],
    ];

    for (const [key, label] of metrics) {
      const val = lastStats[key];
      if (val !== undefined && val !== null) {
        const formatted = typeof val === 'number' ? val.toFixed(4) : val;
        console.log(`  ${label.padEnd(12)}: ${formatted}`);
      }
    }
  }

  // 9. Get full report
  console.log('\n[8] Fetching full report...');
  try {
    const fullReport = await client.getFullReport(backtestId, context);
    const resultPath = client.writeArtifact(`backtest-v4-${backtestId}`, fullReport);
    console.log(`    ✅ Full report: ${resultPath}`);

    if (fullReport.summary) {
      const s = fullReport.summary;
      console.log('\n--- Summary (from full report) ---');
      ['annual_return', 'total_return', 'max_drawdown', 'sharpe', 'alpha', 'beta', 'volatility', 'information_ratio', 'win_rate'].forEach(k => {
        if (s[k] !== undefined) console.log(`    ${k}: ${s[k]}`);
      });
    }
  } catch (e) {
    console.log(`    ⚠️ getFullReport: ${e.message}`);
  }

  // 10. Done
  console.log('\n' + '='.repeat(60));
  console.log('  ✅ All done!');
  console.log(`  🔗 ${jqUrl}`);
  console.log('='.repeat(60));
}

main().catch(err => {
  console.error('\n❌ Fatal:', err.message);
  process.exit(1);
});
