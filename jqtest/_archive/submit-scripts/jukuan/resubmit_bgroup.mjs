#!/usr/bin/env node
// Re-submit only the b_group_fundamental strategy
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const SUBMITTED = JSON.parse(fs.readFileSync(path.join(ROOT, '.rerun_submitted.json'), 'utf8'));
const OUT_FILE = path.join(ROOT, '.rerun_submitted.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const algo = ID_MAP['jukuan_b_group_fundamental'];
  const file = 'b_group_fundamental.py';
  const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
  // Replace the b_group entry in SUBMITTED
  const idx = SUBMITTED.findIndex(s => s.name === 'jukuan_b_group_fundamental');
  const rec = { name: 'jukuan_b_group_fundamental', file, algorithmId: algo.algorithmId, startTime: '2026-03-20', endTime: '2026-06-21', capital: '1000000', submittedAt: new Date().toISOString() };
  for (let attempt = 1; attempt <= 12; attempt++) {
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      await client.saveStrategy(algo.algorithmId, rec.name, code, { ...ctx, name: rec.name });
      const build = await client.runBacktest(algo.algorithmId, code, { startTime: rec.startTime, endTime: rec.endTime, baseCapital: rec.capital, frequency: 'day' }, { ...ctx, name: rec.name });
      rec.backtestId = build.backtestId;
      console.log(`b_group submitted (attempt ${attempt}): ${build.backtestId}`);
      break;
    } catch (e) {
      console.log(`b_group attempt ${attempt} failed: ${e.message.slice(0, 100)}`);
      await sleep(30000);
    }
  }
  if (idx >= 0) SUBMITTED[idx] = rec; else SUBMITTED.push(rec);
  fs.writeFileSync(OUT_FILE, JSON.stringify(SUBMITTED, null, 2), 'utf8');
  console.log(`b_group final backtestId: ${rec.backtestId || 'NONE'}`);
}
main().catch(e => { console.error(e); process.exit(1); });
