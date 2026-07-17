#!/usr/bin/env node
// Poll backtest results for 4 v3 hybrid + 3 fusion
// Usage: node _poll_v3_fusion.mjs [--period=short|medium]
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const args = process.argv.slice(2);
const periodArg = args.find(a => a.startsWith('--period='));
const period = periodArg ? periodArg.split('=')[1] : 'short';

// Aggregate from .submitted_*.json matching period
const allFiles = fs.readdirSync(DIR).filter(f => /^\.submitted_.*\.json$/.test(f));
const all = [];
for (const f of allFiles) {
  if (period && !f.includes(period) && !f.includes('all')) continue;
  const arr = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const x of arr) if (x.backtestId) all.push(x);
}
console.log(`Polling ${all.length} backtests (period=${period})...`);

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const allResults = [];
const codeCache = {};
for (const item of all) {
  process.stderr.write(`[poll] ${item.name} (${item.backtestId})... `);
  try {
    if (!codeCache[item.algorithmId]) {
      codeCache[item.algorithmId] = await client.getStrategyContext(item.algorithmId);
    }
    const ctx = codeCache[item.algorithmId];
    const r = await client.getBacktestResult(item.backtestId, ctx);
    const data = r?.data ?? r;
    const state = data?.state ?? '?';
    const result = data?.result ?? {};
    const overallRet = result?.overallReturn?.value ?? [];
    const trades = result?.count ?? 0;
    const record = {
      name: item.name,
      algorithmId: item.algorithmId,
      backtestId: item.backtestId,
      state: String(state),
      algoReturnPct: overallRet.length > 0 ? (overallRet[overallRet.length - 1] / 100).toFixed(2) + '%' : null,
      tradeCount: trades,
    };
    allResults.push(record);
    process.stderr.write(`state=${state} ret=${record.algoReturnPct} trades=${trades}\n`);
  } catch (e) {
    process.stderr.write(`ERR ${e.message}\n`);
    allResults.push({ name: item.name, backtestId: item.backtestId, error: e.message });
  }
  await sleep(1500);
}
const out = path.join(DIR, `.poll_results_${period}.json`);
fs.writeFileSync(out, JSON.stringify(allResults, null, 2));
console.log(`\nSaved to ${out}`);
