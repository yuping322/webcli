#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { launchBrowserWithSession } from './joinquant_strategy/utils/browser-session.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const RESULT_FILE = path.join(STRATEGY_DIR, '.results.json');
const END_DATE = '2026-06-19';

// Test with 3-year range for faster execution
const TEST_START = '2023-01-01';
const STRATEGIES = [
  { file: 'sw6_vp_sector_strategy.py',   name: 'jukuan_sw6_vp_sector',       capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'wq_three_factors.py',         name: 'jukuan_wq_three_factors',     capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'csi1000_lowvol_stable.py',    name: 'jukuan_csi1000_lowvol_stable', capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'best_v4_12factors.py',        name: 'jukuan_best_v4_12factors',    capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'month_end_effect.py',         name: 'jukuan_month_end_effect',     capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'hs300_orthogonal_factors.py', name: 'jukuan_hs300_orthogonal',     capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'v7_close_amount_neut.py',     name: 'jukuan_v7_close_amount_neut', capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'b_group_fundamental.py',      name: 'jukuan_b_group_fundamental',  capital: '1000000', start: TEST_START, end: END_DATE },
  { file: 'wq6_csi2000_k30.py',          name: 'jukuan_wq6_csi2000_k30',     capital: '500000',  start: TEST_START, end: END_DATE },
  { file: 'mom_lowvol_csi500.py',        name: 'jukuan_mom_lowvol_csi500',    capital: '1000000', start: TEST_START, end: END_DATE },
];

async function createAllStrategies(client) {
  if (fs.existsSync(MAPPING_FILE)) {
    const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
    const allExist = STRATEGIES.every(s => mapping[s.name]);
    if (allExist) {
      console.log('Found existing algorithm ID mapping, reusing...');
      return mapping;
    }
  }

  console.log('\n=== Creating 10 strategies on JoinQuant ===');
  const { browser, context, page } = await launchBrowserWithSession({
    headed: false,
    browserArgs: ['--disable-blink-features=AutomationControlled'],
    contextOptions: {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 720 }
    }
  });

  const mapping = {};
  try {
    for (const s of STRATEGIES) {
      console.log(`\nCreating strategy: ${s.name}...`);
      await page.goto('https://www.joinquant.com/algorithm/index/new?restore=0&type=stock&baseCapital=100000', {
        waitUntil: 'domcontentloaded', timeout: 30000
      });
      await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
      const match = page.url().match(/algorithmId=([^&]+)/);
      if (!match) throw new Error(`Failed to get algorithmId for ${s.name}`);
      const algorithmId = match[1];
      console.log(`  algorithmId: ${algorithmId}`);

      const code = fs.readFileSync(path.join(STRATEGY_DIR, s.file), 'utf8');
      const jqCtx = await client.getStrategyContext(algorithmId);
      await client.saveStrategy(algorithmId, s.name, code, jqCtx);
      console.log(`  Code uploaded`);

      mapping[s.name] = { algorithmId, file: s.file };
      fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
      await sleep(2000);
    }
  } finally {
    await browser.close();
  }
  return mapping;
}

async function pollAllBacktests(client, backtests) {
  const maxWaitMs = backtests.length <= 2 ? 1200000 : 1800000; // 20 min for small batches
  const pollIntervalMs = 20000;
  const startMs = Date.now();
  const results = new Map(backtests.map(b => [b.name, { ...b, status: 'pending', summary: {}, resultData: {} }]));

  while (Date.now() - startMs < maxWaitMs) {
    await sleep(pollIntervalMs);
    console.log(`\n--- Polling round ${Math.floor((Date.now()-startMs)/1000)}s ---`);

    const pending = [...results.values()].filter(r => r.status !== 'done' && r.status !== 'error');
    if (pending.length === 0) {
      console.log('All backtests completed!');
      break;
    }

    await Promise.all(pending.map(async (r) => {
      try {
        const result = await client.getBacktestResult(r.backtestId, r.context);
        const state = result.data?.state;
        process.stdout.write(`[${r.name} state=${state}] `);

        if (state === '3') {
          // Check stats
          const stats = await client.getBacktestStats(r.backtestId, r.context);
          const statsData = stats?.data;
          if (statsData && typeof statsData === 'object') {
            const keys = Object.keys(statsData);
            if (keys.length > 5 || keys.includes('annual_return') || keys.includes('sharpe') || keys.includes('algorithm_return')) {
              console.log(`\n  ${r.name} stats ready!`);
              const fullReport = await client.getFullReport(r.backtestId, r.context);
              r.summary = fullReport.summary || {};
              r.resultData = fullReport.resultData?.result || {};
              r.raw = fullReport;
              r.status = 'done';
              return;
            }
          }
          process.stdout.write(`[waiting stats] `);
        } else if (state === '2') {
          // Check logs for errors
          try {
            const log = await client.getLog(r.backtestId);
            if (log.data?.logArr?.some(l => l.includes('ERROR'))) {
              console.log(`\n  ${r.name} has errors in log!`);
            }
          } catch {}
        }
      } catch (e) {
        process.stdout.write(`[poll error: ${e.message.slice(0,40)}] `);
      }
    }));
  }

  // Mark remaining as error
  for (const r of results.values()) {
    if (r.status === 'pending') r.status = 'error';
  }

  return [...results.values()];
}

