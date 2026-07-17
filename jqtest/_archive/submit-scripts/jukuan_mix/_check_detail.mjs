import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const items = [
  { name: 'mix_high_return_csi1000', algoId: '45103edbed8e4c225f708a0b93477e74', btId: 'c4ac78abed0008245df902b36843cf8d' },
  { name: 'mix_north_smart_money_hs300', algoId: 'f5fba660c3d402856b1193e942b4fde5', btId: '575d4ce11e528ab913879672ce77d81f' },
  { name: 'mix_best_v4_12factors', algoId: '7f0b55f7e50d0137a8932b683249f602', btId: 'b5fa8a712a6c73033b1bf1f068875c3c' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const item of items) {
  process.stderr.write(item.name + '... ');
  const ctx = await client.getStrategyContext(item.algoId);
  const r = await client.getBacktestResult(item.btId, ctx);
  const data = r?.data ?? r;
  const result = data?.result ?? {};
  const overallRet = result?.overallReturn?.value ?? [];
  const dailyReturns = result?.dailyReturn?.value ?? [];
  const trades = result?.count ?? 0;
  const winRate = result?.winRate;
  const maxDrawdown = result?.maxDrawdown;
  
  console.log('\n' + item.name + ':');
  console.log('  state=' + data?.state + ' trades=' + trades + ' winRate=' + winRate);
  console.log('  overallReturn (last 3): ' + JSON.stringify(overallRet.slice(-3)));
  console.log('  maxDrawdown: ' + maxDrawdown);
  console.log('  dailyReturn count: ' + dailyReturns.length);
  if (dailyReturns.length > 0) {
    console.log('  dailyReturn (first 3 of non-zero):');
    let cnt = 0;
    for (let i = 0; i < dailyReturns.length && cnt < 3; i++) {
      if (dailyReturns[i] !== 0) {
        console.log('    [' + i + '] = ' + dailyReturns[i].toFixed(4) + '%');
        cnt++;
      }
    }
    // Sum of returns
    const sum = dailyReturns.reduce((a, b) => a + b, 0);
    console.log('  sum of dailyReturn: ' + sum.toFixed(2));
  }
  await new Promise(r => setTimeout(r, 2000));
}
