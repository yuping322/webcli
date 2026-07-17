#!/usr/bin/env node
// Find and check the v4 backtests specifically
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

const TARGETS = [
  'jukuan_sw6_vp_sector',
  'jukuan_wq_three_factors',
  'jukuan_csi1000_lowvol_stable',
  'jukuan_best_v4_12factors',
  'jukuan_v7_close_amount_neut',
  'jukuan_b_group_fundamental',
  'jukuan_wq6_csi2000_k30',
];

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  for (const name of TARGETS) {
    const algo = ID_MAP[name];
    // Fetch the algorithm backtest page to find all backtests
    const url = `https://www.joinquant.com/algorithm/backtest/?algorithmId=${algo.algorithmId}`;
    let pageText = '';
    try {
      const session = await ensureJoinQuantSession({ headed: false, headless: true });
      const r = await fetch(url, {
        headers: {
          'Cookie': session.cookies ? Object.entries(session.cookies).map(([k,v]) => `${k}=${v}`).join('; ') : ''
        }
      });
      pageText = await r.text();
    } catch (e) {}
    
    // Extract backtestIds from page (32-char hex)
    const pageIds = [...new Set(pageText.match(/[a-f0-9]{32}/g) || [])];
    // Combine with known IDs
    const knownIds = new Set();
    for (const src of ['.v4_submitted.json', '.v3_submitted.json', '.v2_submitted.json', '.fixed_submitted.json']) {
      try {
        const d = JSON.parse(fs.readFileSync(path.join(__dirname, src), 'utf8'));
        for (const item of d) {
          if (item.name === name && item.backtestId) knownIds.add(item.backtestId);
        }
      } catch {}
    }
    pageIds.forEach(id => knownIds.add(id));
    
    let bestNew = null;
    for (const btId of knownIds) {
      try {
        const ctx = await client.getStrategyContext(algo.algorithmId);
        const r = await client.getBacktestResult(btId, ctx);
        const state = String(r?.data?.state || '');
        if (state === '2' || state === '3' || state === '4') {
          const rd = r?.data?.result || {};
          const ov = rd.overallReturn?.value || [];
          const last = ov[ov.length-1] || 0;
          const buyCount = rd.orders?.buy?.value?.length || 0;
          const sellCount = rd.orders?.sell?.value?.length || 0;
          if (!bestNew || (last !== 0 && bestNew.ovLast === 0)) {
            bestNew = { name, backtestId: btId, state, count: ov.length, ovLast: last, buyCount, sellCount };
          }
        }
      } catch (e) {}
    }
    if (bestNew) {
      const sign = bestNew.ovLast >= 0 ? '+' : '';
      console.log(`${name}: BEST state=${bestNew.state} ov=${sign}${bestNew.ovLast.toFixed(2)}% buy=${bestNew.buyCount} sell=${bestNew.sellCount} btId=${bestNew.backtestId.substring(0,12)}`);
    } else {
      console.log(`${name}: no terminal backtest found`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
