#!/usr/bin/env node
// Comprehensive poll: 4 v2 + 3 state=3 backtests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v2_submitted.json'), 'utf8'));
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.v2_results.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// All backtests to poll
const ALL = [
  ...V2.filter(v => v.backtestId),
  ...OLD.filter(o => o.backtestId),
];

function isTerminal(s) { return s === '2' || s === '3' || s === '4' || s === '5'; }
function hasData(r) {
  const x = r?.data?.result || {};
  const ov = x.overallReturn;
  return ov && Array.isArray(ov.value) && ov.value.length > 0;
}

async function pollOne(client, item, results) {
  const algo = ID_MAP[item.name];
  if (!algo) return;
  for (let i = 0; i < 30; i++) {
    let r;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      r = await client.getBacktestResult(item.backtestId, ctx);
    } catch (e) { await sleep(5000); continue; }
    const state = String(r?.data?.state || '');
    if (isTerminal(state) && hasData(r)) {
      const rd = r.data.result;
      const ov = rd.overallReturn?.value || [];
      const bm = rd.benchmark?.value || [];
      const nz = ov.filter(v => v !== 0).length;
      const last = ov[ov.length-1] || 0;
      const lastBm = bm[bm.length-1] || 0;
      console.log(`${item.name}: DONE state=${state} count=${ov.length} ovNZ=${nz} ovLast=${last.toFixed(2)}% bm=${lastBm.toFixed(2)}%`);
      const rec = { ...item, status: 'done', state, count: ov.length,
                    ovNonZero: nz, ovLast: last, bmLast: lastBm };
      const j = results.findIndex(x => x.name === item.name);
      if (j >= 0) results[j] = rec; else results.push(rec);
      fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
      return;
    }
    if (isTerminal(state) && !hasData(r)) {
      console.log(`${item.name}: state=${state} but no data yet, waiting... (${i+1})`);
    } else {
      if (i % 3 === 0) console.log(`${item.name}: waiting state=${state} (${i+1})`);
    }
    await sleep(10000);
  }
  console.log(`${item.name}: TIMEOUT`);
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  if (fs.existsSync(OUT)) {
    try { results = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  }
  const todo = ALL.filter(it => 
    !results.find(r => r.name === it.name && r.status === 'done'));
  console.log(`Polling ${todo.length} backtests in parallel...`);
  await Promise.all(todo.map(item => pollOne(client, item, results)));
  console.log('\n=== FINAL ===');
  for (const r of results) {
    const sign = (r.ovLast || 0) >= 0 ? '+' : '';
    console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} status=${r.status} ovLast=${sign}${(r.ovLast||0).toFixed(2)}% count=${r.count||0}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
