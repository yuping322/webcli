#!/usr/bin/env node
// Fetch error logs for the 3 strategies that weren't in .rerun_results.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));
const LOGS_FILE = path.join(ROOT, '.error_logs.json');
const TARGETS = ['jukuan_wq_three_factors', 'jukuan_hs300_orthogonal', 'jukuan_v7_close_amount_neut'];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  const logs = fs.existsSync(LOGS_FILE) ? JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8')) : {};
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  for (const name of TARGETS) {
    const submitted = SUBMITTED.find(s => s.name === name);
    if (!submitted?.backtestId) { console.log(`skip ${name}: no backtestId`); continue; }
    const algo = ID_MAP[name];
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const log = await client.getLog(submitted.backtestId, 0);
      logs[name] = { backtestId: submitted.backtestId, log };
      console.log(`\n=== ${name} ===`);
      const arr = log?.data?.logArr || [];
      // print only WARNING/ERROR/选股为空/0只/0 stocks/有效股票不足/过滤后不足/composite
      for (const line of arr) {
        if (line.includes('WARNING') || line.includes('ERROR') || line.includes('有效股票') || line.includes('过滤后不足') || line.includes('0 只') || line.includes('0 stocks') || line.includes('composite') || line.includes('选股为空')) {
          console.log(line.slice(0, 300));
        }
      }
    } catch (e) {
      logs[name] = { error: e.message };
      console.log(`\n=== ${name} (ERROR) ===\n${e.message}`);
    }
    fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
    await sleep(1000);
  }
  console.log(`\nLogs saved to ${LOGS_FILE}`);
}
main().catch(e => { console.error(e); process.exit(1); });
