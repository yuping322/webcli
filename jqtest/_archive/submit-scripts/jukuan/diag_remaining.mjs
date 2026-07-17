#!/usr/bin/env node
// Fetch full logs for wq_three, v7, and 5 still-broken
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const targets = ['jukuan_wq_three_factors', 'jukuan_v7_close_amount_neut', 'jukuan_b_group_fundamental', 'jukuan_wq6_csi2000_k30'];
  for (const name of targets) {
    const item = SUBMITTED.find(s => s.name === name);
    if (!item?.backtestId) { console.log(`${name}: no backtestId`); continue; }
    try {
      const algo = ID_MAP[name];
      const ctx = await client.getStrategyContext(algo.algorithmId);
      // Get full log
      const log = await client.getLog(item.backtestId, 0);
      const arr = log?.data?.logArr || [];
      console.log(`\n========== ${name} (${arr.length} lines) ==========`);
      // Show last 15 lines
      for (const line of arr.slice(-15)) console.log('  ' + line.slice(0, 300));
    } catch (e) { console.log(`${name}: ${e.message.slice(0, 200)}`); }
    await sleep(800);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
