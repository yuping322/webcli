#!/usr/bin/env node
// Poll all 7 fixed backtests until done.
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

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  let loadExisting = false;
  if (fs.existsSync(OUT_FILE)) {
    try { results.push(...JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'))); loadExisting = true; } catch {}
  }
  if (loadExisting) console.log(`Loaded ${results.length} existing records`);

  for (const item of SUBMITTED) {
    if (item.error) {
      const rec = { ...item, status: 'submit_error' };
      const i = results.findIndex(r => r.name === item.name);
      if (i >= 0) results[i] = rec; else results.push(rec);
      continue;
    }
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    let ctx;
    try { ctx = await client.getStrategyContext(algo.algorithmId); }
    catch (e) { console.log(`${item.name}: ctx error ${e.message.slice(0,80)}`); continue; }

    for (let i = 0; i < 180; i++) {
      let r;
      try { r = await client.getBacktestResult(item.backtestId, ctx); }
      catch (e) { await sleep(15000); continue; }
      const state = String(r?.data?.state || '');
      if (isFailed(r)) {
        console.log(`${item.name}: FAILED state=${state}`);
        const rec = { ...item, status: 'failed', state };
        const j = results.findIndex(x => x.name === item.name);
        if (j >= 0) results[j] = rec; else results.push(rec);
        fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
        break;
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
        break;
      }
      if (i % 4 === 0) console.log(`${item.name}: waiting state=${state} (${i+1})`);
      await sleep(15000);
    }
  }
  console.log('\n=== FIXED RESULTS ===');
  for (const r of results) {
    if (r.ovNonZero > 0) {
      console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} ✓ ovLast=${(r.ovLast||0).toFixed(2)}% count=${r.count||0}`);
    } else if (r.status === 'failed') {
      console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} ✗ FAILED`);
    } else {
      console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} ⏳ pending or 0 orders`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
