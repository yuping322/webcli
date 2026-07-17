#!/usr/bin/env node
// Get full traceback for hs300_orthogonal
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const sub = SUBMITTED.find(s => s.name === 'jukuan_hs300_orthogonal');
  const algo = ID_MAP['jukuan_hs300_orthogonal'];
  const ctx = await client.getStrategyContext(algo.algorithmId);
  const log = await client.getLog(sub.backtestId, 100);
  const arr = log?.data?.logArr || [];
  console.log(`=== hs300_orthogonal offset=100 (${arr.length} lines) ===`);
  for (const line of arr) {
    console.log(line);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
