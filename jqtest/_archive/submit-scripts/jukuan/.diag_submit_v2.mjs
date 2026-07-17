#!/usr/bin/env node
// Submit 4 v2 strategies with endTime 2026-06-21 for A/B test
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const IDS_FILE = path.join(ROOT, '.algorithm_ids.json');
const OUT_FILE = path.join(ROOT, '.diag_v2_submitted.json');

const TARGETS = [
  { name: 'jukuan_alpha_zoo_top3_csi1000', file: 'alpha_zoo_top3_csi1000_v2.py' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000', file: 'moneyflow_atr_davol_csi1000_v2.py' },
  { name: 'jukuan_final_alpha_v7_csi500', file: 'final_alpha_v7_csi500_v2.py' },
  { name: 'jukuan_north_smart_money_hs300', file: 'north_smart_money_hs300_v2.py' },
];
const startTime = '2026-03-20';
const endTime = '2026-06-21';
const capital = '1000000';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  const idMap = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  try { results = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')); } catch {}
  const done = new Set(results.filter(r => r.backtestId).map(r => r.name));
  console.log(`Resuming: ${done.size}/${TARGETS.length} already submitted`);
  fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
  for (let i = 0; i < TARGETS.length; i += 1) {
    const t = TARGETS[i];
    if (done.has(t.name)) { console.log(`skip ${t.name}: already done`); continue; }
    const algo = idMap[t.name];
    if (!algo) { console.log(`skip ${t.name}: no algorithmId`); continue; }
    const code = fs.readFileSync(path.join(ROOT, t.file), 'utf8');
    const rec = { name: t.name, file: t.file, algorithmId: algo.algorithmId, startTime, endTime, capital, submittedAt: new Date().toISOString() };
    console.log(`\n== ${t.name} (algo ${algo.algorithmId.substring(0,12)}) ==`);
    try {
      const context = await client.getStrategyContext(algo.algorithmId);
      await client.saveStrategy(algo.algorithmId, t.name, code, { ...context, name: t.name });
      const build = await client.runBacktest(algo.algorithmId, code, { startTime, endTime, baseCapital: capital, frequency: 'day' }, { ...context, name: t.name });
      rec.backtestId = build.backtestId;
      console.log(`  submitted ${build.backtestId}`);
    } catch (e) { rec.error = String(e).substring(0,300); console.log(`  ERROR: ${rec.error}`); }
    results.push(rec);
    fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
    if (i + 1 < TARGETS.length) {
      const wait = 35;
      console.log(`  ...waiting ${wait}s before next (cooldown)...`);
      await sleep(wait * 1000);
    }
  }
  console.log(`\nSaved → ${OUT_FILE}`);
}
main().catch(e => { console.error('FATAL:', e); process.exit(1); });
