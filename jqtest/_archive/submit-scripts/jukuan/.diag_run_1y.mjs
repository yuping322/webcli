#!/usr/bin/env node
// 近一年回测：2025-07-01 ~ 2026-06-21
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const IDS = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));
const OUT = '.diag_1y_submitted.json';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'v3_alpha_zoo_top3',        file: 'alpha_zoo_top3_csi1000_v3.py',        algo: 'a5a01bc2d49eb955f01e901123392aab' },
  { name: 'v3_moneyflow_atr_davol',   file: 'moneyflow_atr_davol_csi1000_v3.py',   algo: '3021f7c80f03ef9b966d2cbbf7dc6768' },
  { name: 'v3_final_alpha_v7',        file: 'final_alpha_v7_csi500_v3.py',         algo: '663456cbbc4fd3059c4d6bdb9f84897a' },
  { name: 'v3_north_smart_money',     file: 'north_smart_money_hs300_v3.py',       algo: '7a929c59b782d7daf48fcff08708d5ff' },
  // Also run v1 for comparison
  { name: 'v1_alpha_zoo_top3',        file: 'alpha_zoo_top3_csi1000.py',           algo: 'a5a01bc2d49eb955f01e901123392aab' },
  { name: 'v1_moneyflow_atr_davol',   file: 'moneyflow_atr_davol_csi1000.py',      algo: '3021f7c80f03ef9b966d2cbbf7dc6768' },
  { name: 'v1_final_alpha_v7',        file: 'final_alpha_v7_csi500.py',            algo: '663456cbbc4fd3059c4d6bdb9f84897a' },
  { name: 'v1_north_smart_money',     file: 'north_smart_money_hs300.py',          algo: '7a929c59b782d7daf48fcff08708d5ff' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
let results = [];

for (const t of TARGETS) {
  const code = fs.readFileSync(t.file, 'utf8');
  const rec = { name: t.name, file: t.file, algorithmId: t.algo,
    startTime: '2025-07-01', endTime: '2026-06-21', capital: '1000000',
    submittedAt: new Date().toISOString() };
  console.log(`\n== ${t.name} ==`);
  try {
    const ctx = await client.getStrategyContext(t.algo);
    await client.saveStrategy(t.algo, t.name, code, { ...ctx, name: t.name });
    console.log(`  saved`);
    const build = await client.runBacktest(t.algo, code,
      { startTime: '2025-07-01', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day' },
      { ...ctx, name: t.name });
    rec.backtestId = build.backtestId;
    console.log(`  submitted ${build.backtestId}`);
  } catch (e) {
    rec.error = String(e).substring(0, 300);
    console.log(`  ERROR: ${rec.error}`);
  }
  results.push(rec);
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`  --- 等待 35s ---`);
  await sleep(35000);
}

console.log(`\n全部提交完成 → ${OUT}`);
