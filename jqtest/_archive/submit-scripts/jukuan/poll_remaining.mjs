#!/usr/bin/env node
// Poll the 2 missing strategies: wq_three_factors, v7_close_amount_neut
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));
const RESULTS_FILE = path.join(ROOT, '.rerun_results.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function isTerminal(s) { return s === '2' || s === '3' || s === '4' || s === '5'; }
function hasData(r) {
  const x = r?.data?.result || {};
  const ov = x.overallReturn;
  return ov && Array.isArray(ov.value) && ov.value.length > 0;
}
function isFailed(r) {
  const s = String(r?.data?.state || '');
  if (s === '4' || s === '5') return true;
  const blob = JSON.stringify(r?.data || {}).toLowerCase();
  return blob.includes('回测失败') || blob.includes('编译失败') || blob.includes('"fail"');
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
  const missing = SUBMITTED.filter(s => !results.find(r => r.name === s.name) || results.find(r => r.name === s.name)?.ovNonZero === undefined);
  console.log(`Missing: ${missing.map(m => m.name).join(', ')}`);
  for (const item of missing) {
    const algo = ID_MAP[item.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    for (let i = 0; i < 90; i++) {
      let r;
      try { r = await client.getBacktestResult(item.backtestId, ctx); } catch (e) { await sleep(15000); continue; }
      const state = String(r?.data?.state || '');
      if (isFailed(r)) { console.log(`${item.name}: FAILED state=${state}`); break; }
      if (isTerminal(state) && hasData(r)) {
        const rd = r.data.result;
        const ov = rd.overallReturn?.value || [];
        const bm = rd.benchmark?.value || [];
        const nz = ov.filter(v => v !== 0).length;
        const last = ov[ov.length-1] || 0;
        console.log(`${item.name}: DONE state=${state} count=${ov.length} ovNZ=${nz} ovLast=${last} bmLast=${bm[bm.length-1]||0}`);
        const rec = { ...item, status: 'done', state, count: ov.length, ovNonZero: nz, ovLast: last, bmLast: bm[bm.length-1]||0 };
        const idx = results.findIndex(x => x.name === item.name);
        if (idx >= 0) results[idx] = rec; else results.push(rec);
        fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2));
        break;
      }
      if (i % 4 === 0) console.log(`${item.name}: waiting state=${state} (${i+1})`);
      await sleep(15000);
    }
  }
  console.log('\n=== FINAL ===');
  for (const r of results) {
    console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} state=${r.state} count=${r.count||0} ovNZ=${r.ovNonZero||0} ovLast=${(r.ovLast||0).toFixed(2)}% bm=${(r.bmLast||0).toFixed(2)}%`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
