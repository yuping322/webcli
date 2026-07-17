#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const IDS = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));
const TARGETS = [
  { name: 'jukuan_moneyflow_atr_davol_csi1000', file: 'moneyflow_atr_davol_csi1000_v3.py' },
  { name: 'jukuan_final_alpha_v7_csi500', file: 'final_alpha_v7_csi500_v3.py' },
  { name: 'jukuan_north_smart_money_hs300', file: 'north_smart_money_hs300_v3.py' },
];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
for (const t of TARGETS) {
  const algo = IDS[t.name];
  const code = fs.readFileSync(t.file, 'utf8');
  const ctx = await client.getStrategyContext(algo.algorithmId);
  await client.saveStrategy(algo.algorithmId, t.name, code, { ...ctx, name: t.name });
  console.log(`${t.name.substring(20)}: saved`);
  const build = await client.runBacktest(algo.algorithmId, code, 
    { startTime:'2026-03-20', endTime:'2026-06-21', baseCapital:'1000000', frequency:'day' }, 
    { ...ctx, name: t.name });
  console.log(`${t.name.substring(20)}: submitted ${build.backtestId}`);
  await sleep(35000);
}
console.log('Done');
