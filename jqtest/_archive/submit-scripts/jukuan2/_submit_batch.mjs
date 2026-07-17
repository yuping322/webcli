#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ID_MAP = JSON.parse(fs.readFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2/.algorithm_ids.json', 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Parse --batch N --tag tagname from argv
const args = process.argv.slice(2);
const batchIdx = args.indexOf('--batch');
const tagIdx = args.indexOf('--tag');
const BATCH_NUM = batchIdx >= 0 ? parseInt(args[batchIdx + 1]) : 0;
const TAG = tagIdx >= 0 ? args[tagIdx + 1] : 'batch';

const BATCHES = [
  // Batch 1: lightweight OHLCV (no money flow / LHB)
  ['jukuan2_f7_52w_high', 'jukuan2_s4_ohlcv'],
  // Batch 2: money flow + multi-factor
  ['jukuan2_f15_moneyflow', 'jukuan2_m6_positive_alpha'],
  // Batch 3: fusion + weekly
  ['jukuan2_rolling_ic_fusion_v4', 'jukuan2_s5_lowvol_momentum'],
  // Batch 4: new-pitfall-fix (5-day counter)
  ['jukuan2_v8_s2_multi_alpha', 'jukuan2_v20_alpha_system'],
  // Batch 5: large strategies (500+ lines)
  ['jukuan2_f7_f15_resonance', 'jukuan2_fusion_s5_v8_lhb'],
];

const TARGETS = BATCHES[BATCH_NUM] || [];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = `/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2/.submitted_${TAG}.json`;
const results = [];
for (const name of TARGETS) {
  const algo = ID_MAP.find(x => x.name === name);
  if (!algo) { console.log(name, 'no algo'); continue; }
  const code = fs.readFileSync(path.join('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan2', algo.file), 'utf8');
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
