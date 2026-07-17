#!/usr/bin/env node
// Poll all v2 backtests until state=2 (done) or timeout
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const SUB_FILE = path.join(ROOT, '.diag_v2_submitted.json');
const OUT_FILE = path.join(ROOT, '.diag_v2_poll.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const sub = JSON.parse(fs.readFileSync(SUB_FILE, 'utf8'));
  const maxWaitMs = 7 * 60 * 1000;
  const startMs = Date.now();
  let results = {};
  try { results = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')); } catch {}
  
  while (Date.now() - startMs < maxWaitMs) {
    let allDone = true;
    for (const r of sub) {
      if (!r.backtestId) continue;
      if (results[r.name]?.state === '2') continue;
      try {
        const algo = r.algorithmId;
        const ctx = await client.getStrategyContext(algo);
        const x = await client.getBacktestResult(r.backtestId, ctx);
        const d = x?.data || {};
        const state = String(d.state || '');
        const rd = d.result || {};
        const ov = rd.overallReturn?.value || [];
        const last = ov[ov.length - 1] || 0;
        const buyCount = rd.orders?.buy?.value?.length || 0;
        const sellCount = rd.orders?.sell?.value?.length || 0;
        const ddArr = rd.maxDD?.value || [];
        const maxDD = ddArr.length ? Math.min(...ddArr) : null;
        const annual = rd.annualizedReturn?.value || null;
        const arLast = annual && Array.isArray(annual) ? annual[annual.length - 1] : null;
        const sharpe = rd.sharpe?.value ?? null;
        results[r.name] = { backtestId: r.backtestId, state, ovLast: last, buyCount, sellCount, maxDD, arLast, sharpe };
        console.log(`${r.name}: state=${state} ov=${last.toFixed(2)}% maxDD=${maxDD?.toFixed?.(2)} ar=${arLast?.toFixed?.(2)} bt=${r.backtestId.substring(0,12)}`);
        if (state !== '2') allDone = false;
      } catch (e) {
        console.log(`${r.name}: error ${String(e).substring(0,80)}`);
        allDone = false;
      }
    }
    fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
    if (allDone && sub.every(r => !r.backtestId || results[r.name]?.state === '2')) break;
    console.log('--- wait 30s ---');
    await sleep(30000);
  }
  console.log('Done');
}
main().catch(e => { console.error('FATAL:', e); process.exit(1); });
