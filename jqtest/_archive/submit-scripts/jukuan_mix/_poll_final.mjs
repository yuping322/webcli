import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const items = [
  { name: 'mix_jq_best9f_csi1000_k10', algoId: '8859c7e59f1c667e5ad5d159248d658e', btId: '86a02fe604f1f39b572bbcdb8ee9b034' },
  { name: 'mix_jq_v9_hs300_backtest',  algoId: 'dc0b29c7d7ceb599bd7dc1c34e8db82a', btId: 'e903abe9e7bf91c4ae5f14e5a118dd41' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const item of items) {
  process.stderr.write('[poll] ' + item.name + '... ');
  const ctx = await client.getStrategyContext(item.algoId);
  const r = await client.getBacktestResult(item.btId, ctx);
  const data = r?.data ?? r;
  const state = data?.state ?? '?';
  const result = data?.result ?? {};
  const overallRet = result?.overallReturn?.value ?? [];
  const trades = result?.count ?? 0;
  process.stderr.write('state=' + state + ' ret=' + (overallRet.length > 0 ? (overallRet[overallRet.length-1]/100).toFixed(2)+'%' : 'null') + ' trades=' + trades + '\n');
  await sleep(2000);
}
