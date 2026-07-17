#!/usr/bin/env node
// Quick check: poll 2 missing + fetch logs for 5 failing
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));
const RESULTS = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_results.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  // 1) Check the 2 missing from results
  const missing = ['jukuan_wq_three_factors', 'jukuan_v7_close_amount_neut'];
  for (const name of missing) {
    const item = SUBMITTED.find(s => s.name === name);
    if (!item?.backtestId) { console.log(`${name}: no backtestId`); continue; }
    try {
      const algo = ID_MAP[name];
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getBacktestResult(item.backtestId, ctx);
      const state = String(r?.data?.state || '');
      const rd = r?.data?.result || {};
      const ov = rd.overallReturn?.value || [];
      const bm = rd.benchmark?.value || [];
      const nz = ov.filter(v => v !== 0).length;
      const last = ov[ov.length-1] || 0;
      console.log(`${name}: state=${state} count=${ov.length} ovNZ=${nz} ovLast=${last} bmLast=${bm[bm.length-1]||0}`);
      if (ov.length > 0) {
        // Save to results
        const rec = { ...item, status: 'done', state, count: ov.length, ovNonZero: nz, ovLast: last, bmLast: bm[bm.length-1]||0 };
        const idx = RESULTS.findIndex(x => x.name === name);
        if (idx >= 0) RESULTS[idx] = rec; else RESULTS.push(rec);
        fs.writeFileSync(path.join(ROOT, '.rerun_results.json'), JSON.stringify(RESULTS, null, 2));
      }
    } catch (e) { console.log(`${name}: error ${e.message.slice(0, 200)}`); }
    await sleep(1000);
  }
  // 2) Get last 15 lines of log for each still-broken
  for (const r of RESULTS) {
    if (r.ovNonZero > 0) continue;
    const item = SUBMITTED.find(s => s.name === r.name);
    if (!item?.backtestId) continue;
    try {
      const algo = ID_MAP[r.name];
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const log = await client.getLog(item.backtestId, 0);
      const arr = log?.data?.logArr || [];
      // find WARNING/ERROR/exceptions
      const issues = arr.filter(l => l.includes('ERROR') || l.includes('Traceback') || l.includes('选股为空') || l.includes('composite scores: 0/') || l.includes('持仓 0') || l.includes('有效股票不足') || l.includes('过滤后不足') || l.includes('0 stocks scored'));
      console.log(`\n--- ${r.name} (${arr.length} lines, ${issues.length} issues) ---`);
      // print first 3 lines + all issues (dedup)
      for (const l of arr.slice(0, 3)) console.log('  ' + l.slice(0, 200));
      const seen = new Set();
      for (const l of issues) {
        const k = l.slice(0, 250);
        if (seen.has(k)) continue;
        seen.add(k);
        console.log('  >>> ' + l.slice(0, 300));
      }
    } catch (e) { console.log(`${r.name}: log error ${e.message.slice(0, 100)}`); }
    await sleep(800);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
