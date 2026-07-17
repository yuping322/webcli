/**
 * Registration script for quantgpt_v8_alpha_csi1000
 * Full flow: create strategy -> save code -> run backtest -> update batch-config
 */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadJson, JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v8_alpha_csi1000/strategy.py';
const STRATEGY_NAME = 'quantgpt_v8_alpha_csi1000';
const BATCH_CONFIG = '/Users/fengzhi/Downloads/git/webcli/jqtest/batch-config.json';

const BACKTEST_CONFIG = {
  startTime: '2023-01-01',
  endTime: '2025-12-31',
  baseCapital: '1000000',
  frequency: 'day'
};

async function main() {
  console.log('='.repeat(60));
  console.log('QuantGPT v8 Alpha CSI1000 Registration');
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

  const jqCookies = sessionData.cookies
    .filter(c => c.domain === 'www.joinquant.com' || c.domain === '.joinquant.com' || c.domain === 'joinquant.com')
    .map(c => ({ ...c, expires: c.expires ? Number(c.expires) : undefined }));
  await browserContext.addCookies(jqCookies);

  const page = await browserContext.newPage();

  await page.goto('https://www.joinquant.com/algorithm/index/new?type=stock', {
    waitUntil: 'domcontentloaded',
    timeout: 30000
  });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});

  let currentUrl = page.url();
  let match = currentUrl.match(/algorithmId=([^&]+)/);

  if (!match) {
    console.log('Direct URL failed, trying list page...');
    await page.goto('https://www.joinquant.com/algorithm/index/list', {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    try {
      const btn = await page.locator('text=新建策略').first();
      await btn.waitFor({ state: 'visible', timeout: 10000 });
      await btn.click();
      await page.waitForTimeout(3000);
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
    await page.screenshot({ path: '/tmp/v8_debug.png', fullPage: true });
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
  console.log('Context:', context.name, 'token:', context.token ? 'OK' : 'MISSING');
  await client.saveStrategy(algorithmId, STRATEGY_NAME, code, context);
  console.log('✅ Code saved');

  // 5. Run backtest
  console.log('\n[5] Submitting backtest...');
  const buildResult = await client.runBacktest(algorithmId, code, BACKTEST_CONFIG, context);
  console.log('✅ Backtest submitted!');
  console.log('  AlgorithmId:', algorithmId);
  console.log('  BacktestId:', buildResult.backtestId);
  console.log('  URL: https://www.joinquant.com/algorithm/backtest?backtestId=' + buildResult.backtestId);

  // 6. Update batch-config
  console.log('\n[6] Updating batch-config...');
  const config = JSON.parse(fs.readFileSync(BATCH_CONFIG, 'utf8'));
  const entry = config.strategies.find(s => s.name === STRATEGY_NAME);
  if (entry) {
    entry.algorithmId = algorithmId;
    fs.writeFileSync(BATCH_CONFIG, JSON.stringify(config, null, 2));
    console.log('✅ batch-config updated for', STRATEGY_NAME);
  }

  console.log('='.repeat(60));
  console.log('Done! Check JQ for results.');
  console.log('Period:', BACKTEST_CONFIG.startTime, '~', BACKTEST_CONFIG.endTime);
}

main().catch(e => {
  console.error('\n❌ Error:', e.message);
  console.error(e.stack?.slice(0, 500));
  process.exit(1);
});
