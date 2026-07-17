#!/usr/bin/env node
// Re-submit only the 5 failed strategies with fixes
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR_MIX = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const DIR_FUSION = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan4_fusion';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'mix_jq_sector_rotation',        file: 'jq_sector_rotation.py',          algoId: 'da9278addf42893f3967c0ad17cb136b', dir: DIR_MIX },
  { name: 'mix_jq_best9f_csi1000_k10',     file: 'jq_best9f_csi1000_k10.py',       algoId: '8859c7e59f1c667e5ad5d159248d658e', dir: DIR_MIX },
  { name: 'mix_jq_temporal_factor_backtest',file: 'jq_temporal_factor_backtest.py', algoId: '84889c548d0c7fb64a940c2339acb100', dir: DIR_MIX },
  { name: 'mix_jq_v9_hs300_backtest',      file: 'jq_v9_hs300_backtest.py',        algoId: 'dc0b29c7d7ceb599bd7dc1c34e8db82a', dir: DIR_MIX },
  { name: 'fusion_event_v8_sw6',           file: 'fusion_event_v8_sw6.py',         algoId: 'e4ed7d34a1bd430757a465806c650079', dir: DIR_FUSION },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];

// Save the updated code first (update strategies)
for (const t of TARGETS) {
  process.stderr.write('[save] ' + t.name + '... ');
  try {
    const code = fs.readFileSync(path.join(t.dir, t.file), 'utf8');
    const ctx = await client.getStrategyContext(t.algoId);
    await client.saveStrategy(t.algoId, t.name, code, ctx);
    process.stderr.write('OK\n');
  } catch (e) {
    process.stderr.write('FAIL ' + e.message + '\n');
  }
}

// Re-submit all 5 in batches of 2
for (let i = 0; i < TARGETS.length; i += 2) {
  const group = TARGETS.slice(i, i + 2);
  console.log('\n--- Batch ' + (Math.floor(i/2)+1) + ': ' + group.map(x => x.name).join(', ') + ' ---');
  await Promise.all(group.map(async (t) => {
    const code = fs.readFileSync(path.join(t.dir, t.file), 'utf8');
    try {
      const ctx = await client.getStrategyContext(t.algoId);
      const r = await client.runBacktest(t.algoId, code, {
        startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log('  ' + t.name + ': SUBMITTED btId=' + btId);
      results.push({ name: t.name, file: t.file, algorithmId: t.algoId, backtestId: btId, submittedAt: new Date().toISOString() });
    } catch (e) {
      console.log('  ' + t.name + ': ERROR ' + e.message);
      results.push({ name: t.name, file: t.file, algorithmId: t.algoId, error: e.message });
    }
  }));
  await sleep(15000);
}

const out = path.join(DIR_MIX, '.submitted_failed_retry.json');
fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log('\nSaved ' + results.length + ' results to ' + out);
