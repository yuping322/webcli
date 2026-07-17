#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const SUB = JSON.parse(fs.readFileSync('.diag_v3_submitted.json', 'utf8'));
const OUT = '.diag_v3_poll.json';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = {};
const start = Date.now();
const MAX = 10 * 60 * 1000;

while (Date.now() - start < MAX) {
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
      let peak = -Infinity, maxDD = 0;
      for (const v of ov) { peak = Math.max(peak, v); maxDD = Math.min(maxDD, v - peak); }
      const buyCount = d.orders?.buy?.value?.length || 0;
      const sellCount = d.orders?.sell?.value?.length || 0;
      console.log(`${r.name.substring(20)}: st=${state} ov=${last.toFixed(2)}% dd=${maxDD.toFixed(2)}% b=${buyCount} s=${sellCount}`);
      if (state === '2' || state === '3') {
        results[r.name] = { backtestId: r.backtestId, state, ovLast: last, maxDD, buyCount, sellCount, ov };
        fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
      }
      if (state !== '2') allDone = false;
    } catch (e) {
      console.log(`${r.name.substring(20)}: err ${String(e).substring(0,80)}`);
      allDone = false;
    }
  }
  if (allDone) break;
  console.log('--- 30s ---');
  await sleep(30000);
}
console.log('Done');
