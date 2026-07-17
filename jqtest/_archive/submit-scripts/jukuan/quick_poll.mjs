#!/usr/bin/env node
// Quick poll: only check state=2 with non-zero return for each algorithm
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

const TARGETS = [
  'jukuan_sw6_vp_sector', 'jukuan_wq_three_factors', 'jukuan_csi1000_lowvol_stable',
  'jukuan_best_v4_12factors', 'jukuan_v7_close_amount_neut', 'jukuan_b_group_fundamental',
  'jukuan_wq6_csi2000_k30', 'jukuan_hs300_orthogonal', 'jukuan_month_end_effect', 'jukuan_mom_lowvol_csi500',
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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
    return { name, backtestId: btId, state, count: ov.length, ovLast: last, buyCount, sellCount };
  } catch (e) {
    return { name, backtestId: btId, error: e.message };
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  
  // For each algorithm, fetch the page to find backtestIds, then check them
  const allBtIds = {};
  for (const src of ['.v4_submitted.json', '.v3_submitted.json', '.v2_submitted.json', '.fixed_submitted.json', '.rerun_results.json']) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(__dirname, src), 'utf8'));
      for (const item of d) {
        if (!item.backtestId) continue;
        if (!allBtIds[item.name]) allBtIds[item.name] = new Set();
        allBtIds[item.name].add(item.backtestId);
      }
    } catch {}
  }
  
  // Get fresh cookies and fetch page IDs
  const session = await ensureJoinQuantSession({ headed: false, headless: true });
  const cookieStr = session.cookies ? Object.entries(session.cookies).map(([k,v]) => `${k}=${v}`).join('; ') : '';
  
  for (const name of TARGETS) {
    const algo = ID_MAP[name];
    if (!algo) continue;
    try {
      const r = await fetch(`https://www.joinquant.com/algorithm/backtest/?algorithmId=${algo.algorithmId}`, {
        headers: { 'Cookie': cookieStr }
      });
      const text = await r.text();
      const pageIds = text.match(/[a-f0-9]{32}/g) || [];
      if (!allBtIds[name]) allBtIds[name] = new Set();
      pageIds.forEach(id => allBtIds[name].add(id));
    } catch {}
    await sleep(1000);
  }
  
  // Now check each backtestId, find best (state=2 with non-zero ov OR non-zero buy)
  const results = {};
  for (const name of TARGETS) {
    const ids = Array.from(allBtIds[name] || []);
    let best = null;
    for (const btId of ids) {
      const r = await checkOne(client, name, btId);
      if (r.error) continue;
      if (r.state !== '2' && r.state !== '3') continue;
      // Prefer state=2 with non-zero ov, or non-zero buy count
      const cur = best;
      const cand = r;
      if (!cur) {
        best = cand;
      } else if (cur.ovLast === 0 && cand.ovLast !== 0) {
        best = cand;
      } else if (cur.state !== '2' && cand.state === '2') {
        best = cand;
      } else if (cur.ovLast === cand.ovLast && cur.buyCount < cand.buyCount) {
        best = cand;
      }
    }
    if (best) {
      results[name] = best;
      const sign = best.ovLast >= 0 ? '+' : '';
      console.log(`${name}: state=${best.state} ov=${sign}${best.ovLast.toFixed(2)}% buy=${best.buyCount} sell=${best.sellCount} btId=${best.backtestId.substring(0,12)}`);
    } else {
      console.log(`${name}: no result`);
    }
  }
  fs.writeFileSync(path.join(__dirname, '.quick_results.json'), JSON.stringify(results, null, 2));
}
main().catch(e => { console.error(e); process.exit(1); });
