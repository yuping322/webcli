import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const [name, algoId, btId] of [
  ['csi1000', '08a7f3a9f36dc1bafbfed4600f870988', 'dbe3f5e06d5d3cbb3f8c527827ba8271'],
  ['hs300',   '6fa8c38de63ef0fcad77297f56ff950c', '307c1351936bfa523d60dac0ecc92f5b'],
]) {
  const tx = await client.getTransactionInfo(btId);
  const txns = tx?.data?.transaction || [];
  console.log(`--- ${name} ${txns.length} 笔 ---`);
  const buys = txns.filter(t => t.transaction === '买');
  const sells = txns.filter(t => t.transaction === '卖');
  console.log(`买 ${buys.length} 笔  卖 ${sells.length} 笔`);
  // 按日期分组
  const byDate = {};
  for (const t of txns) {
    byDate[t.date] = byDate[t.date] || {buy: 0, sell: 0, stocks: []};
    if (t.transaction === '买') { byDate[t.date].buy++; byDate[t.date].stocks.push(t.stock.split('(')[0]); }
    else { byDate[t.date].sell++; }
  }
  const dates = Object.keys(byDate).sort();
  for (const d of dates) {
    const b = byDate[d];
    console.log(`  ${d}: 买${b.buy} 卖${b.sell}  示例: ${b.stocks.slice(0,3).join(', ')}${b.stocks.length>3?'...':''}`);
  }
}
