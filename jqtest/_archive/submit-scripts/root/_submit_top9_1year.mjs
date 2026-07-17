import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR_MIX = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const DIR_FUSION = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'mix_high_return_csi1000',         file: 'high_return_csi1000.py',          algoId: '45103edbed8e4c225f708a0b93477e74', dir: DIR_MIX },
  { name: 'fusion_v4_winners',              file: 'fusion_v4_winners.py',            algoId: 'd056a908bd8dd03ed374eda43bcac5f4', dir: DIR_FUSION },
  { name: 'mix_money_flow_dominant_csi1000', file: 'money_flow_dominant_csi1000.py',  algoId: 'edd92d46c500a69e7b531b6103cd3890', dir: DIR_MIX },
  { name: 'mix_jq_temporal_factor_backtest', file: 'jq_temporal_factor_backtest.py',  algoId: '84889c548d0c7fb64a940c2339acb100', dir: DIR_MIX },
  { name: 'mix_final_alpha_v7_csi1000',      file: 'final_alpha_v7_csi1000.py',       algoId: 'ec7ccc28c59dbbd205f9c5ea9f9c2d70', dir: DIR_MIX },
  { name: 'fusion_event_v8_sw6',             file: 'fusion_event_v8_sw6.py',          algoId: 'e4ed7d34a1bd430757a465806c650079', dir: DIR_FUSION },
  { name: 'north_smart_money_hs300',         file: 'north_smart_money_hs300.py',      algoId: '7a929c59b782d7daf48fcff08708d5ff', dir: DIR_MIX },  // use jukuan_mix north
  { name: 'mix_jq_sector_rotation',          file: 'jq_sector_rotation.py',           algoId: 'da9278addf42893f3967c0ad17cb136b', dir: DIR_MIX },
  { name: 'mix_high_sharpe_csi500',           file: 'high_sharpe_csi500.py',           algoId: '0c45b709c4477d713bdaea6e693d4c08', dir: DIR_MIX },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];

// Save current code first for each (ensure latest)
for (const t of TARGETS) {
  process.stderr.write('[save] ' + t.name + '... ');
  try {
    const code = fs.readFileSync(t.dir + '/' + t.file, 'utf8');
    const ctx = await client.getStrategyContext(t.algoId);
    await client.saveStrategy(t.algoId, t.name, code, ctx);
    process.stderr.write('OK\n');
  } catch (e) {
    process.stderr.write('FAIL ' + e.message + '\n');
  }
  await sleep(3000);
}

// Submit in batches of 2 (15s gap)
for (let i = 0; i < TARGETS.length; i += 2) {
  const group = TARGETS.slice(i, i + 2);
  console.log('\n--- Batch ' + (Math.floor(i/2)+1) + ': ' + group.map(x => x.name).join(', ') + ' ---');
  await Promise.all(group.map(async (t) => {
    const code = fs.readFileSync(t.dir + '/' + t.file, 'utf8');
    try {
      const ctx = await client.getStrategyContext(t.algoId);
      const r = await client.runBacktest(t.algoId, code, {
        startTime: '2025-06-30', endTime: '2026-06-29', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log('  ' + t.name + ': SUBMITTED btId=' + btId);
      results.push({ name: t.name, algorithmId: t.algoId, backtestId: btId, submittedAt: new Date().toISOString() });
    } catch (e) {
      console.log('  ' + t.name + ': ERROR ' + e.message);
      results.push({ name: t.name, algorithmId: t.algoId, error: e.message });
    }
  }));
  await sleep(15000);
}

fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/.submitted_top9_1year.json', JSON.stringify(results, null, 2));
console.log('\nSaved ' + results.length + ' results');
