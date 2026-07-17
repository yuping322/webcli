#!/usr/bin/env node
// Poll all latest backtests for each algorithm
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const OUT = path.join(__dirname, '.latest_results.json');

function isTerminal(s) { return s === '2' || s === '3' || s === '4' || s === '5'; }

async function pollLatest(client, name, results) {
  const algo = ID_MAP[name];
  if (!algo) return;
  
  // Get all backtestIds for this algorithm from known sources + fetch
  const knownIds = new Set();
  for (const src of ['.v4_submitted.json', '.v3_submitted.json', '.v2_submitted.json', '.fixed_submitted.json', '.rerun_results.json']) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(__dirname, src), 'utf8'));
      for (const item of d) {
        if (item.name === name && item.backtestId) knownIds.add(item.backtestId);
      }
    } catch {}
  }
  
  // Try fetching from the algorithm page
  try {
    const url = `https://www.joinquant.com/algorithm/backtest/?algorithmId=${algo.algorithmId}`;
    const session = await ensureJoinQuantSession({ headed: false, headless: true });
    const r = await fetch(url, {
      headers: {
        'Cookie': session.cookies ? Object.entries(session.cookies).map(([k,v]) => `${k}=${v}`).join('; ') : ''
      }
    });
    const text = await r.text();
    const ids = text.match(/[a-f0-9]{32}/g) || [];
    ids.forEach(id => knownIds.add(id));
  } catch (e) {}
  
  console.log(`${name}: ${knownIds.size} candidate btIds`);
  
  // Poll each backtestId, find the most recent completed one
  let best = null;
  for (const btId of knownIds) {
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getBacktestResult(btId, ctx);
      const state = String(r?.data?.state || '');
      if (isTerminal(state)) {
        const rd = r?.data?.result || {};
        const ov = rd.overallReturn?.value || [];
        const nz = ov.filter(v => v !== 0).length;
        const last = ov[ov.length-1] || 0;
        const buyCount = rd.orders?.buy?.value?.length || 0;
        const sellCount = rd.orders?.sell?.value?.length || 0;
        const cand = { name, backtestId: btId, state, count: ov.length, ovNonZero: nz, ovLast: last, buyCount, sellCount };
        // Prefer state=2 with non-zero return, then any state=2
        if (!best || 
            (cand.state === '2' && (best.state !== '2' || cand.ovNonZero > best.ovNonZero)) ||
            (cand.state === best.state && cand.ovNonZero > best.ovNonZero)) {
          best = cand;
        }
      } else {
        console.log(`  ${btId.substring(0,12)}... state=${state} (not terminal)`);
      }
    } catch (e) {
      console.log(`  ${btId.substring(0,12)}... ERROR ${e.message}`);
    }
  }
  if (best) {
    const sign = best.ovLast >= 0 ? '+' : '';
    console.log(`${name}: BEST state=${best.state} ov=${sign}${best.ovLast.toFixed(2)}% trades=${best.buyCount}/${best.sellCount} btId=${best.backtestId.substring(0,12)}`);
    const j = results.findIndex(x => x.name === name);
    if (j >= 0) results[j] = best; else results.push(best);
  } else {
    console.log(`${name}: no terminal backtest found`);
  }
}

async function main() {
  const session = await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  if (fs.existsSync(OUT)) {
    try { results = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  }
  for (const name of Object.keys(ID_MAP)) {
    await pollLatest(client, name, results);
    await sleep(2000);
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`\n=== FINAL ===`);
  for (const r of results) {
    const sign = (r.ovLast || 0) >= 0 ? '+' : '';
    console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} state=${r.state} ov=${sign}${(r.ovLast||0).toFixed(2)}% trades=${r.buyCount||0}/${r.sellCount||0}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
