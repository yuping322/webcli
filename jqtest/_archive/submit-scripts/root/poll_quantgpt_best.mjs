import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// All backtests to poll
const backtests = [
  { name: 'quantgpt_best_v1_csi1000', btId: '008c09c0f81871cb00ebee8833b5c070', label: '短周期(2.5月)' },
  { name: 'quantgpt_best_v1_hs300',   btId: 'ada0cbd3ca404b635c5795b35c1acd24', label: '短周期(2.5月)' },
  { name: 'quantgpt_best_v1_csi1000', btId: 'd04dd06f3216c2f2d40c5f07b2169c61', label: '1年' },
  { name: 'quantgpt_best_v1_hs300',   btId: '66cd1dbe8590291577c01caec68bb95c', label: '1年' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const results = [];
const MAX_RETRIES = 60; // poll up to 30 min
const POLL_INTERVAL = 30000; // 30s

for (const bt of backtests) {
  console.log(`\n--- ${bt.name} [${bt.label}] btId=${bt.btId} ---`);
  let got = false;
  for (let i = 0; i < MAX_RETRIES && !got; i++) {
    await sleep(POLL_INTERVAL);
    try {
      const r = await client.getBacktestResult(bt.btId);
      if (r && r.state === 2) {
        got = true;
        // Extract key metrics
        const metrics = r.metrics || r.data?.metrics || {};
        const ovLast = (r.ovLast !== undefined) ? r.ovLast : metrics.ovLast;
        const annualRet = (r.annualizedReturns !== undefined) ? r.annualizedReturns : metrics.annualizedReturns;
        const maxDD = (r.maxDrawdown !== undefined) ? r.maxDrawdown : metrics.maxDrawdown;
        const sharpe = (r.sharpe !== undefined) ? r.sharpe : metrics.sharpe;
        const tradeCount = (r.tradeCount !== undefined) ? r.tradeCount : metrics.tradeCount;
        const state = r.state;
        const startDate = r.startDate || '';
        const endDate = r.endDate || '';
        console.log(`  state=${state} ovLast=${ovLast} 年化=${annualRet} maxDD=${maxDD} sharpe=${sharpe} trades=${tradeCount}`);
        results.push({
          name: bt.name, btId: bt.btId, label: bt.label,
          ovLast, annualizedReturns: annualRet, maxDrawdown: maxDD,
          sharpe, tradeCount, state,
          startDate, endDate, pool: bt.name.includes('csi1000') ? 'CSI1000' : 'HS300',
        });
      } else if (r && r.state === 3) {
        got = true;
        console.log(`  state=3 ERROR`);
        results.push({ name: bt.name, btId: bt.btId, label: bt.label, state: 3, error: '回测失败' });
      } else {
        console.log(`  poll ${i+1}: state=${r?.state}`);
      }
    } catch (e) {
      console.log(`  poll ${i+1}: ${e.message.substring(0, 100)}`);
    }
  }
  if (!got) {
    console.log(`  超时未完成`);
    results.push({ name: bt.name, btId: bt.btId, label: bt.label, state: -1, error: '超时' });
  }
}

fs.writeFileSync(path.join(ROOT, '.quantgpt_best_results.json'), JSON.stringify(results, null, 2));
console.log('\n' + '='.repeat(60));
console.log('全部结果汇总:');
console.log('='.repeat(60));
for (const r of results) {
  if (r.state === 2) {
    console.log(`${r.name} [${r.label}] ovLast=${r.ovLast?.toFixed(4)} 年化=${(r.annualizedReturns*100)?.toFixed(2)}% maxDD=${(r.maxDrawdown*100)?.toFixed(2)}% sharpe=${r.sharpe?.toFixed(2)} trades=${r.tradeCount}`);
  } else {
    console.log(`${r.name} [${r.label}] state=${r.state}`);
  }
}
