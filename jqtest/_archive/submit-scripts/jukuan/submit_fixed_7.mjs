#!/usr/bin/env node
// Submit the 7 fixed strategies (replacing the previously failing ones).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const ID_MAP = JSON.parse(fs.readFileSync(path.join(ROOT, '.algorithm_ids.json'), 'utf8'));
const OUT_FILE = path.join(ROOT, '.fixed_submitted.json');
const ORDER = [
  ['jukuan_sw6_vp_sector', 'sw6_vp_sector_strategy.py'],
  ['jukuan_wq_three_factors', 'wq_three_factors.py'],
  ['jukuan_csi1000_lowvol_stable', 'csi1000_lowvol_stable.py'],
  ['jukuan_best_v4_12factors', 'best_v4_12factors.py'],
  ['jukuan_v7_close_amount_neut', 'v7_close_amount_neut.py'],
  ['jukuan_b_group_fundamental', 'b_group_fundamental.py'],
  ['jukuan_wq6_csi2000_k30', 'wq6_csi2000_k30.py'],
];

const startTime = '2026-03-20';
const endTime = '2026-06-21';
const capital = '1000000';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];

  for (const [name, file] of ORDER) {
    const algorithmId = ID_MAP[name]?.algorithmId;
    if (!algorithmId) { console.error(`No algo id for ${name}`); continue; }
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    try {
      const ctx = await client.getStrategyContext(algorithmId);
      await client.saveStrategy(algorithmId, name, code, { ...ctx, name });
      const build = await client.runBacktest(algorithmId, code,
        { startTime, endTime, baseCapital: capital, frequency: 'day' },
        { ...ctx, name });
      const record = { name, file, algorithmId, startTime, endTime, capital,
                       submittedAt: new Date().toISOString(),
                       backtestId: build.backtestId };
      results.push(record);
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
      console.log(`✓ ${name} -> ${build.backtestId}`);
      await sleep(3000);
    } catch (e) {
      console.error(`✗ ${name}: ${e.message}`);
      results.push({ name, file, error: e.message, submittedAt: new Date().toISOString() });
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
    }
  }
  console.log(`\nSubmitted ${results.length} strategies. Saved to ${OUT_FILE}`);
}
main().catch(e => { console.error(e); process.exit(1); });
