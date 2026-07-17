#!/usr/bin/env node
// Poll all 7 submitted backtests and report current state
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  console.log('=== Current state of all submitted backtests ===\n');
  for (const item of SUBMITTED) {
    if (item.error) {
      console.log(`${item.name}: ERROR - ${item.error.slice(0, 100)}`);
      continue;
    }
    const algo = ID_MAP[item.name];
    if (!algo) {
      console.log(`${item.name}: NO ALGO ID`);
      continue;
    }
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getBacktestResult(item.backtestId, ctx);
      const state = String(r?.data?.state || '?');
      const x = r?.data?.result || {};
      const ov = x.overallReturn?.value || [];
      const bm = x.benchmark?.value || [];
      const last = ov[ov.length-1] || 0;
      const lastBm = bm[bm.length-1] || 0;
      const nz = ov.filter(v => v !== 0).length;
      console.log(`${item.name.padEnd(30)} state=${state} count=${ov.length} ovNZ=${nz} ovLast=${last.toFixed(2)}% bm=${lastBm.toFixed(2)}%`);
    } catch (e) {
      console.log(`${item.name}: ERR ${e.message.slice(0, 80)}`);
    }
    await sleep(500);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