function extractMetrics(r) {
  const s = r.summary || {};
  return {
    annualReturn: s.annual_return ?? s.annual_algo_return,
    totalReturn: s.total_return ?? s.algorithm_return,
    maxDrawdown: s.max_drawdown,
    sharpe: s.sharpe,
    alpha: s.alpha,
    beta: s.beta,
    volatility: s.algorithm_volatility,
    tradeCount: r.resultData?.count
  };
}

function printSummary(results) {
  console.log('\n\n============================================');
  console.log('          BACKTEST RESULTS SUMMARY');
  console.log('============================================');
  const header = `${'#'.padEnd(3)} ${'策略'.padEnd(30)} ${'年化'.padEnd(9)} ${'总收益'.padEnd(9)} ${'最大回撤'.padEnd(9)} ${'Sharpe'.padEnd(8)} ${'Alpha'.padEnd(8)} ${'Beta'.padEnd(7)} ${'交易次数'.padEnd(8)}`;
  console.log(header);
  console.log('-'.repeat(94));

  const fmtPct = (v) => v === undefined || v === null ? '-' : `${(v*100).toFixed(2)}%`;
  const fmtNum = (v, d=2) => v === undefined || v === null ? '-' : Number(v).toFixed(d);

  results.forEach((r, i) => {
    if (r.status === 'error') {
      console.log(`${String(i+1).padEnd(3)} ${r.name.padEnd(30)} ${'ERROR/TIMEOUT'.padEnd(58)}`);
      return;
    }
    const m = extractMetrics(r);
    console.log(
      `${String(i+1).padEnd(3)} ` +
      `${r.name.slice(7).padEnd(30)} ` +
      `${fmtPct(m.annualReturn).padEnd(9)} ` +
      `${fmtPct(m.totalReturn).padEnd(9)} ` +
      `${fmtPct(m.maxDrawdown).padEnd(9)} ` +
      `${fmtNum(m.sharpe).padEnd(8)} ` +
      `${fmtNum(m.alpha).padEnd(8)} ` +
      `${fmtNum(m.beta).padEnd(7)} ` +
      `${String(m.tradeCount ?? '-').padEnd(8)}`
    );
  });
  console.log('-'.repeat(94));

  const done = results.filter(r => r.status === 'done').length;
  const err = results.filter(r => r.status === 'error').length;
  console.log(`Total: ${results.length} | Success: ${done} | Failed/Timeout: ${err}`);

  fs.writeFileSync(RESULT_FILE, JSON.stringify(results, null, 2));
}

async function main() {
  console.log('=== JoinQuant 10 Strategy Batch Backtest ===\n');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  const mapping = await createAllStrategies(client);
  console.log(`\nAll ${Object.keys(mapping).length} strategies ready.\n`);

  console.log('Submitting backtests (max 2 concurrent)...');
  const allBacktests = [];
  const BATCH_SIZE = 2;
  for (let i = 0; i < STRATEGIES.length; i += BATCH_SIZE) {
    const batch = STRATEGIES.slice(i, i + BATCH_SIZE);
    console.log(`\n--- Submitting batch ${Math.floor(i/BATCH_SIZE)+1} (${batch.map(s=>s.name).join(', ')}) ---`);
    const submitted = [];
    for (const s of batch) {
      const entry = mapping[s.name];
      if (!entry) { console.error(`No algorithmId for ${s.name}`); continue; }
      const code = fs.readFileSync(path.join(STRATEGY_DIR, s.file), 'utf8');
      const ctx = await client.getStrategyContext(entry.algorithmId);
      await client.saveStrategy(entry.algorithmId, s.name, code, ctx);
      const buildResult = await client.runBacktest(entry.algorithmId, code, {
        startTime: s.start, endTime: s.end, baseCapital: s.capital, frequency: 'day'
      }, ctx);
      const backtestId = buildResult.backtestId;
      console.log(`[${s.name}] Submitted! ID: ${backtestId}`);
      submitted.push({ name: s.name, file: s.file, algorithmId: entry.algorithmId, backtestId, context: ctx });
      await sleep(3000);
    }
    
    // Wait for this batch to complete before submitting next batch
    if (submitted.length > 0) {
      const batchResults = await pollAllBacktests(client, submitted);
      allBacktests.push(...batchResults);
    }
  }

  printSummary(allBacktests);
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
