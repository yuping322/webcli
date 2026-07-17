#!/usr/bin/env node
// Re-submit 4 remaining failed strategies with deeper fixes
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'mix_jq_sector_rotation',        file: 'jq_sector_rotation.py',          algoId: 'da9278addf42893f3967c0ad17cb136b' },
  { name: 'mix_jq_best9f_csi1000_k10',     file: 'jq_best9f_csi1000_k10.py',       algoId: '8859c7e59f1c667e5ad5d159248d658e' },
  { name: 'mix_jq_temporal_factor_backtest',file: 'jq_temporal_factor_backtest.py', algoId: '84889c548d0c7fb64a940c2339acb100' },
  { name: 'mix_jq_v9_hs300_backtest',      file: 'jq_v9_hs300_backtest.py',        algoId: 'dc0b29c7d7ceb599bd7dc1c34e8db82a' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];

// Save code with a fresh page load to ensure the save persists
for (const t of TARGETS) {
  process.stderr.write('[save-v2] ' + t.name + '... ');
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    try {
      const code = fs.readFileSync(path.join(DIR, t.file), 'utf8');
      const ctx = await client.getStrategyContext(t.algoId);
      await client.saveStrategy(t.algoId, t.name, code, ctx);
      process.stderr.write('OK (attempt ' + attempt + ')\n');
      ok = true;
    } catch (e) {
      process.stderr.write('retry ' + attempt + '/3: ' + e.message + '... ');
      await sleep(5000);
    }
  }
  if (!ok) { process.stderr.write('FAILED\n'); }
  await sleep(5000);
}

// Submit all 4
for (let i = 0; i < TARGETS.length; i += 2) {
  const group = TARGETS.slice(i, i + 2);
  console.log('\n--- Batch ' + (Math.floor(i/2)+1) + ': ' + group.map(x => x.name).join(', ') + ' ---');
  await Promise.all(group.map(async (t) => {
    const code = fs.readFileSync(path.join(DIR, t.file), 'utf8');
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

fs.writeFileSync(DIR + '/.submitted_failed3.json', JSON.stringify(results, null, 2));
console.log('\nSaved ' + results.length + ' results');
