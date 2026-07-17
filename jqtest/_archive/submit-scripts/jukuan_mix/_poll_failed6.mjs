import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const items = [
  { name: 'mix_jq_best9f_csi1000_k10', algoId: '8859c7e59f1c667e5ad5d159248d658e', btId: '3789d6f59944094c7e18eb92f3af71cb' },
  { name: 'mix_jq_v9_hs300_backtest',  algoId: 'dc0b29c7d7ceb599bd7dc1c34e8db82a', btId: '6a63cf023dd8429a98cc563c27f22cf1' },
];

for (const item of items) {
  process.stderr.write('[poll] ' + item.name + ' (' + item.btId + ')... ');
  try {
    const ctx = await client.getStrategyContext(item.algoId);
    const r = await client.getBacktestResult(item.btId, ctx);
    const data = r?.data ?? r;
    const state = data?.state ?? '?';
    const result = data?.result ?? {};
    const overallRet = result?.overallReturn?.value ?? [];
    const trades = result?.count ?? 0;
    process.stderr.write('state=' + state + ' ret=' + (overallRet.length > 0 ? (overallRet[overallRet.length-1]/100).toFixed(2)+'%' : 'null') + ' trades=' + trades + '\n');
  } catch (e) {
    process.stderr.write('ERR ' + e.message + '\n');
  }
  await sleep(2000);
}
