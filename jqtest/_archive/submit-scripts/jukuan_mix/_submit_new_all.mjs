#!/usr/bin/env node
// Submit backtests for ALL 18 strategies across jukuan_mix and jukuan4_fusion
// Uses existing .algorithm_ids.json, .algorithm_ids_new.json
// Usage: node _submit_new_all.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR_MIX = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const DIR_FUSION = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Read algorithm IDs from both dirs
const ids_mix = JSON.parse(fs.readFileSync(path.join(DIR_MIX, '.algorithm_ids.json'), 'utf8'));
const ids_new = JSON.parse(fs.readFileSync(path.join(DIR_MIX, '.algorithm_ids_new.json'), 'utf8'));
const ids_fusion = JSON.parse(fs.readFileSync(path.join(DIR_FUSION, '.algorithm_ids.json'), 'utf8'));

// Build target list: only the 18 we want
// jukuan_mix: 13 new (from _create_new.mjs - names like mix_*)
// jukuan_mix: v4_dividend_lowvol_hs300 (existing algo ID)
// jukuan4_fusion: 4 strategies
const NEW_NAMES = [
  'mix_low_drawdown_defensive_hs300',
  'mix_contrarian_smallcap_csi1000',
  'mix_high_return_csi1000',
  'mix_high_win_rate_csi500',
  'mix_final_alpha_v6_mpc_pe_csi500',
  'mix_final_alpha_v7_csi1000',
  'mix_lhb_buy_rzye_csi1000',
  'mix_jq_sector_rotation',
  'mix_jq_best9f_csi1000_k10',
  'mix_jq_temporal_factor_backtest',
  'mix_jq_v9_hs300_backtest',
  'mix_jq_alt_factor_backtest',
  'mix_money_flow_dominant_csi1000',
];

// Filter only the new ones + existing dividend_lowvol + fusion
const targets_i = ids_mix.filter(x => NEW_NAMES.includes(x.name));
const targets_dividend = ids_new.filter(x => x.name === 'v4_dividend_lowvol_hs300');
const targets_fusion = ids_fusion;

const ALL = [...targets_i, ...targets_dividend, ...targets_fusion];
console.log('Target strategies:');
ALL.forEach(t => console.log('  ' + t.name + ' (' + t.algorithmId + ')'));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const out = path.join(DIR_MIX, '.submitted_all_new.json');
const results = [];

// Submit in batches of 2 with 15s gap
for (let b = 0; b < ALL.length; b += 2) {
  const group = ALL.slice(b, b + 2);
  console.log('\n--- Batch ' + (Math.floor(b/2)+1) + ': ' + group.map(x => x.name).join(', ') + ' ---');
  await Promise.all(group.map(async (algo) => {
    // Determine directory
    const baseDir = targets_fusion.includes(algo) ? DIR_FUSION : DIR_MIX;
    const code = fs.readFileSync(path.join(baseDir, algo.file), 'utf8');
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.runBacktest(algo.algorithmId, code, {
        startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log('  ' + algo.name + ': SUBMITTED btId=' + btId);
      results.push({ name: algo.name, file: algo.file, algorithmId: algo.algorithmId, backtestId: btId, submittedAt: new Date().toISOString() });
    } catch (e) {
      console.log('  ' + algo.name + ': ERROR ' + e.message);
      results.push({ name: algo.name, file: algo.file, algorithmId: algo.algorithmId, error: e.message });
    }
  }));
  await sleep(15000);
}

fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log('\nSaved ' + results.length + ' results to ' + out);
