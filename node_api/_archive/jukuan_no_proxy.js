#!/usr/bin/env node
// Unset proxy
process.env.HTTPS_PROXY = '';
process.env.HTTP_PROXY = '';

import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');

async function main() {
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false });
  const client = new JoinQuantStrategyClient();

  for (const [name, entry] of Object.entries(mapping).slice(0, 2)) {
    const file = path.join(STRATEGY_DIR, entry.file);
    const code = fs.readFileSync(file, 'utf8');
    console.log(`\n=== ${name} ===`);
    
    const ctx = await client.getStrategyContext(entry.algorithmId);
    console.log(`token=${ctx.token?.slice(0, 20)}...`);
    
    await client.saveStrategy(entry.algorithmId, name, code, ctx);
    
    try {
      const build = await client.runBacktest(entry.algorithmId, code, {
        startTime: '2024-01-01',
        endTime: '2024-12-31',
        baseCapital: '1000000',
        frequency: 'day'
      }, ctx);
      console.log(`SUCCESS! backtestId=${build?.backtestId}`);
    } catch (e) {
      console.log(`ERROR: ${e.message.slice(0, 200)}`);
    }
  }
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
