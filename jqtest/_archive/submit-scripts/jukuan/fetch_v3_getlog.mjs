#!/usr/bin/env node
// Fetch getLog for all v3 backtests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V3 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v3_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.v3_getlog.json');

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  for (const item of V3) {
    const algo = ID_MAP[item.name];
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getLog(item.backtestId, ctx);
    results.push({
      name: item.name,
      backtestId: item.backtestId,
      state: r?.data?.state,
      logs: r?.data?.logArr || [],
    });
    console.log(`${item.name}: ${(r?.data?.logArr || []).length} log lines`);
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`Saved to ${OUT}`);
}
main().catch(e => { console.error(e); process.exit(1); });
