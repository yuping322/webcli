#!/usr/bin/env node
// Re-submit 4 failing backtests with v2 fixes
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Strategies to re-submit (have v2 fixes in file)
const TO_SUBMIT = [
  { name: 'jukuan_sw6_vp_sector', file: 'sw6_vp_sector_strategy.py' },
  { name: 'jukuan_csi1000_lowvol_stable', file: 'csi1000_lowvol_stable.py' },
  { name: 'jukuan_best_v4_12factors', file: 'best_v4_12factors.py' },
  { name: 'jukuan_wq6_csi2000_k30', file: 'wq6_csi2000_k30.py' },
];

const START_TIME = '2026-03-20';
const END_TIME = '2026-06-21';
const CAPITAL = '1000000';
const OUT_FILE = path.join(ROOT, '.v2_submitted.json');

async function submitOne(client, item) {
  const algo = ID_MAP[item.name];
  if (!algo) {
    console.log(`${item.name}: NO ALGO ID`);
    return null;
  }
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const code = fs.readFileSync(path.join(ROOT, item.file), 'utf8');
    // Save strategy code
    await client.saveStrategy(algo.algorithmId, ctx.name || item.name, code, ctx);
    // Run backtest
    const data = await client.runBacktest(algo.algorithmId, code, {
      startTime: START_TIME,
      endTime: END_TIME,
      baseCapital: CAPITAL,
      frequency: 'day',
    }, ctx);
    const backtestId = data?.backtestId || data?.id || data;
    console.log(`${item.name}: SUBMITTED backtestId=${backtestId}`);
    return { name: item.name, file: item.file, algorithmId: algo.algorithmId,
             backtestId, submittedAt: new Date().toISOString(),
             startTime: START_TIME, endTime: END_TIME, capital: CAPITAL };
  } catch (e) {
    const msg = e.message || String(e);
    if (msg.includes('当前并行编译或回测数量最多2个')) {
      console.log(`${item.name}: CONCURRENCY LIMIT`);
      return { name: item.name, file: item.file, error: msg, retry: true };
    }
    console.log(`${item.name}: ERROR ${msg.slice(0, 200)}`);
    return { name: item.name, file: item.file, error: msg.slice(0, 500) };
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  if (fs.existsSync(OUT_FILE)) {
    try { results = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')); } catch {}
  }
  // Filter to only those not yet successfully submitted
  const todo = TO_SUBMIT.filter(item => 
    !results.find(r => r.name === item.name && r.backtestId && !r.error));
  console.log(`Re-submitting ${todo.length} strategies (one at a time)...`);
  for (const item of todo) {
    const rec = await submitOne(client, item);
    if (rec) {
      const idx = results.findIndex(r => r.name === item.name);
      if (idx >= 0) results[idx] = rec; else results.push(rec);
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
    }
    // Wait between submissions to avoid concurrency limit
    await sleep(30000);
  }
  console.log('\n=== Summary ===');
  for (const r of results.filter(x => TO_SUBMIT.find(t => t.name === x.name))) {
    if (r.backtestId) console.log(`  ${r.name}: backtestId=${r.backtestId}`);
    else console.log(`  ${r.name}: ${r.error?.slice(0, 80) || 'pending'}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
