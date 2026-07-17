import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'mix_jq_best9f_csi1000_k10', file: 'jq_best9f_csi1000_k10.py', algoId: '8859c7e59f1c667e5ad5d159248d658e' },
  { name: 'mix_jq_v9_hs300_backtest',  file: 'jq_v9_hs300_backtest.py',  algoId: 'dc0b29c7d7ceb599bd7dc1c34e8db82a' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// Save with verify
for (const t of TARGETS) {
  process.stderr.write('[save+v] ' + t.name + '... ');
  const code = fs.readFileSync(path.join(DIR, t.file), 'utf8');
  
  // Step 1: Save
  let ctx = await client.getStrategyContext(t.algoId);
  const saveResult = await client.saveStrategy(t.algoId, t.name, code, ctx);
  console.log('\n  save result:', JSON.stringify(saveResult).substring(0, 120));
  
  // Step 2: Verify by re-reading context
  await sleep(3000);
  const ctx2 = await client.getStrategyContext(t.algoId);
  console.log('  ctx2:', ctx2 ? 'exists' : 'null');
  
  process.stderr.write(' OK\n');
  await sleep(5000);
}

// Submit
for (let i = 0; i < TARGETS.length; i += 2) {
  const group = TARGETS.slice(i, i + 2);
  console.log('\n--- Submit batch ---');
  await Promise.all(group.map(async (t) => {
    const code = fs.readFileSync(path.join(DIR, t.file), 'utf8');
    try {
      const ctx = await client.getStrategyContext(t.algoId);
      const r = await client.runBacktest(t.algoId, code, {
        startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log('  ' + t.name + ': SUBMITTED btId=' + btId);
    } catch (e) {
      console.log('  ' + t.name + ': ERROR ' + e.message);
    }
  }));
  await sleep(15000);
}

console.log('\nDone');
