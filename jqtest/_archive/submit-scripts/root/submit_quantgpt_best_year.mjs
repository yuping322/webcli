import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const DIR_MIX = path.join(ROOT, 'jukuan_mix');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const STRATEGIES = [
  { name: 'quantgpt_best_v1_csi1000', file: 'quantgpt_best_v1_csi1000.py', dir: DIR_MIX, algoId: 'e7e1d9ebc6afef7a402349c0ecb46368' },
  { name: 'quantgpt_best_v1_hs300',   file: 'quantgpt_best_v1_hs300.py',   dir: DIR_MIX, algoId: '2104699e2152892ff7c842a83d5144bc' },
];

const YEAR_CONFIG = {
  startTime: '2025-06-30',
  endTime: '2026-06-29',
  baseCapital: 1000000,
  frequency: 'day',
};

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

console.log('='.repeat(60));
console.log('提交1年长周期回测 (2025-06-30 ~ 2026-06-29)');
console.log('='.repeat(60));

const results = [];

for (const s of STRATEGIES) {
  console.log(`\n--- ${s.name} (1年) ---`);
  try {
    const code = fs.readFileSync(path.join(s.dir, s.file), 'utf8');
    const ctx = await client.getStrategyContext(s.algoId);
    const r = await client.runBacktest(s.algoId, code, YEAR_CONFIG, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`  SUBMITTED btId=${btId}`);
    results.push({ name: s.name, algorithmId: s.algoId, yearBtId: btId });
  } catch (e) {
    console.log(`  FAIL: ${e.message.substring(0, 200)}`);
  }
  await sleep(10000);
}

fs.writeFileSync(path.join(ROOT, '.submitted_quantgpt_best_year.json'), JSON.stringify(results, null, 2));
console.log('\nDone.');
