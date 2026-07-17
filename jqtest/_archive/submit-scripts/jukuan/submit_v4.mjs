#!/usr/bin/env node
// Submit v4 fixes for all 7 strategies
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 7 v4 fixed strategies
const TARGETS = [
  'jukuan_sw6_vp_sector',
  'jukuan_wq_three_factors',
  'jukuan_csi1000_lowvol_stable',
  'jukuan_best_v4_12factors',
  'jukuan_v7_close_amount_neut',
  'jukuan_b_group_fundamental',
  'jukuan_wq6_csi2000_k30',
];

const START_TIME = '2026-03-20';
const END_TIME = '2026-06-21';
const CAPITAL = '1000000';

async function submitOne(client, name, results) {
  const algo = ID_MAP[name];
  if (!algo) {
    console.log(`${name}: no algorithmId`);
    return;
  }
  const filepath = path.join(__dirname, algo.file);
  if (!fs.existsSync(filepath)) {
    console.log(`${name}: file missing ${filepath}`);
    return;
  }
  const code = fs.readFileSync(filepath, 'utf8');
  try {
    const ctx = await client.getStrategyContext(algo.algorithmId);
    const r = await client.runBacktest(algo.algorithmId, code, {
      startTime: START_TIME,
      endTime: END_TIME,
      baseCapital: CAPITAL,
      frequency: 'day',
    }, ctx);
    const backtestId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`${name}: SUBMITTED backtestId=${backtestId}`);
    results.push({
      name,
      file: algo.file,
      algorithmId: algo.algorithmId,
      backtestId,
      submittedAt: new Date().toISOString(),
      startTime: START_TIME,
      endTime: END_TIME,
      capital: CAPITAL,
    });
  } catch (e) {
    console.log(`${name}: ERROR ${e.message}`);
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  for (const name of TARGETS) {
    await submitOne(client, name, results);
    await sleep(10000);  // 10s between submissions (JQ limit: 2 parallel)
  }
  const OUT = path.join(__dirname, '.v4_submitted.json');
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`\nSaved ${results.length} submissions to ${OUT}`);
}
main().catch(e => { console.error(e); process.exit(1); });
