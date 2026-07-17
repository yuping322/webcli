#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const ID_MAP = JSON.parse(fs.readFileSync(`${DIR}/.algorithm_ids.json`, 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const args = process.argv.slice(2);
const batchIdx = args.indexOf('--batch');
const tagIdx = args.indexOf('--tag');
const BATCH_NUM = batchIdx >= 0 ? parseInt(args[batchIdx + 1]) : 0;
const TAG = tagIdx >= 0 ? args[tagIdx + 1] : 'batch';

const BATCHES = [
  // Batch 1: OHLCV only (no money flow / LHB / fundamentals)
  ['mix_best_v4_12factors', 'mix_high_sharpe_csi500'],
  // Batch 2: money flow heavy
  ['mix_crossflow_rzye_hsgt_csi1000', 'mix_north_smart_money_hs300'],
  // Batch 3: fundamentals heavy
  ['mix_regime_k_shape_csi500', 'mix_quality_value_buffett_csi500'],
  // Batch 4: complex multi-factor (money flow + LHB / sector)
  ['mix_fusion_event_v8_sw6', 'mix_sw6_vp_sector_strategy'],
  // Batch 5: calendar-driven / special rhythm
  ['mix_month_end_effect', 'mix_mom_lowvol_csi500'],
];

const TARGETS = BATCHES[BATCH_NUM] || [];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = `${DIR}/.submitted_${TAG}.json`;
const results = [];
for (const name of TARGETS) {
  const algo = ID_MAP.find(x => x.name === name);
  if (!algo) { console.log(name, 'no algo'); continue; }
  const code = fs.readFileSync(path.join(DIR, algo.file), 'utf8');
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.runBacktest(algo.algorithmId, code, {
      startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
    }, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`${name}: SUBMITTED btId=${btId}`);
    results.push({ name, file: algo.file, algorithmId: algo.algorithmId, backtestId: btId, submittedAt: new Date().toISOString() });
  } catch (e) {
    console.log(`${name}: ERROR ${e.message}`);
    results.push({ name, file: algo.file, algorithmId: algo.algorithmId, error: e.message });
  }
  await sleep(15000);
}
fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log(`Saved to ${out}`);
