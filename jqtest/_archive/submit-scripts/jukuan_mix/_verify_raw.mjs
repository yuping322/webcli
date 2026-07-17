import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const items = [
  // NEW strategy
  { name: 'mix_high_return_csi1000', algoId: '45103edbed8e4c225f708a0b93477e74', btId: 'c4ac78abed0008245df902b36843cf8d' },
  // OLD strategy (same btId as corrected)
  { name: 'mix_best_v4_12factors', algoId: '7f0b55f7e50d0137a8932b683249f602', btId: 'b5fa8a712a6c73033b1bf1f068875c3c' },
  // v5 strategy
  { name: 'v5_north_smart', algoId: '7a929c59b782d7daf48fcff08708d5ff', btId: 'e9a5766c66150734ddca850facba10d6' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const item of items) {
  const ctx = await client.getStrategyContext(item.algoId);
  const r = await client.getBacktestResult(item.btId, ctx);
  const data = r?.data ?? r;
  const result = data?.result ?? {};
  const overallRet = result?.overallReturn?.value ?? [];
  console.log(item.name + ':');
  console.log('  raw last 3:', overallRet.slice(-3));
  console.log('  raw last:', overallRet[overallRet.length - 1]);
  console.log('  /100:', overallRet.length > 0 ? (overallRet[overallRet.length - 1] / 100).toFixed(4) : 'N/A');
  console.log('  direct (no /100):', overallRet.length > 0 ? overallRet[overallRet.length - 1].toFixed(2) + '%' : 'N/A');
  console.log('');
  await new Promise(r => setTimeout(r, 2000));
}
