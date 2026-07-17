#!/usr/bin/env node
// Fetch deeper data for state=3 strategies
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v2_submitted.json'), 'utf8'));
const FIXED = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.state3_deep.json');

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
      console.log(`\n=== ${item.name} ===`);
      console.log(`buy type:`, typeof rd.orders?.buy, Array.isArray(rd.orders?.buy));
      console.log(`buy keys:`, rd.orders?.buy && Object.keys(rd.orders.buy));
      // Print sample buy data structure
      const buy = rd.orders?.buy;
      if (buy && typeof buy === 'object' && !Array.isArray(buy)) {
        for (const k of Object.keys(buy)) {
          const v = buy[k];
          console.log(`  buy.${k}:`, Array.isArray(v) ? `array(${v.length})` : typeof v, Array.isArray(v) ? v.slice(0, 3) : '');
        }
      }
      // Also check overallReturn
      console.log(`overallReturn.value type:`, typeof rd.overallReturn?.value, Array.isArray(rd.overallReturn?.value));
      if (Array.isArray(rd.overallReturn?.value) && rd.overallReturn.value.length > 0) {
        console.log(`overallReturn sample:`, rd.overallReturn.value.slice(0, 5), '...', rd.overallReturn.value.slice(-5));
      }
    } catch (e) {
      console.log(`${item.name}: ERROR ${e.message}`);
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
