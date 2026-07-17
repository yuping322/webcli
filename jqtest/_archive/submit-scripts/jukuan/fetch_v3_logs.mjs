#!/usr/bin/env node
// Fetch logs for v3 backtests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V3 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v3_submitted.json'), 'utf8'));
const OUT = path.join(__dirname, '.v3_logs.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function fetchOne(client, item) {
  const algo = ID_MAP[item.name];
  if (!algo) return null;
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.getBacktestResult(item.backtestId, ctx);
    const state = String(r?.data?.state || '');
    const rd = r.data.result || {};
    const logs = rd.log || [];
    const positions = rd.positions || [];
    const trades = rd.trades || [];
    const orders = rd.orders || [];
    return { name: item.name, backtestId: item.backtestId, state, logs, positions, trades, orders };
  } catch (e) {
    return { name: item.name, error: e.message };
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  for (const item of V3) {
    console.log(`Fetching ${item.name}...`);
    const r = await fetchOne(client, item);
    results.push(r);
    if (r.logs) {
      console.log(`  state=${r.state} logs=${r.logs.length} pos=${r.positions.length} trades=${r.trades.length}`);
      // Last 30 logs
      r.logs.slice(-30).forEach(l => console.log(`    > ${String(l).substring(0,200)}`));
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`\nSaved to ${OUT}`);
}
main().catch(e => { console.error(e); process.exit(1); });
