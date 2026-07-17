#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

const LATEST = JSON.parse(fs.readFileSync(path.join(__dirname, '.latest_results.json'), 'utf8'));

async function checkBt(client, name, btId) {
  const algo = ID_MAP[name];
  const ctx = await client.getStrategyContext(algo.algorithmId);
  const r = await client.getBacktestResult(btId, ctx);
  const rd = r?.data?.result || {};
  const state = r?.data?.state || '?';
  const ov = rd.overallReturn?.value || [];
  const last = ov[ov.length-1] || 0;
  const buyCount = rd.orders?.buy?.value?.length || 0;
  const sellCount = rd.orders?.sell?.value?.length || 0;
  const logCount = (rd.log || []).length;
  // Check actual positions in trades
  const trades = rd.trades || [];
  const positions = rd.positions || [];
  console.log(`${name}: state=${state} ov=${last.toFixed(2)}% buy=${buyCount} sell=${sellCount} log=${logCount} trades=${trades.length} positions=${positions.length}`);
  // Sample log
  if (logCount > 0) {
    const last5 = (rd.log || []).slice(-5);
    for (const l of last5) {
      const s = String(l).substring(0, 200);
      console.log(`  log: ${s}`);
    }
  }
  // Check trades sample
  if (trades.length > 0) {
    console.log(`  trade sample:`, JSON.stringify(trades.slice(0, 3)).substring(0, 500));
  }
  // Check positions sample
  if (positions.length > 0) {
    console.log(`  position sample:`, JSON.stringify(positions.slice(0, 3)).substring(0, 500));
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  // Check the NEW v4 bts that have trades
  const toCheck = LATEST.filter(r => r.buyCount > 0 && r.state === '2');
  for (const r of toCheck) {
    await checkBt(client, r.name, r.backtestId);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
