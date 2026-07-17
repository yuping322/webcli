import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const strategies = await client.listStrategies();
console.log(`Found ${strategies.length} strategies on JQ:`);
for (const s of strategies) {
  console.log(`  ${s.id}  ${s.name}`);
}
