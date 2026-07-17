/**
 * Registration script for fusion_v9_hs300
 * Run from node_api directory
 *
 * v2: robust cookie expires handling
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { loadJson } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/fusion_v9_hs300/strategy.py';
const STRATEGY_NAME = 'fusion_v9_hs300';

const BACKTEST_CONFIG = {
  startTime: '2023-01-01',
  endTime: '2025-12-31',
  baseCapital: '1000000',
  frequency: 'day'
};

/**
 * Fix cookie expires: Playwright requires expires to be a number (seconds since epoch).
 * Some cookie stores return BigInt or {low,high} objects — normalize to number.
 */
function normalizeCookies(cookies) {
  return cookies.map(c => {
    const e = c.expires;
    let expires = undefined;
    if (e != null && typeof e === 'object') {
      // BigInt-like {low?: number, high?: number}
      expires = (e.low != null) ? Number(e.low) : undefined;
    } else if (e != null && typeof e === 'bigint') {
      expires = Number(e);
    } else if (e != null) {
      expires = Number(e);
    }
    // Playwright max: 2147483647 (2038-01-19), clamp
    if (expires != null && (expires < 0 || expires > 2147483647)) {
      expires = 2147483647;
    }
    return { ...c, expires };
  });
}

async function main() {
  console.log('='.repeat(60));
  console.log('Fusion V9 HS300 Registration v2');
  console.log('='.repeat(60));

  // 1. Read code
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log('\n[1] Code:', code.length, 'chars');

  // 2. Ensure session
  console.log('\n[2] Ensuring JQ session...');
  await ensureJoinQuantSession({ headed: false, headless: true });
  console.log('Session OK');

  // 3. Create new strategy via browser
  console.log('\n[3] Creating new strategy on JQ...');
  const sessionData = loadJson(SESSION_FILE);
  
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  const browserContext = await browser.newContext();
  
  // Restore cookies with normalized expires
  const jqCookies = normalizeCookies(
    sessionData.cookies.filter(c => 
      c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com' || c.domain === 'joinquant.com'
    )
  );
  await browserContext.addCookies(jqCookies);
  
  const page = await browserContext.newPage();
  
  // Navigate directly to new stock strategy
  await page.goto('https://www.joinquant.com/algorithm/index/new?type=stock', {
    waitUntil: 'domcontentloaded',
    timeout: 30000
  });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  
  let currentUrl = page.url();
  let match = currentUrl.match(/algorithmId=([^&]+)/);
  
  if (!match) {
    console.log('Direct URL failed, trying fallback...');
    // Fallback: list page
    await page.goto('https://www.joinquant.com/algorithm/index/list', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    
    // Click 新建策略
    try {
      const btn = await page.locator('text=新建策略').first();
      await btn.waitFor({ state: 'visible', timeout: 10000 });
      await btn.click();
      await page.waitForTimeout(3000);
      
      // Look for stock strategy link
      const stockLink = page.locator('a[href*="type=stock"]').first();
      if (await stockLink.count() > 0) {
        await stockLink.click();
        await page.waitForTimeout(3000);
      }
    } catch (e) {
      console.log('Fallback failed:', e.message);
    }
    
    currentUrl = page.url();
    match = currentUrl.match(/algorithmId=([^&]+)/);
  }
  
  if (!match) {
    console.log('FAILED to create strategy. URL:', currentUrl);
    await page.screenshot({ path: '/tmp/v9_debug.png', fullPage: true });
    await browser.close();
    process.exit(1);
  }
  
  const algorithmId = match[1];
  console.log('✅ New algorithmId:', algorithmId);
  
  await browser.close();
  
  // 4. Save strategy code
  console.log('\n[4] Saving strategy code...');
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(algorithmId);
  console.log('Context name:', context.name);
  
  await client.saveStrategy(context.algorithmId, STRATEGY_NAME, code, context);
  console.log('✅ Code saved');
  
  // 5. Run backtest
  console.log('\n[5] Submitting backtest...');
  const buildResult = await client.runBacktest(context.algorithmId, code, BACKTEST_CONFIG, context);
  
  console.log('\n✅ Backtest submitted!');
  console.log('  AlgorithmId:', algorithmId);
  console.log('  BacktestId:', buildResult.backtestId);
  console.log('  URL: https://www.joinquant.com/algorithm/backtest?backtestId=' + buildResult.backtestId);
  console.log('  Period:', BACKTEST_CONFIG.startTime, '~', BACKTEST_CONFIG.endTime);
  console.log('  Capital:', BACKTEST_CONFIG.baseCapital);
  console.log('='.repeat(60));
}

main().catch(e => {
  console.error('\n❌ Error:', e.message);
  console.error(e.stack?.slice(0, 500));
  process.exit(1);
});
