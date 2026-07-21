#!/usr/bin/env node

import fs from 'node:fs';
import { ensureJoinQuantSession } from '../node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../node_api/joinquant_strategy/request/joinquant-strategy-client.js';

const STATE_FILE = new URL('.batch-state.json', import.meta.url).pathname;
const RESULTS_FILE = new URL('.batch-results.ndjson', import.meta.url).pathname;
const PENDING_FILE = process.env.PENDING_FILE || new URL('.pending-tasks.json', import.meta.url).pathname;

const { tasks, defaults } = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8'));
const start = defaults.start;
const end = defaults.end;
const frequency = defaults.freq;

const POLL_INTERVAL = 15;
const MAX_WAIT = 1800;
const RETRY_DELAY = 60;
const MAX_RETRIES = 5;

function sleep(sec) {
  return new Promise(r => setTimeout(r, sec * 1000));
}

function hasResults(statsData) {
  if (!statsData || typeof statsData !== 'object') return false;
  const keys = Object.keys(statsData);
  if (keys.length === 0) return false;
  return keys.some(k => ['annual_return', 'annual_algo_return', 'algorithm_return', 'total_return', 'sharpe', 'max_drawdown', 'win_ratio', 'trading_days'].includes(k));
}

async function main() {
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  let state = { completed: {}, running: {}, submitted: {} };
  if (fs.existsSync(STATE_FILE)) {
    state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  }

  console.log(`\n=== Sequential Batch: ${tasks.length} tasks ===\n`);

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    if (state.completed[t.key]) {
      console.log(`[${i+1}/${tasks.length}] ${t.key} already ${state.completed[t.key].status}, skip`);
      continue;
    }

    if (!fs.existsSync(t.file)) {
      console.log(`[${i+1}/${tasks.length}] ${t.key} FILE NOT FOUND, skip`);
      state.completed[t.key] = { status: 'file-not-found', time: new Date().toISOString() };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
      continue;
    }

    if (!t.algorithmId) {
      console.log(`[${i+1}/${tasks.length}] ${t.key} NO algorithmId, skip`);
      state.completed[t.key] = { status: 'no-algorithm-id', time: new Date().toISOString() };
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
      continue;
    }

    let backtestId = null;
    let ctx = null;
    let retries = 0;
    let submitted = false;

    while (!submitted && retries < MAX_RETRIES) {
      try {
        const code = fs.readFileSync(t.file, 'utf8');
        console.log(`\n[${i+1}/${tasks.length}] ${t.key} (attempt ${retries+1})...`);

        ctx = await client.getStrategyContext(t.algorithmId);
        // Correct the display name
        ctx.name = `${t.name}_${t.version}`;

        await client.saveStrategy(t.algorithmId, ctx.name, code, ctx);
        const buildResult = await client.runBacktest(t.algorithmId, code, {
          startTime: start,
          endTime: end,
          baseCapital: t.capital,
          frequency,
        }, ctx);

        backtestId = buildResult.backtestId;
        submitted = true;
        console.log(`  -> backtestId: ${backtestId}`);

      } catch (err) {
        const msg = err.message;
        if (msg.includes('50001') || msg.includes('并行')) {
          retries++;
          const delay = RETRY_DELAY;
          console.log(`  ${err.message.slice(0, 100)}`);
          console.log(`  Retry ${retries}/${MAX_RETRIES} in ${delay}s...`);
          await sleep(delay);
        } else {
          console.log(`  FAILED: ${msg.slice(0, 200)}`);
          state.completed[t.key] = { status: 'submit-error', error: msg, time: new Date().toISOString() };
          fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
          break;
        }
      }
    }

    if (!submitted) {
      continue;
    }

    // === POLL ===
    console.log(`  Polling...`);
    const startTime = Date.now();
    let polled = false;

    while (!polled) {
      const elapsed = (Date.now() - startTime) / 1000;

      if (elapsed > MAX_WAIT) {
        console.log(`  TIMEOUT`);
        state.completed[t.key] = { status: 'timeout', backtestId, time: new Date().toISOString() };
        fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
        break;
      }

      await sleep(POLL_INTERVAL);

      try {
        const stats = await client.getBacktestStats(backtestId, ctx);
        if (hasResults(stats?.data)) {
          const sd = stats.data;
          const ar = (sd.annual_return ?? sd.annual_algo_return ?? sd.total_return ?? 0);
          const arPct = (ar * 100).toFixed(2);
          const shr = (sd.sharpe ?? 0).toFixed(2);
          const mdd = ((sd.max_drawdown ?? 0) * 100).toFixed(2);
          const statusIcon = ar > 0 ? '✅' : ar === 0 ? '⚪' : '🔴';
          console.log(`${statusIcon} annual=${arPct}% sharpe=${shr} mdd=${mdd}%`);

          state.completed[t.key] = {
            status: 'done',
            backtestId,
            annual_return: sd.annual_return,
            sharpe: sd.sharpe,
            max_drawdown: sd.max_drawdown,
            algorithm_return: sd.algorithm_return,
            benchmark_return: sd.benchmark_return,
            win_ratio: sd.win_ratio,
            trading_days: sd.trading_days,
            version: t.version,
            time: new Date().toISOString(),
          };
          fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
          fs.appendFileSync(RESULTS_FILE, JSON.stringify({
            type: 'result',
            key: t.key,
            name: t.name,
            version: t.version,
            backtestId,
            annual_return: sd.annual_return,
            sharpe: sd.sharpe,
            max_drawdown: sd.max_drawdown,
            algorithm_return: sd.algorithm_return,
            benchmark_return: sd.benchmark_return,
            win_ratio: sd.win_ratio,
            trading_days: sd.trading_days,
            time: new Date().toISOString(),
          }) + '\n');
          polled = true;
        }
      } catch {
        // stats not ready yet
      }
    }

    await sleep(2);
  }

  // Summary
  const done = Object.values(state.completed).filter(v => v.status === 'done');
  const pos = done.filter(v => (v.annual_return || 0) > 0);
  console.log(`\n=== COMPLETE ===`);
  console.log(`Done: ${done.length}, Positive return: ${pos.length}`);
}

main().catch(e => { console.error(e); process.exit(1); });
