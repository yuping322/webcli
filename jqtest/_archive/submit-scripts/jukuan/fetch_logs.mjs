#!/usr/bin/env node
// Fetch error logs from all failed backtests
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const RESULTS_FILE = path.join(ROOT, '.rerun_results.json');
const LOGS_FILE = path.join(ROOT, '.error_logs.json');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  const results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const logs = {};
  for (const r of results) {
    if (r.status !== 'done') continue;
    try {
      const ctx = await client.getStrategyContext(r.algorithmId);
      const log = await client.getLog(r.backtestId, 0);
      logs[r.name] = { backtestId: r.backtestId, log };
      console.log(`\n=== ${r.name} ===`);
      console.log(JSON.stringify(log, null, 2).slice(0, 5000));
    } catch (e) {
      logs[r.name] = { error: e.message };
      console.log(`\n=== ${r.name} (ERROR) ===\n${e.message}`);
    }
    await sleep(1000);
  }
  fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
  console.log(`\nLogs saved to ${LOGS_FILE}`);
}
main().catch(e => { console.error(e); process.exit(1); });
