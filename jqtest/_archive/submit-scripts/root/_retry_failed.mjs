import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR_MIX = path.join(ROOT, 'jukuan_mix');
const DIR_FUSION = path.join(ROOT, 'jukuan4_fusion');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const FAILED = [
  { name: 'mix_regime_k_shape_csi500',        file: 'regime_k_shape_csi500.py',         algoId: '18ad5adade9ee0f47497cc9b8d1fd5ca', dir: DIR_MIX },
  { name: 'mix_fusion_event_v8_sw6',          file: 'fusion_event_v8_sw6.py',           algoId: '1056663dc1b4fb1add5fc10065de4bae', dir: DIR_MIX },
  { name: 'mix_north_smart_money_hs300',      file: 'north_smart_money_hs300.py',       algoId: 'f5fba660c3d402856b1193e942b4fde5', dir: DIR_MIX },
  { name: 'mix_sw6_vp_sector_strategy',       file: 'sw6_vp_sector_strategy.py',        algoId: 'f700e1f8c673f42da6e56885b4aca179', dir: DIR_MIX },
  { name: 'mix_low_drawdown_defensive_hs300', file: 'low_drawdown_defensive_hs300.py',  algoId: '3e6fa05543a9158319e2f51d9e693177', dir: DIR_MIX },
  { name: 'mix_contrarian_smallcap_csi1000',  file: 'contrarian_smallcap_csi1000.py',   algoId: '277cd6da2a6f62dbd41789a2d3160110', dir: DIR_MIX },
  { name: 'mix_high_win_rate_csi500',         file: 'high_win_rate_csi500.py',          algoId: '783b062b0588c49b996a4f7cc56fe8b7', dir: DIR_MIX },
  { name: 'mix_final_alpha_v6_mpc_pe_csi500', file: 'final_alpha_v6_mpc_pe_csi500.py',  algoId: '48da7bee3a8f7bf1da789ae09c753819', dir: DIR_MIX },
  { name: 'mix_lhb_buy_rzye_csi1000',         file: 'lhb_buy_rzye_csi1000.py',          algoId: 'e41057c95f35b92e9766d0a25c310b41', dir: DIR_MIX },
  { name: 'mix_jq_best9f_csi1000_k10',        file: 'jq_best9f_csi1000_k10.py',         algoId: '8859c7e59f1c667e5ad5d159248d658e', dir: DIR_MIX },
  { name: 'fusion_zoo_lhb_crossflow',         file: 'fusion_zoo_lhb_crossflow.py',      algoId: 'c011dcfaa7b95b6b516d875f063b858c', dir: DIR_FUSION },
  { name: 'mix_high_sharpe_csi500',           file: 'high_sharpe_csi500.py',            algoId: '0c45b709c4477d713bdaea6e693d4c08', dir: DIR_MIX },
  { name: 'mix_money_flow_dominant_csi1000',  file: 'money_flow_dominant_csi1000.py',   algoId: 'edd92d46c500a69e7b531b6103cd3890', dir: DIR_MIX },
  { name: 'mix_high_return_csi1000',          file: 'high_return_csi1000.py',           algoId: '45103edbed8e4c225f708a0b93477e74', dir: DIR_MIX },
  { name: 'mix_jq_temporal_factor_backtest',  file: 'jq_temporal_factor_backtest.py',   algoId: '84889c548d0c7fb64a940c2339acb100', dir: DIR_MIX },
  { name: 'mix_jq_sector_rotation',           file: 'jq_sector_rotation.py',            algoId: 'da9278addf42893f3967c0ad17cb136b', dir: DIR_MIX },
  { name: 'north_smart_money_hs300',          file: 'north_smart_money_hs300.py',       algoId: '7a929c59b782d7daf48fcff08708d5ff', dir: DIR_MIX },
  { name: 'fusion_event_v8_sw6',              file: 'fusion_event_v8_sw6.py',           algoId: 'e4ed7d34a1bd430757a465806c650079', dir: DIR_FUSION },
];

console.log(`Retrying ${FAILED.length} failed strategies (serial submit, 1 at a time)...`);

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];

for (const t of FAILED) {
  process.stderr.write(`=== ${t.name} === `);
  const code = fs.readFileSync(path.join(t.dir, t.file), 'utf8');
  try {
    await sleep(5000);  // Wait before each submit
    const ctx = await client.getStrategyContext(t.algoId);
    const r = await client.runBacktest(t.algoId, code, {
      startTime: '2025-06-30', endTime: '2026-06-29', baseCapital: '1000000', frequency: 'day',
    }, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`SUBMITTED btId=${btId}`);
    results.push({ name: t.name, algorithmId: t.algoId, backtestId: btId });
  } catch (e) {
    console.log(`FAIL ${e.message.substring(0,80)}`);
    results.push({ name: t.name, algorithmId: t.algoId, error: e.message.substring(0,80) });
  }
}

fs.writeFileSync(path.join(ROOT, '.submitted_retry_final.json'), JSON.stringify(results, null, 2));
console.log(`\nDone. ${results.length} submitted.`);
