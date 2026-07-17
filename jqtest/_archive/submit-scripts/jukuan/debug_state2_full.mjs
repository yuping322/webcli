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
  // Check sw6 (state=2 with data)
  const item = { name: 'jukuan_sw6_vp_sector', backtestId: '06c70eed27d759f137fc887370d4c02a' };
  const algo = ID_MAP[item.name];
  const ctx = await client.getStrategyContext(algo.algorithmId);
  const r = await client.getBacktestResult(item.backtestId, ctx);
  const x = r?.data?.result || {};
  const ov = x.overallReturn || {};
  const bm = x.benchmark || {};
  console.log('state:', r?.data?.state);
  console.log('overallReturn.time.length:', ov.time?.length);
  console.log('overallReturn.value:', ov.value);
  console.log('benchmark.value:', bm.value);
  console.log('count:', x.count);
}
main().catch(e => { console.error(e); process.exit(1); });
