#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const IDS = JSON.parse(fs.readFileSync('.algorithm_ids.json', 'utf8'));

// Submit just alpha_zoo first to verify fix
const t = { name: 'jukuan_alpha_zoo_top3_csi1000', file: 'alpha_zoo_top3_csi1000_v3.py' };
const algo = IDS[t.name];
const code = fs.readFileSync(t.file, 'utf8');

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctx = await client.getStrategyContext(algo.algorithmId);
await client.saveStrategy(algo.algorithmId, t.name, code, { ...ctx, name: t.name });
console.log('saved');
const build = await client.runBacktest(algo.algorithmId, code, 
  { startTime:'2026-03-20', endTime:'2026-06-21', baseCapital:'1000000', frequency:'day' }, 
  { ...ctx, name: t.name });
console.log('submitted', build.backtestId);
