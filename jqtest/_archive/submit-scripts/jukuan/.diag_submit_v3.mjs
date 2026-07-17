#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const IDS = JSON.parse(fs.readFileSync(path.join(ROOT,'.algorithm_ids.json'),'utf8'));
const OUT = path.join(ROOT,'.diag_v3_submitted.json');

const TARGETS = [
  { name: 'jukuan_alpha_zoo_top3_csi1000', file: 'alpha_zoo_top3_csi1000_v3.py' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000', file: 'moneyflow_atr_davol_csi1000_v3.py' },
  { name: 'jukuan_final_alpha_v7_csi500', file: 'final_alpha_v7_csi500_v3.py' },
  { name: 'jukuan_north_smart_money_hs300', file: 'north_smart_money_hs300_v3.py' },
];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
let results = [];
for (const t of TARGETS) {
  const algo = IDS[t.name];
  if (!algo) { console.log(`SKIP ${t.name}: no algorithmId`); continue; }
  const code = fs.readFileSync(path.join(ROOT, t.file), 'utf8');
  const rec = { name: t.name, file: t.file, algorithmId: algo.algorithmId, 
    startTime:'2026-03-20', endTime:'2026-06-21', capital:'1000000', 
    submittedAt: new Date().toISOString() };
  console.log(`\n== ${t.name} (${algo.algorithmId.substring(0,12)}) ==`);
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    await client.saveStrategy(algo.algorithmId, t.name, code, { ...ctx, name: t.name });
    console.log(`  saved`);
    const build = await client.runBacktest(algo.algorithmId, code, 
      { startTime:'2026-03-20', endTime:'2026-06-21', baseCapital:'1000000', frequency:'day' }, 
      { ...ctx, name: t.name });
    rec.backtestId = build.backtestId;
    console.log(`  submitted ${build.backtestId}`);
  } catch (e) { 
    rec.error = String(e).substring(0,300); 
    console.log(`  ERROR: ${rec.error}`); 
  }
  results.push(rec);
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  if (TARGETS.indexOf(t) < TARGETS.length - 1) {
    console.log(`  --- wait 35s ---`);
    await sleep(35000);
  }
}
console.log(`\nDone → ${OUT}`);
