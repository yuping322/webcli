#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const STRATEGY_DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan';
const MAPPING_FILE = path.join(STRATEGY_DIR, '.algorithm_ids.json');

async function main() {
  const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  const entries = Object.entries(mapping);

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  for (const [name, entry] of entries) {
    const file = path.join(STRATEGY_DIR, entry.file);
    const code = fs.readFileSync(file, 'utf8');

    console.log(`\n=== ${name} ===`);
    
    const ctx = await client.getStrategyContext(entry.algorithmId);
    console.log(`context.token=${ctx.token?.slice(0, 20)}...`);
    
    const saved = await client.saveStrategy(entry.algorithmId, name, code, ctx);
    console.log(`save status=${saved.status}`);
    
    // Try with empty code first (already saved)
    try {
      const build = await client.runBacktest(entry.algorithmId, '', {
        startTime: '2024-01-01',
        endTime: '2025-12-31',
        baseCapital: '1000000',
        frequency: 'day'
      }, { ...ctx, name });
      console.log(`empty-code build: backtestId=${build.backtestId}`);
    } catch (e) {
      console.log(`empty-code error: ${e.message.slice(0, 200)}`);
    }

    // Try with code
    try {
      const build = await client.runBacktest(entry.algorithmId, code, {
        startTime: '2024-01-01',
        endTime: '2025-12-31',
        baseCapital: '1000000',
        frequency: 'day'
      }, { ...ctx, name });
      console.log(`with-code build: backtestId=${build.backtestId}`);
    } catch (e) {
      console.log(`with-code error: ${e.message.slice(0, 200)}`);
    }

    // Try with a trivial strategy
    const trivial = `def initialize(context):
    g.stocks = []
    run_daily(handle, time='14:50')

def handle(context):
    pass`;
    try {
      const build = await client.runBacktest(entry.algorithmId, trivial, {
        startTime: '2024-01-01',
        endTime: '2024-02-01',
        baseCapital: '1000000',
        frequency: 'day'
      }, { ...ctx, name });
      console.log(`trivial build: backtestId=${build.backtestId}`);
    } catch (e) {
      console.log(`trivial error: ${e.message.slice(0, 200)}`);
    }

    break; // just one
  }
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
