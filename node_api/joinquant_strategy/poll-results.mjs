#!/usr/bin/env node
/**
 * Poll all running backtests and collect results.
 * Usage: node poll-results.mjs [--config jqtest/batch-config.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './request/ensure-session.js';
import { JoinQuantStrategyClient } from './request/joinquant-strategy-client.js';

const args = process.argv.slice(2);
const configPath = args.find(a => a.startsWith('--config='))?.split('=')[1] 
  || args[args.indexOf('--config')+1] 
  || path.join(process.cwd(), 'batch-config.json');

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const stateFile = config.state_file || path.join(path.dirname(configPath), '.batch-state.json');
const resultsFile = config.results_file || path.join(path.dirname(configPath), '.batch-results.ndjson');

console.log(`Polling state: ${stateFile}`);
console.log(`Results: ${resultsFile}`);

await ensureJoinQuantSession({});
const client = new JoinQuantStrategyClient();
const startMs = Date.now();
const maxRuntimeMs = 12 * 60 * 60 * 1000; // 12 hours max

while (Date.now() - startMs < maxRuntimeMs) {
  let state = { completed: {}, running: {} };
  try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch {}

  const running = Object.entries(state.running || {});
  if (running.length === 0) {
    console.log('No running tasks. Done.');
    break;
  }

  let changed = false;

  for (const [key, info] of running) {
    if (!info.backtestId || !info.algorithmId) continue;

    try {
      const ctx = await client.getStrategyContext(info.algorithmId);
      const stats = await client.getBacktestStats(info.backtestId, ctx);
      const d = stats?.data;
      if (!d || typeof d !== 'object') continue;

      const keys = Object.keys(d);
      const hasResults = ['annual_return','annual_algo_return','algorithm_return','total_return','sharpe','max_drawdown','win_ratio','trading_days','report_done_seconds']
        .some(k => keys.includes(k));

      if (hasResults && keys.length > 1) {
        const metrics = {
          annual_return: d.annual_return,
          annual_algo_return: d.annual_algo_return,
          sharpe: d.sharpe,
          max_drawdown: d.max_drawdown,
          algorithm_return: d.algorithm_return,
          benchmark_return: d.benchmark_return,
          win_ratio: d.win_ratio,
          trading_days: d.trading_days,
        };

        // If only report_done_seconds but no actual metrics, fetch full report
        if (!d.annual_return && !d.annual_algo_return && !d.sharpe && !d.max_drawdown) {
          try {
            const fullReport = await client.getFullReport(info.backtestId, ctx);
            const s = fullReport.summary || {};
            metrics.annual_return = s.annual_return;
            metrics.annual_algo_return = s.annual_algo_return;
            metrics.sharpe = s.sharpe;
            metrics.max_drawdown = s.max_drawdown;
            metrics.algorithm_return = s.algorithm_return;
            metrics.benchmark_return = s.benchmark_return;
            metrics.win_ratio = s.win_ratio;
            metrics.trading_days = s.trading_days;
          } catch {}
        }

        const annReturn = metrics.annual_return ?? metrics.annual_algo_return ?? metrics.algorithm_return ?? null;
        const annStr = annReturn !== null ? (annReturn*100).toFixed(2)+'%' : '?';
        console.log(`[DONE] ${key} annual=${annStr} sharpe=${(metrics.sharpe??'?')}`);

        state.completed[key] = { status: 'done', ...metrics, version: info.version || '', time: new Date().toISOString() };
        delete state.running[key];
        changed = true;

        fs.appendFileSync(resultsFile, JSON.stringify({
          type: 'result', key, name: info.name, version: info.version,
          backtestId: info.backtestId, ...metrics, time: new Date().toISOString()
        }) + '\n');
      }
    } catch (err) {
      // Just skip errors, keep running
    }
  }

  if (changed) {
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
  }

  const remaining = Object.keys(state.running || {}).length;
  if (remaining === 0) {
    console.log('All tasks completed!');
    break;
  }

  console.log(`[${new Date().toISOString()}] ${remaining} still running, polling again in 30s...`);
  await new Promise(r => setTimeout(r, 30000));
}

const elapsed = ((Date.now() - startMs) / 1000 / 60).toFixed(1);
console.log(`Polling finished after ${elapsed} min`);
