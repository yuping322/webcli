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

const SHORT_CONFIG = {
  startTime: '2026-04-01',
  endTime: '2026-06-21',
  baseCapital: 1000000,
  frequency: 'day',
};

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

console.log('=== v3: _fetch_data +money + scoring fix ===');

for (const s of STRATEGIES) {
  console.log(`\n--- ${s.name} ---`);
  const code = fs.readFileSync(path.join(s.dir, s.file), 'utf8');
  const ctx = await client.getStrategyContext(s.algoId);
  await client.saveStrategy(s.algoId, s.name, code, ctx);
  console.log(`  代码更新`);

  await sleep(5000);
  const r = await client.runBacktest(s.algoId, code, SHORT_CONFIG, ctx);
  const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
  console.log(`  提交 btId=${btId}`);
  await sleep(10000);
}

console.log('\nDone.');
