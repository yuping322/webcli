import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const TARGETS = [
  { name: 'v3_alpha_zoo_top3',   file: 'alpha_zoo_top3_csi1000_v3.py',   algo: 'a5a01bc2d49eb955f01e901123392aab' },
  { name: 'v3_final_alpha_v7',   file: 'final_alpha_v7_csi500_v3.py',    algo: '663456cbbc4fd3059c4d6bdb9f84897a' },
];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const t of TARGETS) {
  const code = fs.readFileSync(t.file, 'utf8');
  console.log(`\n== ${t.name} ==`);
  const ctx = await client.getStrategyContext(t.algo);
  await client.saveStrategy(t.algo, t.name, code, { ...ctx, name: t.name });
  console.log(`  saved`);
  const build = await client.runBacktest(t.algo, code,
    { startTime: '2025-07-01', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day' },
    { ...ctx, name: t.name });
  console.log(`  submitted ${build.backtestId}`);
  await sleep(40000);
}
console.log('Done');
