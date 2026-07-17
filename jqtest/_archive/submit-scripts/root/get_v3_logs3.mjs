import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext('08a7f3a9f36dc1bafbfed4600f870988');
const log = await client.getLog('dbe3f5e06d5d3cbb3f8c527827ba8271', 0);
console.log('--- raw log keys ---');
console.log(Object.keys(log || {}));
console.log('--- log.data keys ---');
console.log(Object.keys(log?.data || {}));
console.log('--- log.data types ---');
for (const k of Object.keys(log?.data || {})) {
  console.log(`  ${k}: ${typeof log.data[k]} = ${String(log.data[k]).substring(0, 100)}`);
}
