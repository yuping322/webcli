#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  // Test with one strategy that already has v3 done
  const name = 'jukuan_hs300_orthogonal';
  const algo = ID_MAP[name];
  const filepath = path.join(__dirname, algo.file);
  const code = fs.readFileSync(filepath, 'utf8');
  const ctx = await client.getStrategyContext(algo.algorithmId);
  console.log('Testing hs300 - checking what runBacktest returns');
  try {
    const r = await client.runBacktest(algo.algorithmId, code, {
      startTime: '2026-03-20',
      endTime: '2026-06-21',
      baseCapital: '1000000',
      frequency: 'day',
    }, ctx);
    console.log('Full response:', JSON.stringify(r, null, 2));
  } catch (e) {
    console.log('Error:', e.message);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
