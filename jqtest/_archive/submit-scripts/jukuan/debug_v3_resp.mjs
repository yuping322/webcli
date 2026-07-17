#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V3 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v3_submitted.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  for (const item of V3) {
    const algo = ID_MAP[item.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getBacktestResult(item.backtestId, ctx);
    console.log(`\n=== ${item.name} ===`);
    console.log(`top-level keys:`, Object.keys(r || {}));
    console.log(`data keys:`, Object.keys(r?.data || {}));
    console.log(`result keys:`, Object.keys(r?.data?.result || {}));
    const rd = r?.data?.result || {};
    for (const k of Object.keys(rd)) {
      const v = rd[k];
      const len = Array.isArray(v) ? v.length : (typeof v === 'object' ? Object.keys(v).length : 1);
      console.log(`  result.${k}: ${Array.isArray(v) ? 'array' : typeof v} (len=${len})`);
    }
    // Print sample of full structure
    console.log(`Sample (truncated):`);
    console.log(JSON.stringify(rd, null, 2).substring(0, 3000));
    break; // just one
  }
}
main().catch(e => { console.error(e); process.exit(1); });
