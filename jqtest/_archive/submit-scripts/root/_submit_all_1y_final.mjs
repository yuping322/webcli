import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR_MIX = path.join(ROOT, 'jukuan_mix');
const DIR_FUSION = path.join(ROOT, 'jukuan4_fusion');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 全部要提交的策略（未跑mix 17 + fusion重提2 + 已跑但需拿基准的9 = 28个）
const ALL = [
  // ===== 未跑1年的mix策略 (17个) =====
  { name: 'mix_best_v4_12factors',               file: 'best_v4_12factors.py',               algoId: '7f0b55f7e50d0137a8932b683249f602', dir: DIR_MIX },
  { name: 'mix_crossflow_rzye_hsgt_csi1000',     file: 'crossflow_rzye_hsgt_csi1000.py',     algoId: '85913068ded01288e7b1d43c6b5c0ff1', dir: DIR_MIX },
  { name: 'mix_regime_k_shape_csi500',           file: 'regime_k_shape_csi500.py',           algoId: '18ad5adade9ee0f47497cc9b8d1fd5ca', dir: DIR_MIX },
  { name: 'mix_fusion_event_v8_sw6',             file: 'fusion_event_v8_sw6.py',             algoId: '1056663dc1b4fb1add5fc10065de4bae', dir: DIR_MIX },
  { name: 'mix_north_smart_money_hs300',         file: 'north_smart_money_hs300.py',         algoId: 'f5fba660c3d402856b1193e942b4fde5', dir: DIR_MIX },
  { name: 'mix_sw6_vp_sector_strategy',          file: 'sw6_vp_sector_strategy.py',          algoId: 'f700e1f8c673f42da6e56885b4aca179', dir: DIR_MIX },
  { name: 'mix_month_end_effect',                file: 'month_end_effect.py',                algoId: '23837b50a28893248c0af10b67806b5a', dir: DIR_MIX },
  { name: 'mix2_quality_value_buffett_csi500',   file: 'quality_value_buffett_csi500.py',    algoId: '5db083612924c0658986b090ec0ef12b', dir: DIR_MIX },
  { name: 'mix_mom_lowvol_csi500',               file: 'mom_lowvol_csi500.py',               algoId: '1d2503f34ff77fd23935f374c5e7a5b1', dir: DIR_MIX },
  { name: 'mix_low_drawdown_defensive_hs300',    file: 'low_drawdown_defensive_hs300.py',    algoId: '3e6fa05543a9158319e2f51d9e693177', dir: DIR_MIX },
  { name: 'mix_contrarian_smallcap_csi1000',     file: 'contrarian_smallcap_csi1000.py',     algoId: '277cd6da2a6f62dbd41789a2d3160110', dir: DIR_MIX },
  { name: 'mix_high_win_rate_csi500',            file: 'high_win_rate_csi500.py',            algoId: '783b062b0588c49b996a4f7cc56fe8b7', dir: DIR_MIX },
  { name: 'mix_final_alpha_v6_mpc_pe_csi500',    file: 'final_alpha_v6_mpc_pe_csi500.py',    algoId: '48da7bee3a8f7bf1da789ae09c753819', dir: DIR_MIX },
  { name: 'mix_lhb_buy_rzye_csi1000',            file: 'lhb_buy_rzye_csi1000.py',            algoId: 'e41057c95f35b92e9766d0a25c310b41', dir: DIR_MIX },
  { name: 'mix_jq_best9f_csi1000_k10',           file: 'jq_best9f_csi1000_k10.py',           algoId: '8859c7e59f1c667e5ad5d159248d658e', dir: DIR_MIX },
  { name: 'mix_jq_v9_hs300_backtest',            file: 'jq_v9_hs300_backtest.py',            algoId: 'dc0b29c7d7ceb599bd7dc1c34e8db82a', dir: DIR_MIX },
  { name: 'mix_jq_alt_factor_backtest',          file: 'jq_alt_factor_backtest.py',          algoId: '6678488abd4a67a6d7428f2810390975', dir: DIR_MIX },

  // ===== fusion重提 (2个,之前的state=3) =====
  { name: 'fusion_zoo_lhb_crossflow',            file: 'fusion_zoo_lhb_crossflow.py',        algoId: 'c011dcfaa7b95b6b516d875f063b858c', dir: DIR_FUSION },
  { name: 'fusion_regime_router',                file: 'fusion_regime_router.py',            algoId: '6084edd2b9989df88265ea9b213ba48d', dir: DIR_FUSION },

  // ===== 已跑但之前bm=N/A的 (9个) =====
  { name: 'mix_high_sharpe_csi500',              file: 'high_sharpe_csi500.py',              algoId: '0c45b709c4477d713bdaea6e693d4c08', dir: DIR_MIX },
  { name: 'mix_final_alpha_v7_csi1000',          file: 'final_alpha_v7_csi1000.py',          algoId: 'ec7ccc28c59dbbd205f9c5ea9f9c2d70', dir: DIR_MIX },
  { name: 'mix_money_flow_dominant_csi1000',     file: 'money_flow_dominant_csi1000.py',     algoId: 'edd92d46c500a69e7b531b6103cd3890', dir: DIR_MIX },
  { name: 'mix_high_return_csi1000',             file: 'high_return_csi1000.py',             algoId: '45103edbed8e4c225f708a0b93477e74', dir: DIR_MIX },
  { name: 'mix_jq_temporal_factor_backtest',     file: 'jq_temporal_factor_backtest.py',     algoId: '84889c548d0c7fb64a940c2339acb100', dir: DIR_MIX },
  { name: 'mix_jq_sector_rotation',              file: 'jq_sector_rotation.py',              algoId: 'da9278addf42893f3967c0ad17cb136b', dir: DIR_MIX },
  { name: 'north_smart_money_hs300',             file: 'north_smart_money_hs300.py',         algoId: '7a929c59b782d7daf48fcff08708d5ff', dir: DIR_MIX },
  { name: 'fusion_v4_winners',                   file: 'fusion_v4_winners.py',               algoId: 'd056a908bd8dd03ed374eda43bcac5f4', dir: DIR_FUSION },
  { name: 'fusion_event_v8_sw6',                 file: 'fusion_event_v8_sw6.py',             algoId: 'e4ed7d34a1bd430757a465806c650079', dir: DIR_FUSION },
];

console.log(`Total: ${ALL.length} strategies`);
console.log(`Phase 1: Save all latest code to JQ...`);

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// Save all
for (const t of ALL) {
  process.stderr.write(`[save] ${t.name}... `);
  try {
    const code = fs.readFileSync(path.join(t.dir, t.file), 'utf8');
    const ctx = await client.getStrategyContext(t.algoId);
    await client.saveStrategy(t.algoId, t.name, code, ctx);
    process.stderr.write('OK\n');
  } catch (e) {
    process.stderr.write(`FAIL: ${e.message.substring(0,80)}\n`);
  }
  await sleep(2000);
}

console.log(`\nPhase 2: Submit 1-year backtests (batches of 2, 10s gap)...`);
const results = [];

for (let i = 0; i < ALL.length; i += 2) {
  const group = ALL.slice(i, i + 2);
  console.log(`\n--- Batch ${Math.floor(i/2)+1}/${Math.ceil(ALL.length/2)}: ${group.map(x=>x.name.substring(0,18)).join(', ')} ---`);
  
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
  
  if (i + 2 < ALL.length) {
    await sleep(10000);  // 10s gap between batches
  }
}

fs.writeFileSync(path.join(ROOT, '.submitted_all_1y_final.json'), JSON.stringify(results, null, 2));
console.log(`\nDone. ${results.length} submitted.`);
