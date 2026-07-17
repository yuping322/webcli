import fs from 'node:fs';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'mix_jq_temporal_factor_backtest', algoId: '84889c548d0c7fb64a940c2339acb100' },
  { name: 'north_smart_money_hs300',         algoId: '7a929c59b782d7daf48fcff08708d5ff' },
  { name: 'mix_jq_sector_rotation',          algoId: 'da9278addf42893f3967c0ad17cb136b' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const results = [];

// Retry one at a time with longer gaps
for (const t of TARGETS) {
  process.stderr.write('[retry] ' + t.name + '... ');
  let success = false;
  for (let attempt = 1; attempt <= 3 && !success; attempt++) {
    try {
      await sleep(5000);
      const ctx = await client.getStrategyContext(t.algoId);
      const r = await client.runBacktest(t.algoId, '', {
        startTime: '2025-06-30', endTime: '2026-06-29', baseCapital: '1000000', frequency: 'day',
      }, ctx);
      const btId = r?.backtestId || r?.data?.backtestId || r?.data?.id || r?.id;
      console.log('OK btId=' + btId);
      results.push({ name: t.name, algorithmId: t.algoId, backtestId: btId });
      success = true;
    } catch (e) {
      process.stderr.write('attempt ' + attempt + ': ' + e.message.substring(0, 80) + '... ');
      await sleep(20000);
    }
  }
  if (!success) {
    console.log('FAILED after 3 attempts');
    results.push({ name: t.name, algorithmId: t.algoId, error: 'max retries' });
  }
  await sleep(20000);
}

// Append to existing submitted file
const existing = JSON.parse(fs.readFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/.submitted_top9_1year.json', 'utf8'));
const merged = [...existing, ...results];
fs.writeFileSync('/Users/fengzhi/Downloads/git/webcli/jqtest/.submitted_top9_1year.json', JSON.stringify(merged, null, 2));
console.log('\nAll ' + merged.length + ' results saved');
