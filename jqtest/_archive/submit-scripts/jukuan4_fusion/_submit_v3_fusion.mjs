#!/usr/bin/env node
// Submit backtests for 4 v3 hybrid + 3 fusion (7 total)
// Usage: node _submit_v3_fusion.mjs [--short|--medium]
//   --short: 2026-04-01 ~ 2026-06-21 (default, 2.5 months, 3-5 min)
//   --medium: 2026-03-20 ~ 2026-06-21 (3 months, ~5-8 min)
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR = path.join(ROOT, 'jukuan4_fusion');
const ID_MAP = JSON.parse(fs.readFileSync(path.join(DIR, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const args = process.argv.slice(2);
const period = args.includes('--medium') ? ['2026-03-20', '2026-06-21'] : ['2026-04-01', '2026-06-21'];
const periodTag = args.includes('--medium') ? 'medium' : 'short';

// 7 strategies, 2 batches (避开 JQ 平台并发限制 ≤2)
const BATCHES = [
  // Batch 1: 4 v3 hybrid (each pool is different, no overlap)
  ['v3_alpha_zoo_top3_csi1000', 'v3_moneyflow_atr_davol_csi1000'],
  // Batch 2: 1 v3 + 3 fusion
  ['v3_final_alpha_v7_csi500', 'v3_north_smart_money_hs300'],
  // Batch 3: 3 fusion (单独跑, 避开 v3 影响)
  ['fusion_regime_router', 'fusion_zoo_lhb_crossflow'],
  // Batch 4: 1 fusion 单独
  ['fusion_event_v8_sw6'],
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const out = path.join(DIR, `.submitted_${periodTag}.json`);
const results = [];

for (let b = 0; b < BATCHES.length; b++) {
  const targets = BATCHES[b];
  console.log(`\n--- Batch ${b+1}/${BATCHES.length}: ${targets.join(', ')} ---`);
  // 并发 2 个
  for (let i = 0; i < targets.length; i += 2) {
    const group = targets.slice(i, i + 2);
    await Promise.all(group.map(async (name) => {
      const algo = ID_MAP.find(x => x.name === name);
      if (!algo) { console.log(`  [skip] ${name} no algoId`); return; }
      const code = fs.readFileSync(path.join(ROOT, 'jukuan4_fusion', algo.file), 'utf8');
      try {
        const ctx = await client.getStrategyContext(algo.algorithmId);
        const r = await client.runBacktest(algo.algorithmId, code, {
          startTime: period[0], endTime: period[1], baseCapital: '1000000', frequency: 'day',
        }, ctx);
        const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
        console.log(`  ${name}: SUBMITTED btId=${btId}`);
        results.push({ name, file: algo.file, algorithmId: algo.algorithmId, backtestId: btId, period: periodTag, submittedAt: new Date().toISOString() });
      } catch (e) {
        console.log(`  ${name}: ERROR ${e.message}`);
        results.push({ name, file: algo.file, algorithmId: algo.algorithmId, error: e.message });
      }
    }));
    await sleep(15000);  // 提交间隔 ≥15s
  }
}

fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log(`\nSaved ${results.length} results to ${out}`);
