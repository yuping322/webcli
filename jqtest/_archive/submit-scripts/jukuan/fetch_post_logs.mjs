#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));
const RESULTS = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_results.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const all = [...SUBMITTED];
  for (const item of all) {
    if (!item.backtestId) continue;
    const rec = RESULTS.find(r => r.name === item.name) || {};
    if (rec.ovNonZero > 0) {
      console.log(`\n=== ${item.name}: OK (ovLast=${rec.ovLast}%) ===`);
      continue;
    }
    if (rec.status === 'timeout') continue;
    try {
      const algo = (JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8')))[item.name];
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const log = await client.getLog(item.backtestId, 0);
      const arr = log?.data?.logArr || [];
      console.log(`\n=== ${item.name} (${arr.length} lines) ===`);
      // show init + 调仓 + any error
      for (const line of arr.slice(0, 5)) console.log('  ' + line.slice(0, 200));
      for (const line of arr.slice(-30)) console.log('  ' + line.slice(0, 200));
      // find ERROR/Traceback
      for (const line of arr) {
        if (line.includes('ERROR') || line.includes('Traceback') || line.includes('选股为空') || line.includes('composite scores: 0/') || line.includes('持仓 0') || line.includes('有效股票不足') || line.includes('过滤后不足')) {
          console.log('  >>> ' + line.slice(0, 300));
        }
      }
    } catch (e) {
      console.log(`\n=== ${item.name}: error fetching log: ${e.message} ===`);
    }
    await sleep(800);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
