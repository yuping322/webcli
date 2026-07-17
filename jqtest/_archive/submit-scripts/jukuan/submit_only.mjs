#!/usr/bin/env node
// Submit all 8 fixed strategies quickly, save backtestIds, exit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const IDS_FILE = path.join(ROOT, '.algorithm_ids.json');
const OUT_FILE = path.join(ROOT, '.rerun_submitted.json');

const nameToFile = {
  'jukuan_sw6_vp_sector': 'sw6_vp_sector_strategy.py',
  'jukuan_wq_three_factors': 'wq_three_factors.py',
  'jukuan_csi1000_lowvol_stable': 'csi1000_lowvol_stable.py',
  'jukuan_best_v4_12factors': 'best_v4_12factors.py',
  'jukuan_hs300_orthogonal': 'hs300_orthogonal_factors.py',
  'jukuan_v7_close_amount_neut': 'v7_close_amount_neut.py',
  'jukuan_b_group_fundamental': 'b_group_fundamental.py',
  'jukuan_wq6_csi2000_k30': 'wq6_csi2000_k30.py',
};
const TARGETS = Object.keys(nameToFile);

const startTime = '2026-03-20';
const endTime = '2026-06-21';
const capital = '1000000';

async function main() {
  const idMap = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];
  for (const name of TARGETS) {
    const file = nameToFile[name];
    const algo = idMap[name];
    if (!algo) { console.log(`skip ${name}: no algorithmId`); continue; }
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const rec = { name, file, algorithmId: algo.algorithmId, startTime, endTime, capital, submittedAt: new Date().toISOString() };
    console.log(`\n== ${name} ==`);
    try {
      const context = await client.getStrategyContext(algo.algorithmId);
      console.log(`  context ok`);
      await client.saveStrategy(algo.algorithmId, name, code, { ...context, name });
      console.log(`  saved`);
      const build = await client.runBacktest(algo.algorithmId, code, { startTime, endTime, baseCapital: capital, frequency: 'day' }, { ...context, name });
      rec.backtestId = build.backtestId;
      console.log(`  submitted ${build.backtestId}`);
      results.push(rec);
    } catch (e) {
      rec.error = e.message;
      results.push(rec);
      console.log(`  ERROR: ${e.message}`);
    }
    fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2), 'utf8');
  }
  console.log(`\nDone. ${results.filter(r => r.backtestId).length}/${TARGETS.length} submitted.`);
}
main().catch(e => { console.error(e); process.exit(1); });
