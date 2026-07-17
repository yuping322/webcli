import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const SUB = JSON.parse(fs.readFileSync('.diag_v1_ab_submitted.json', 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = {};
const start = Date.now();
const MAX_WAIT = 7 * 60 * 1000;

while (Date.now() - start < MAX_WAIT) {
  let allDone = true;
  for (const r of SUB) {
    if (!r.backtestId || results[r.name]?.state === '2') continue;
    try {
      const ctx = await client.getStrategyContext(r.algorithmId);
      const x = await client.getBacktestResult(r.backtestId, ctx);
      const d = x?.data?.result || {};
      const state = String(x?.data?.state || '');
      const ov = d.overallReturn?.value || [];
      const last = ov.at(-1) || 0;
      // maxDD from ov curve
      let peak = -Infinity, maxDD = 0;
      for (const v of ov) { peak = Math.max(peak, v); maxDD = Math.min(maxDD, v - peak); }
      results[r.name] = { backtestId: r.backtestId, state, ovLast: last, maxDD, ov_curve: ov };
      console.log(`${r.name}: state=${state} ov=${last.toFixed(2)}% maxDD=${maxDD.toFixed(2)}%`);
      if (state !== '2') allDone = false;
    } catch (e) { console.log(`${r.name}: error ${e.message.substring(0,80)}`); allDone = false; }
  }
  fs.writeFileSync('.diag_v1_ab_poll.json', JSON.stringify(results, null, 2));
  if (allDone) break;
  console.log('--- wait 30s ---');
  await sleep(30000);
}
console.log('Done');
