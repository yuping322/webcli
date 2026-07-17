#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { launchBrowserWithSession } from './joinquant_strategy/utils/browser-session.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const RESULT_FILE = path.join(STRATEGY_DIR, '.browser_results.json');
const ORDER = [
  ['jukuan_sw6_vp_sector', 'sw6_vp_sector_strategy.py'],
  ['jukuan_wq_three_factors', 'wq_three_factors.py'],
  ['jukuan_csi1000_lowvol_stable', 'csi1000_lowvol_stable.py'],
  ['jukuan_best_v4_12factors', 'best_v4_12factors.py'],
  ['jukuan_month_end_effect', 'month_end_effect.py'],
  ['jukuan_hs300_orthogonal', 'hs300_orthogonal_factors.py'],
  ['jukuan_v7_close_amount_neut', 'v7_close_amount_neut.py'],
  ['jukuan_b_group_fundamental', 'b_group_fundamental.py'],
  ['jukuan_wq6_csi2000_k30', 'wq6_csi2000_k30.py'],
  ['jukuan_mom_lowvol_csi500', 'mom_lowvol_csi500.py'],
];

async function openAndRunBacktest(page, algorithmId) {
  await page.goto(`https://www.joinquant.com/algorithm/index/edit?algorithmId=${algorithmId}`, {
    waitUntil: 'networkidle',
    timeout: 30000
  });
  await sleep(3000);

  // Close any modal if present
  await page.evaluate(() => {
    document.querySelectorAll('.modal-backdrop, .modal').forEach(el => el.remove?.());
  }).catch(() => {});
  await sleep(500);

  // Find and click run button
  const runBtn = await page.$('#run_backtest, [data-action="run"], button:has-text("运行回测"), button:has-text("回测"), a:has-text("运行回测")');
  if (!runBtn) {
    console.log('  run button not found by selectors, trying text search...');
    const buttons = await page.$$('button');
    for (const b of buttons) {
      const txt = await b.textContent().catch(() => '');
      if (txt.includes('运行') && txt.includes('回测')) {
        console.log('  found:', txt);
        await b.click();
        break;
      }
    }
  } else {
    console.log('  clicking:', (await runBtn.textContent().catch(() => '')));
    await runBtn.click();
  }
  
  await sleep(3000);
  
  // Check if a backtest dialog appeared
  const url = page.url();
  console.log('  URL after click:', url);
  
  // Look for backtestId in URL
  const btMatch = url.match(/backtestId=([a-f0-9]+)/);
  if (btMatch) return btMatch[1];
  
  // Check for a confirm/start button in dialog
  const confirmBtn = await page.$('.modal .btn-primary, .modal-footer .btn-primary, .bootstrap-dialog .btn-primary, button:has-text("确定"), button:has-text("开始回测"), button:has-text("运行")');
  if (confirmBtn) {
    console.log('  clicking confirm:', (await confirmBtn.textContent().catch(() => '')));
    // Wait for any build request
    const [buildResponse] = await Promise.all([
      page.waitForResponse(resp => resp.url().includes('/algorithm/index/build') || resp.url().includes('/algorithm/backtest'), { timeout: 15000 }).catch(() => null),
      confirmBtn.click()
    ]);
    
    if (buildResponse) {
      console.log('  build response status:', buildResponse.status());
      try {
        const body = await buildResponse.text();
        console.log('  build body:', body.slice(0, 200));
        const parsed = JSON.parse(body);
        if (parsed.data?.backtestId) return parsed.data.backtestId;
      } catch {}
    }
    
    await sleep(5000);
    const url2 = page.url();
    console.log('  URL after confirm:', url2);
    const btMatch2 = url2.match(/backtestId=([a-f0-9]+)/);
    if (btMatch2) return btMatch2[1];
  }
  
  return null;
}

async function pollBacktest(client, algorithmId, backtestId) {
  console.log(`  polling...`);
  const start = Date.now();
  const timeout = 900000;
  
  while (Date.now() - start < timeout) {
    await sleep(15000);
    const elapsed = Math.floor((Date.now() - start) / 1000);
    process.stdout.write(`  [${elapsed}s] `);
    
    try {
      const ctx = await client.getStrategyContext(algorithmId);
      const result = await client.getBacktestResult(backtestId, ctx);
      const state = result?.data?.state;
      process.stdout.write(`state=${state}`);
      
      if (state === '3') {
        process.stdout.write(' DONE!\n');
        return { status: 'done', summary: result?.data?.result?.summary || {} };
      }
      if (state === '4') {
        process.stdout.write(' FAILED!\n');
        return { status: 'error', reason: 'state=4' };
      }
    } catch (e) {
      process.stdout.write(`err=${e.message.slice(0, 30)}`);
    }
    process.stdout.write('\n');
  }
  return { status: 'timeout' };
}

async function main() {
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false });
  const { browser, context, page } = await launchBrowserWithSession({
    headed: true,
    browserArgs: ['--disable-blink-features=AutomationControlled'],
    contextOptions: { viewport: { width: 1280, height: 720 } }
  });
  
  const client = null; // We'll use native fetch for polling too
  const results = [];

  try {
    for (const [name, file] of ORDER) {
      const entry = mapping[name];
      if (!entry) { console.log(`\nSkipping ${name}: no algorithmId`); continue; }
      
      console.log(`\n${'='.repeat(60)}`);
      console.log(`${name} (${file})`);
      console.log(`${'='.repeat(60)}`);
      
      try {
        const backtestId = await openAndRunBacktest(page, entry.algorithmId);
        if (backtestId) {
          console.log(`  backtestId: ${backtestId}`);
          results.push({ name, file, backtestId, status: 'running' });
        } else {
          console.log('  Failed to get backtestId');
          results.push({ name, file, status: 'error', reason: 'no backtestId from browser' });
        }
      } catch (e) {
        console.log(`  Error: ${e.message.slice(0, 100)}`);
        results.push({ name, file, status: 'error', reason: e.message.slice(0, 100) });
      }
      
      fs.writeFileSync(RESULT_FILE, JSON.stringify(results, null, 2));
    }
  } finally {
    await browser.close();
  }
  
  console.log('\n\n=== RESULTS ===');
  for (const r of results) console.log(`  ${r.name.padEnd(35)} ${r.status}`);
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
