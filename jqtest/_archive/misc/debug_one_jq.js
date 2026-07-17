#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const root = process.cwd();
const ids = JSON.parse(fs.readFileSync(path.join(root, '.algorithm_ids.json'), 'utf8'));
const name = process.argv[2] || 'jukuan_month_end_effect';
const file = ids[name].file;
const id = ids[name].algorithmId;
const code = fs.readFileSync(path.join(root, file), 'utf8');
await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const context = await client.getStrategyContext(id);
console.log('context', context);
const saved = await client.saveStrategy(id, name, code, { ...context, name });
console.log('save', saved);
for (const [startTime, endTime] of [['2025-01-01','2025-02-01'], ['2024-01-01','2024-12-31'], ['2020-01-01','2025-12-31']]) {
  try {
    const build = await client.runBacktest(id, code, { startTime, endTime, baseCapital: '1000000', frequency: 'day' }, { ...context, name });
    console.log('build', startTime, endTime, build);
  } catch (error) {
    console.log('build_error', startTime, endTime, error.message);
  }
}
