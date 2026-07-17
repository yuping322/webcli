import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const SUB = JSON.parse(fs.readFileSync('.diag_1y_submitted.json', 'utf8'));
// Add the 2 retries
SUB.push({ name: 'v3_alpha_zoo_top3', backtestId: '3fc7997f34b054b4893960326ebda208', algorithmId: 'a5a01bc2d49eb955f01e901123392aab' });
SUB.push({ name: 'v3_final_alpha_v7', backtestId: '3f4e228904810f31d0f7e67ebfef1735', algorithmId: '663456cbbc4fd3059c4d6bdb9f84897a' });

const OUT = '.diag_1y_poll.json';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const MAX = 10 * 60 * 1000;
const start = Date.now();

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = {};

while (Date.now() - start < MAX) {
  let allDone = true;
  for (const r of SUB) {
    if (!r.backtestId || results[r.name]?.state === '2') continue;
    try {
      const ctx = await client.getStrategyContext(r.algorithmId);
      const x = await client.getBacktestResult(r.backtestId, ctx);
      const state = String(x?.data?.state || '');
      const ov = x?.data?.result?.overallReturn?.value || [];
      const last = ov.length > 0 ? ov[ov.length-1] : 0;
      let peak = -Infinity, maxDD = 0;
      for (const v of ov) { peak = Math.max(peak, v); maxDD = Math.min(maxDD, v - peak); }
      results[r.name] = { backtestId: r.backtestId, state, ovLast: last, maxDD };
      console.log(`${r.name.substring(0,30)}: st=${state} ov=${last}% dd=${maxDD}%`);
      fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
      if (state !== '2') allDone = false;
    } catch (e) {
      // can still be running
    }
  }
  if (allDone) break;
  console.log('--- 30s ---');
  await sleep(30000);
}
console.log('Done');
