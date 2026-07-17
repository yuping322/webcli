#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');
const RESULT_FILE = path.join(STRATEGY_DIR, '.sequential_results.json');
const END_DATE = '2026-06-19';

const THREE_MONTH = '2026-03-20';
const STRATEGIES = [
  { file: 'month_end_effect.py',         name: 'jukuan_month_end_effect',     capital: '1000000', start: THREE_MONTH },
  { file: 'mom_lowvol_csi500.py',        name: 'jukuan_mom_lowvol_csi500',    capital: '1000000', start: THREE_MONTH },
  { file: 'csi1000_lowvol_stable.py',    name: 'jukuan_csi1000_lowvol_stable', capital: '1000000', start: THREE_MONTH },
  { file: 'wq_three_factors.py',         name: 'jukuan_wq_three_factors',     capital: '1000000', start: THREE_MONTH },
  { file: 'hs300_orthogonal_factors.py', name: 'jukuan_hs300_orthogonal',     capital: '1000000', start: THREE_MONTH },
  { file: 'sw6_vp_sector_strategy.py',   name: 'jukuan_sw6_vp_sector',       capital: '1000000', start: THREE_MONTH },
  { file: 'best_v4_12factors.py',        name: 'jukuan_best_v4_12factors',    capital: '1000000', start: THREE_MONTH },
  { file: 'b_group_fundamental.py',      name: 'jukuan_b_group_fundamental',  capital: '1000000', start: THREE_MONTH },
  { file: 'wq6_csi2000_k30.py',          name: 'jukuan_wq6_csi2000_k30',     capital: '500000',  start: THREE_MONTH },
];

const PER_STRATEGY_TIMEOUT_MS = 1800000; // 30 min per strategy
const POLL_INTERVAL = 15000;

async function submitAndPoll(client, target, mapping) {
  const entry = mapping[target.name];
  if (!entry) return { name: target.name, status: 'error', reason: 'No algorithmId' };

  const code = fs.readFileSync(path.join(STRATEGY_DIR, target.file), 'utf8');
  const ctx = await client.getStrategyContext(entry.algorithmId);
  await client.saveStrategy(entry.algorithmId, target.name, code, ctx);

  console.log(`\n=== [${target.name}] Submitting ===`);
  const buildResult = await client.runBacktest(entry.algorithmId, code, {
    startTime: target.start || '2023-01-01',
    endTime: END_DATE,
    baseCapital: target.capital,
    frequency: 'day'
  }, ctx);
  const btId = buildResult.backtestId;
  console.log(`[${target.name}] backtestId: ${btId}`);

  const startTime = Date.now();
  let logs = [];

  while (Date.now() - startTime < PER_STRATEGY_TIMEOUT_MS) {
    await sleep(POLL_INTERVAL);
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    process.stdout.write(`[${elapsed}s] `);

    try {
      const result = await client.getBacktestResult(btId, ctx);
      const state = result.data?.state;
      process.stdout.write(`state=${state} `);

      // Fetch logs
      try {
        const logRes = await client.getLog(btId, 0);
        const arr = logRes.data?.logArr || [];
        for (const l of arr.slice(logs.length)) {
          const line = typeof l === 'string' ? l : JSON.stringify(l);
          if (line.includes('ERROR')) {
            process.stdout.write(`\n  [ERR] ${line.slice(0, 200)}\n`);
          } else if (line.includes('买入') || line.includes('卖出') || line.includes('清仓') || line.includes('建仓')) {
            process.stdout.write(`\n  [ACT] ${line.slice(0, 200)}\n`);
          }
        }
        logs = arr;
      } catch {}

      if (state === '3') {
        process.stdout.write(`\n`);
        console.log(`[${target.name}] DONE (state=3)!`);

        // Quick stats check
        try {
          const stats = await client.getBacktestStats(btId, ctx);
          if (stats?.data) console.log(`  stats keys: ${Object.keys(stats.data).join(', ')}`);
        } catch {}

        // Quick trade count
        try {
          const full = await client.getFullReport(btId, ctx);
          const count = full.resultData?.result?.count;
          console.log(`  trades: ${count ?? 'unknown'}`);
          const summary = full.summary || {};
          const interesting = ['annual_return', 'sharpe', 'max_drawdown', 'alpha', 'beta', 'algorithm_return', 'total_return'];
          for (const k of interesting) {
            if (summary[k] !== undefined) console.log(`  ${k}: ${summary[k]}`);
          }
        } catch (e) {
          console.log(`  full report error: ${e.message.slice(0, 80)}`);
        }

        return { name: target.name, status: 'done' };
      }

      if (state === '4') {
        process.stdout.write(`\n`);
        console.log(`[${target.name}] FAILED (state=4)!`);
        return { name: target.name, status: 'error', reason: 'state=4' };
      }
    } catch (e) {
      process.stdout.write(`poll_err=${e.message.slice(0, 40)} `);
    }
  }

  process.stdout.write(`\n`);
  console.log(`[${target.name}] TIMEOUT after ${PER_STRATEGY_TIMEOUT_MS/1000}s`);
  return { name: target.name, status: 'timeout' };
}

async function main() {
  console.log('=== Sequential Backtest Runner ===\n');

  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  console.log(`Loaded ${Object.keys(mapping).length} algorithm IDs.\n`);

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  const results = (() => { try { return JSON.parse(fs.readFileSync(RESULT_FILE, 'utf8')); } catch { return []; } })();
  const doneNames = new Set(results.map(r => r.name));
  const todo = STRATEGIES.filter(s => !doneNames.has(s.name));
  console.log(`Already done: ${results.length}, Remaining: ${todo.length}\n`);

  for (let i = 0; i < todo.length; i++) {
    const target = todo[i];
    console.log(`\n${'='.repeat(60)}`);
    console.log(`[${results.length + i + 1}/10] ${target.name} (${target.file})`);
    console.log(`${'='.repeat(60)}`);

    let result;
    try {
      result = await submitAndPoll(client, target, mapping);
    } catch (e) {
      console.log(`\n[${target.name}] SUBMIT FAILED: ${e.message.slice(0, 200)}`);
      result = { name: target.name, status: 'error', reason: e.message.slice(0, 100) };
    }
    results.push(result);

    // Save partial results after each strategy
    fs.writeFileSync(RESULT_FILE, JSON.stringify(results, null, 2));

    // Print current summary
    console.log(`\n--- Progress: ${results.filter(r => r.status === 'done').length}/${results.length} done ---`);
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log('FINAL RESULTS');
  console.log(`${'='.repeat(60)}`);
  for (const r of results) {
    console.log(`  ${r.name.padEnd(35)} ${r.status}`);
  }
  const done = results.filter(r => r.status === 'done').length;
  const err = results.filter(r => r.status === 'error').length;
  const to = results.filter(r => r.status === 'timeout').length;
  console.log(`\nTotal: ${results.length} | Done: ${done} | Error: ${err} | Timeout: ${to}`);
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
