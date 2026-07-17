#!/usr/bin/env node
// Fetch orders for state=3 strategies
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v2_submitted.json'), 'utf8'));
const FIXED = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.state3_orders.json');

const ALL = [...V2, ...FIXED.filter(f => !V2.find(v => v.name === f.name))];
const TARGET = ['jukuan_wq_three_factors', 'jukuan_v7_close_amount_neut', 'jukuan_b_group_fundamental', 'jukuan_csi1000_lowvol_stable'];

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  for (const item of ALL) {
    if (!TARGET.includes(item.name)) continue;
    const algo = ID_MAP[item.name];
    if (!algo || !item.backtestId) continue;
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getBacktestResult(item.backtestId, ctx);
      const rd = r?.data?.result || {};
      const ov = rd.overallReturn?.value || [];
      const last = ov[ov.length-1] || 0;
      console.log(`${item.name}: state=${r?.data?.state} ovLast=${last.toFixed(2)}% buy=${rd.orders?.buy?.length || 0} sell=${rd.orders?.sell?.length || 0}`);
      // Sample 5 buy orders
      if (rd.orders?.buy?.length > 0) {
        console.log(`  buy sample:`, JSON.stringify(rd.orders.buy.slice(0, 3)).substring(0, 500));
      }
      results.push({
        name: item.name,
        backtestId: item.backtestId,
        state: r?.data?.state,
        ovLast: last,
        buyCount: rd.orders?.buy?.length || 0,
        sellCount: rd.orders?.sell?.length || 0,
        buySample: rd.orders?.buy?.slice(0, 3) || [],
      });
    } catch (e) {
      console.log(`${item.name}: ERROR ${e.message}`);
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`\nSaved to ${OUT}`);
}
main().catch(e => { console.error(e); process.exit(1); });
