import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR_MIX = path.join(ROOT, 'jukuan_mix');
const DIR_FUSION = path.join(ROOT, 'jukuan4_fusion');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Phase 1: Save + Submit all strategies with latest code
// These strategies all have good local code (trailing_stop fix applied)
const STRATS = [
  // Already-run 9 from top9_1year (need save+rerun to get latest fixes)
  { name: 'mix_high_sharpe_csi500',         file: 'high_sharpe_csi500.py',           algoId: '0c45b709c4477d713bdaea6e693d4c08', dir: DIR_MIX },
  { name: 'mix_final_alpha_v7_csi1000',      file: 'final_alpha_v7_csi1000.py',       algoId: 'ec7ccc28c59dbbd205f9c5ea9f9c2d70', dir: DIR_MIX },
  { name: 'mix_high_return_csi1000',         file: 'high_return_csi1000.py',          algoId: '45103edbed8e4c225f708a0b93477e74', dir: DIR_MIX },
  { name: 'mix_money_flow_dominant_csi1000', file: 'money_flow_dominant_csi1000.py',  algoId: 'edd92d46c500a69e7b531b6103cd3890', dir: DIR_MIX },
  { name: 'mix_jq_temporal_factor_backtest', file: 'jq_temporal_factor_backtest.py',  algoId: '84889c548d0c7fb64a940c2339acb100', dir: DIR_MIX },
  { name: 'mix_jq_sector_rotation',          file: 'jq_sector_rotation.py',           algoId: 'da9278addf42893f3967c0ad17cb136b', dir: DIR_MIX },
  { name: 'fusion_v4_winners',              file: 'fusion_v4_winners.py',            algoId: 'd056a908bd8dd03ed374eda43bcac5f4', dir: DIR_FUSION },
  { name: 'fusion_event_v8_sw6',             file: 'fusion_event_v8_sw6.py',          algoId: 'e4ed7d34a1bd430757a465806c650079', dir: DIR_FUSION },
  // north_smart_money needs special algoId (separate from mix_north_smart_money_hs300)
  { name: 'north_smart_money_hs300',         file: 'north_smart_money_hs300.py',      algoId: '7a929c59b782d7daf48fcff08708d5ff', dir: DIR_MIX },
  // NEW: 2 unrun fusion strategies
  { name: 'fusion_zoo_lhb_crossflow',       file: 'fusion_zoo_lhb_crossflow.py',     algoId: 'c011dcfaa7b95b6b516d875f063b858c', dir: DIR_FUSION },
  { name: 'fusion_regime_router',            file: 'fusion_regime_router.py',         algoId: '6084edd2b9989df88265ea9b213ba48d', dir: DIR_FUSION },
];

console.log(`=== Phase 1: Save ${STRATS.length} strategies to JQ ===`);
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const t of STRATS) {
  process.stderr.write(`[save] ${t.name}... `);
  try {
    const code = fs.readFileSync(path.join(t.dir, t.file), 'utf8');
    const ctx = await client.getStrategyContext(t.algoId);
    await client.saveStrategy(t.algoId, t.name, code, ctx);
    process.stderr.write('OK\n');
  } catch (e) {
    process.stderr.write(`FAIL: ${e.message.substring(0,80)}\n`);
  }
  await sleep(3000);
}

console.log(`\n=== Phase 2: Submit 1-year backtests ===`);
console.log(`Date range: 2025-06-30 ~ 2026-06-29`);
const results = [];

// Submit in batches of 2 (JQ limit), 15s gap between batches
for (let i = 0; i < STRATS.length; i += 2) {
  const group = STRATS.slice(i, i + 2);
  console.log(`\n--- Batch ${Math.floor(i/2)+1}/${Math.ceil(STRATS.length/2)}: ${group.map(x=>x.name).join(', ')} ---`);
  
  await Promise.all(group.map(async (t) => {
    const code = fs.readFileSync(path.join(t.dir, t.file), 'utf8');
    try {
      const ctx = await client.getStrategyContext(t.algoId);
      const r = await client.runBacktest(t.algoId, code, {
        startTime: '2025-06-30', endTime: '2026-06-29', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log(`  ${t.name}: SUBMITTED btId=${btId}`);
      results.push({ name: t.name, algorithmId: t.algoId, backtestId: btId, submittedAt: new Date().toISOString() });
    } catch (e) {
      console.log(`  ${t.name}: ERROR ${e.message.substring(0,120)}`);
      results.push({ name: t.name, algorithmId: t.algoId, error: e.message.substring(0,120) });
    }
  }));
  
  if (i + 2 < STRATS.length) {
    process.stderr.write(`[wait] 15s before next batch...\n`);
    await sleep(15000);
  }
}

fs.writeFileSync(path.join(ROOT, '.submitted_all_final.json'), JSON.stringify(results, null, 2));
console.log(`\nDone. ${results.length} total, saved to .submitted_all_final.json`);
