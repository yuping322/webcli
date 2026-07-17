#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const ID_MAP = JSON.parse(fs.readFileSync(`${DIR}/.algorithm_ids.json`, 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const args = process.argv.slice(2);
const targetIdx = args.indexOf('--targets');
const TARGETS = targetIdx >= 0 ? args[targetIdx + 1].split(',') : [];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];
for (const name of TARGETS) {
  const algo = ID_MAP.find(x => x.name === name);
  if (!algo) { console.log(name, 'no algo'); continue; }
  const code = fs.readFileSync(path.join(DIR, algo.file), 'utf8');
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.runBacktest(algo.algorithmId, code, {
      startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
    }, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`${name}: SUBMITTED btId=${btId}`);
    results.push({ name, file: algo.file, algorithmId: algo.algorithmId, backtestId: btId, submittedAt: new Date().toISOString() });
  } catch (e) {
    console.log(`${name}: ERROR ${e.message}`);
    results.push({ name, file: algo.file, algorithmId: algo.algorithmId, error: e.message });
  }
  await sleep(15000);
}
const out = `${DIR}/.submitted_fixed.json`;
fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log(`Saved to ${out}`);
