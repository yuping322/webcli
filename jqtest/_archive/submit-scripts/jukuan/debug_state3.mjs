import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  // Check wq_three_factors (state=3)
  const item = { name: 'jukuan_wq_three_factors', backtestId: '562217bed4802be8fafd9bd44e337f92' };
  const algo = ID_MAP[item.name];
  const ctx = await client.getStrategyContext(algo.algorithmId);
  const r = await client.getBacktestResult(item.backtestId, ctx);
  console.log('=== Full response for wq_three_factors ===');
  console.log(JSON.stringify(r, null, 2).slice(0, 3000));
}
main().catch(e => { console.error(e); process.exit(1); });
