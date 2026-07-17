import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const items = OLD.filter(o => o.backtestId && ['jukuan_wq_three_factors', 'jukuan_v7_close_amount_neut', 'jukuan_b_group_fundamental'].includes(o.name));
  for (const item of items) {
    const algo = ID_MAP[item.name];
    if (!algo) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      // Try getBacktestResult with different offsets
      for (const offset of [0, 60, 120, 180]) {
        const r = await client.getBacktestResult(item.backtestId, ctx, offset);
        const x = r?.data?.result || {};
        const ov = x.overallReturn?.value || [];
        if (ov.length > 0) {
          console.log(`${item.name} offset=${offset}: count=${ov.length} last=${ov[ov.length-1]}`);
        }
      }
      // Try getTransactionInfo
      try {
        const tx = await client.getTransactionInfo(item.backtestId);
        const txData = tx?.data || tx;
        if (txData && (txData.buy || txData.sell)) {
          const buy = txData.buy || {};
          const sell = txData.sell || {};
          console.log(`${item.name} transactions: buy=${(buy.time||[]).length} sell=${(sell.time||[]).length}`);
        }
      } catch (e) {
        console.log(`${item.name} transactionInfo err: ${e.message.slice(0,80)}`);
      }
    } catch (e) {
      console.log(`${item.name}: ERR ${e.message.slice(0,80)}`);
    }
    await sleep(500);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
