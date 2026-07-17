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

console.log('=== 更新代码 + 提交短周期回测 (v2: cnt>=2 修复) ===');

const results = [];

for (const s of STRATEGIES) {
  console.log(`\n--- ${s.name} ---`);
  try {
    const code = fs.readFileSync(path.join(s.dir, s.file), 'utf8');
    
    // 1. Save updated code
    const ctx = await client.getStrategyContext(s.algoId);
    await client.saveStrategy(s.algoId, s.name, code, ctx);
    console.log(`  代码更新成功`);

    // 2. Submit short backtest
    await sleep(5000);
    const r = await client.runBacktest(s.algoId, code, SHORT_CONFIG, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log(`  回测提交 btId=${btId}`);
    results.push({ name: s.name, algorithmId: s.algoId, btId });
  } catch (e) {
    console.log(`  FAIL: ${e.message.substring(0, 200)}`);
  }
  await sleep(10000);
}

fs.writeFileSync(path.join(ROOT, '.submitted_v2.json'), JSON.stringify(results, null, 2));
console.log('\nDone. Submitted:', results.length);
