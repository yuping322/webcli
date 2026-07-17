#!/usr/bin/env node
// Fast parallel poll — all strategies at once, 10s interval, max 8 min total.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.fixed_submitted.json'), 'utf8'));
const OUT_FILE = path.join(ROOT, '.fixed_results.json');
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

async function pollOne(client, item, ctx, results) {
  for (let i = 0; i < 50; i++) {
    let r;
    try { r = await client.getBacktestResult(item.backtestId, ctx); }
    catch (e) { await sleep(8000); continue; }
    const state = String(r?.data?.state || '');
    if (isFailed(r)) {
      console.log(`${item.name}: FAILED state=${state}`);
      const rec = { ...item, status: 'failed', state };
      const j = results.findIndex(x => x.name === item.name);
      if (j >= 0) results[j] = rec; else results.push(rec);
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
      return;
    }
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
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
      return;
    }
    if (i % 3 === 0) console.log(`${item.name}: waiting state=${state} (${i+1})`);
    await sleep(8000);
  }
  console.log(`${item.name}: TIMEOUT`);
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  if (fs.existsSync(OUT_FILE)) {
    try { results = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')); } catch {}
  }
  // Filter only those not yet done
  const todo = SUBMITTED.filter(it =>
    !it.error && !results.find(r => r.name === it.name && (r.status === 'done' || r.status === 'failed')));
  console.log(`Polling ${todo.length} strategies in parallel...`);
  const tasks = [];
  for (const item of todo) {
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      tasks.push(pollOne(client, item, ctx, results));
    } catch (e) {
      console.log(`${item.name}: ctx err ${e.message.slice(0,80)}`);
    }
    await sleep(300);  // small stagger
  }
  await Promise.all(tasks);
  console.log('\n=== FINAL ===');
  for (const r of results) {
    const sign = (r.ovLast || 0) >= 0 ? '+' : '';
    console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} status=${r.status} ovLast=${sign}${(r.ovLast||0).toFixed(2)}% count=${r.count||0}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
