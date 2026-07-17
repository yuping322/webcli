import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

for (const [name, algoId, btId] of [
  ['csi1000', '08a7f3a9f36dc1bafbfed4600f870988', 'dbe3f5e06d5d3cbb3f8c527827ba8271'],
]) {
  const tx = await client.getTransactionInfo(btId);
  console.log(`${name} 交易明细 keys:`, Object.keys(tx || {}));
  console.log(`${name} data keys:`, Object.keys(tx?.data || {}));
  console.log(`${name} data sample:`, JSON.stringify(tx?.data, null, 2).substring(0, 800));
}
