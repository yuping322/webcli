// 查 buys=6 的真相 — 调取交易明细
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const [name, algoId, btId] of [
  ['csi1000', '08a7f3a9f36dc1bafbfed4600f870988', 'dbe3f5e06d5d3cbb3f8c527827ba8271'],
  ['hs300',   '6fa8c38de63ef0fcad77297f56ff950c', '307c1351936bfa523d60dac0ecc92f5b'],
]) {
  const tx = await client.getTransactionInfo(btId);
  const data = tx?.data;
  if (!data) { console.log(`${name}: empty`); continue; }
  // data 可能直接是数组,或者 data.transactions
  const txns = Array.isArray(data) ? data : (data.transactions || data);
  console.log(`--- ${name} 交易明细 (${txns.length} 笔) ---`);
  // 按时间排序
  const sorted = txns.slice().sort((a, b) => String(a.time || a.date).localeCompare(String(b.time || b.date)));
  for (let i = 0; i < Math.min(20, sorted.length); i++) {
    const t = sorted[i];
    console.log(`  ${t.time || t.date}  ${t.side || t.direction}  ${t.stock}  ${t.amount}股 @${t.price}`);
  }
  if (sorted.length > 20) console.log(`  ... 还有 ${sorted.length - 20} 笔`);
  // 统计买卖次数
  const buys = txns.filter(t => (t.side || t.direction || '').toString().toLowerCase().includes('buy'));
  const sells = txns.filter(t => (t.side || t.direction || '').toString().toLowerCase().includes('sell'));
  console.log(`  总: ${txns.length} 笔  买: ${buys.length}  卖: ${sells.length}`);
}
