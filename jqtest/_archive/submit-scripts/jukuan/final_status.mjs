#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const RERUN = JSON.parse(fs.readFileSync(path.join(__dirname, '.rerun_results.json'), 'utf8'));
const HISTORICAL = JSON.parse(fs.readFileSync(path.join(__dirname, '.historical_results.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = Object.keys(ID_MAP);

async function checkOne(client, name, btId) {
  const algo = ID_MAP[name];
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getBacktestResult(btId, ctx);
    const rd = r?.data?.result || {};
    const state = String(r?.data?.state || '');
    const ov = rd.overallReturn?.value || [];
    const last = ov[ov.length-1] || 0;
    const buyCount = rd.orders?.buy?.value?.length || 0;
    const sellCount = rd.orders?.sell?.value?.length || 0;
    return { state, count: ov.length, ovLast: last, buyCount, sellCount };
  } catch (e) {
    return null;
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const session = await ensureJoinQuantSession({ headed: false, headless: true });
  const cookieStr = session.cookies ? Object.entries(session.cookies).map(([k,v]) => `${k}=${v}`).join('; ') : '';
  
  // Build candidate btIds for each algorithm
  const candidates = {};
  for (const src of ['.v4_submitted.json', '.v3_submitted.json', '.v2_submitted.json', '.fixed_submitted.json', '.rerun_results.json']) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(__dirname, src), 'utf8'));
      for (const item of d) {
        if (!item.backtestId) continue;
        if (!candidates[item.name]) candidates[item.name] = new Set();
        candidates[item.name].add(item.backtestId);
      }
    } catch {}
  }
  // Fetch page IDs
  for (const name of TARGETS) {
    const algo = ID_MAP[name];
    try {
      const r = await fetch(`https://www.joinquant.com/algorithm/backtest/?algorithmId=${algo.algorithmId}`, {
        headers: { 'Cookie': cookieStr }
      });
      const text = await r.text();
      const ids = text.match(/[a-f0-9]{32}/g) || [];
      if (!candidates[name]) candidates[name] = new Set();
      ids.forEach(id => candidates[name].add(id));
    } catch {}
  }
  
  console.log('=== STRATEGY RESULTS ===');
  for (const name of TARGETS) {
    const ids = Array.from(candidates[name] || []);
    let best = null;
    for (const btId of ids) {
      const r = await checkOne(client, name, btId);
      if (!r) continue;
      // Prefer state=2 with non-zero ov, then state=2 with non-zero trades
      if (!best || 
          (best.ovLast === 0 && r.ovLast !== 0) ||
          (best.state !== '2' && r.state === '2' && r.ovLast === best.ovLast) ||
          (best.state === r.state && best.ovLast === r.ovLast && best.buyCount < r.buyCount)) {
        best = { ...r, backtestId: btId };
      }
    }
    if (best) {
      const sign = best.ovLast >= 0 ? '+' : '';
      console.log(`${name.replace('jukuan_','').padEnd(30)} state=${best.state} ov=${sign}${best.ovLast.toFixed(2)}% buy=${best.buyCount} sell=${best.sellCount} btId=${best.backtestId.substring(0,12)}`);
    } else {
      console.log(`${name.replace('jukuan_','').padEnd(30)} no result`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
