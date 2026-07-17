#!/usr/bin/env node
// Fetch getLog for v2 backtests (state=3 strategies)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v2_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.v2_getlog.json');

// Strategy names that have state=3 issues
const STATE3_NAMES = [
  'jukuan_wq_three_factors',
  'jukuan_v7_close_amount_neut',
  'jukuan_b_group_fundamental',
  'jukuan_csi1000_lowvol_stable',
];

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  for (const item of V2) {
    if (!STATE3_NAMES.includes(item.name)) continue;
    const algo = ID_MAP[item.name];
    if (!algo) {
      console.log(`No algo for ${item.name}`);
      continue;
    }
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getLog(item.backtestId, ctx);
      const logs = r?.data?.logArr || [];
      console.log(`${item.name}: ${logs.length} log lines (state=${r?.data?.state})`);
      results.push({
        name: item.name,
        backtestId: item.backtestId,
        state: r?.data?.state,
        logs,
      });
    } catch (e) {
      console.log(`${item.name}: ERROR ${e.message}`);
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`\nSaved to ${OUT}`);
}
main().catch(e => { console.error(e); process.exit(1); });
