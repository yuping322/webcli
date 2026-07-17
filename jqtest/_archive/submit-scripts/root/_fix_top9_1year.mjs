import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const DIR_MIX = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan_mix';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'mix_jq_temporal_factor_backtest', file: 'jq_temporal_factor_backtest.py', algoId: '84889c548d0c7fb64a940c2339acb100' },
  { name: 'north_smart_money_hs300',         file: 'north_smart_money_hs300.py',      algoId: '7a929c59b782d7daf48fcff08708d5ff' },
  { name: 'mix_jq_sector_rotation',          file: 'jq_sector_rotation.py',           algoId: 'da9278addf42893f3967c0ad17cb136b' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// Save code first
for (const t of TARGETS) {
  process.stderr.write('[save] ' + t.name + '... ');
  const code = fs.readFileSync(path.join(DIR_MIX, t.file), 'utf8');
  const ctx = await client.getStrategyContext(t.algoId);
  await client.saveStrategy(t.algoId, t.name, code, ctx);
  process.stderr.write('OK\n');
  await sleep(5000);
}

// Submit one at a time with proper code
for (const t of TARGETS) {
  process.stderr.write('[submit] ' + t.name + '... ');
  try {
    await sleep(10000);  // Wait for any running backtest to finish
    const code = fs.readFileSync(path.join(DIR_MIX, t.file), 'utf8');
    const ctx = await client.getStrategyContext(t.algoId);
    const r = await client.runBacktest(t.algoId, code, {
      startTime: '2025-06-30', endTime: '2026-06-29', baseCapital: '1000000', frequency: 'day',
    }, ctx);
    const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
    console.log('OK btId=' + btId);
  } catch (e) {
    console.log('FAIL ' + e.message.substring(0, 100));
  }
}

console.log('\nDone');
