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
    const rd = r?.data?.result || {};
    console.log(`\n=== ${item.name} ===`);
    console.log(`orders.buy length:`, rd.orders?.buy?.length || 0);
    console.log(`orders.sell length:`, rd.orders?.sell?.length || 0);
    if (rd.orders?.buy?.length > 0) {
      console.log(`buy sample:`, JSON.stringify(rd.orders.buy.slice(0,3)));
    }
    if (rd.orders?.sell?.length > 0) {
      console.log(`sell sample:`, JSON.stringify(rd.orders.sell.slice(0,3)));
    }
  }
}
main().catch(e => { console.error(e); process.exit(1); });
