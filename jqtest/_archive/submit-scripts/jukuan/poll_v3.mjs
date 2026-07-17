#!/usr/bin/env node
// Poll v3 backtests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V3 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v3_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.v3_results.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function isTerminal(s) { return s === '2' || s === '3' || s === '4' || s === '5'; }
function hasData(r) {
  const x = r?.data?.result || {};
  const ov = x.overallReturn;
  return ov && Array.isArray(ov.value) && ov.value.length > 0;
}

async function pollOne(client, item, results) {
  const algo = ID_MAP[item.name];
  if (!algo) { console.log(`No algo for ${item.name}`); return; }
  for (let i = 0; i < 8; i++) {
    let r;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      r = await client.getBacktestResult(item.backtestId, ctx);
    } catch (e) { console.log(`${item.name}: err`, e.message); await sleep(5000); continue; }
    const state = String(r?.data?.state || '');
    console.log(`${item.name}: state=${state} hasData=${hasData(r)}`);
    if (isTerminal(state)) {
      const rd = r.data.result || {};
      const ov = rd.overallReturn?.value || [];
      const bm = rd.benchmark?.value || [];
      const nz = ov.filter(v => v !== 0).length;
      const last = ov[ov.length-1] || 0;
      const lastBm = bm[bm.length-1] || 0;
      const rec = { ...item, status: 'done', state, count: ov.length,
                    ovNonZero: nz, ovLast: last, bmLast: lastBm };
      const j = results.findIndex(x => x.name === item.name);
      if (j >= 0) results[j] = rec; else results.push(rec);
      fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
      return;
    }
    await sleep(10000);
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  if (fs.existsSync(OUT)) {
    try { results = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  }
  const todo = V3.filter(it => 
    !results.find(r => r.name === it.name && r.status === 'done'));
  console.log(`Polling ${todo.length} v3 backtests...`);
  for (const item of todo) {
    await pollOne(client, item, results);
  }
  console.log('\n=== V3 RESULTS ===');
  for (const r of results) {
    const sign = (r.ovLast || 0) >= 0 ? '+' : '';
    console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} state=${r.state} ovLast=${sign}${(r.ovLast||0).toFixed(2)}% count=${r.count||0}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
