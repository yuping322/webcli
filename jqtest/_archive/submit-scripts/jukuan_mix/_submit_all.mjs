#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ID_MAP = JSON.parse(fs.readFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix/.algorithm_ids.json', 'utf8'));
const DIR = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const ALL = ID_MAP.map(x => x.name);
const out = `${DIR}/.submitted_all.json`;
const results = [];

for (const name of ALL) {
  const algo = ID_MAP.find(x => x.name === name);
  const code = fs.readFileSync(path.join(DIR, algo.file), 'utf8');
  process.stderr.write(`[submit] ${name} ... `);
  let success = false;
  for (let attempt = 1; attempt <= 3 && !success; attempt++) {
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.runBacktest(algo.algorithmId, code, {
        startTime: '2026-03-20', endTime: '2026-06-21', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log(`OK btId=${btId}`);
      results.push({ name, file: algo.file, algorithmId: algo.algorithmId, backtestId: btId, submittedAt: new Date().toISOString() });
      success = true;
    } catch (e) {
      process.stderr.write(`\n  retry ${attempt}/3: ${e.message} ... `);
      await sleep(8000);
    }
  }
  if (!success) {
    results.push({ name, file: algo.file, algorithmId: algo.algorithmId, error: 'fetch failed after 3 retries' });
    process.stderr.write(`FAIL\n`);
  }
  await sleep(15000);
}
fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log(`\nSaved to ${out}`);
