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
  const items = [
    { name: 'jukuan_wq_three_factors', backtestId: '562217bed4802be8fafd9bd44e337f92' },
    { name: 'jukuan_v7_close_amount_neut', backtestId: '553ce3a626e85f33da07df6ded0f74a1' },
    { name: 'jukuan_b_group_fundamental', backtestId: 'f9062ca603ef504a8771989980bc5515' },
    { name: 'jukuan_csi1000_lowvol_stable', backtestId: 'efdb4064085ace6f4b2f958f9d0430d1' },
  ];
  for (const item of items) {
    const algo = ID_MAP[item.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    // Get log
    const log = await client.getLog(item.backtestId, 0);
    const arr = log?.data?.arr || [];
    const total = log?.data?.total || 0;
    const state = log?.data?.state;
    console.log(`\n=== ${item.name} ===`);
    console.log(`state=${state} total=${total} returned=${arr.length}`);
    // Show last 5 log lines
    if (arr.length > 0) {
      const last5 = arr.slice(-5);
      for (const line of last5) console.log(`  ${line.slice(0, 200)}`);
    }
    // Also get result
    const r = await client.getBacktestResult(item.backtestId, ctx);
    const x = r?.data?.result || {};
    const ov = x.overallReturn?.value || [];
    const bm = x.benchmark?.value || [];
    console.log(`  result: state=${r?.data?.state} count=${ov.length} ovLast=${ov[ov.length-1]||0} bmLast=${bm[bm.length-1]||0}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
