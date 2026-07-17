#!/usr/bin/env node
// Get the rest of the hs300 log
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  for (const name of ['jukuan_hs300_orthogonal', 'jukuan_best_v4_12factors']) {
    const sub = SUBMITTED.find(s => s.name === name);
    if (!sub?.backtestId) continue;
    try {
      const algo = ID_MAP[name];
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const log = await client.getLog(sub.backtestId, 100);
      const arr = log?.data?.logArr || [];
      console.log(`\n=== ${name} offset=100 (${arr.length} lines) ===`);
      for (const line of arr) {
        if (line.includes('调仓') || line.includes('完成') || line.includes('持仓') || line.includes('Error') || line.includes('Exception') || line.includes('Traceback') || line.includes('WARNING')) {
          console.log(line.slice(0, 300));
        }
      }
    } catch (e) {
      console.log(`${name}: ${e.message}`);
    }
    await sleep(1000);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
