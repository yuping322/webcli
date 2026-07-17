#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Aggregate from all .submitted_b*.json
const files = fs.readdirSync(DIR).filter(f => /^\.submitted_(b\d+|fixed)\.json$/.test(f)).sort();
const all = [];
for (const f of files) {
  const arr = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8'));
  for (const x of arr) if (x.backtestId) all.push(x);
}
console.log(`Polling ${all.length} backtests from ${files.length} batch file(s)...`);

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
    const algoRet = result?.algorithm_return?.value ?? [];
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
fs.writeFileSync(`${DIR}/.poll_results.json`, JSON.stringify(allResults, null, 2));
console.log(`\nSaved to ${DIR}/.poll_results.json`);
