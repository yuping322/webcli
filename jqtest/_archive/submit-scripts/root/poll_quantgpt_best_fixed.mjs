import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// All backtests to poll — need ctx for getBacktestResult
const items = [
  { name: 'quantgpt_best_v1_csi1000', btId: '008c09c0f81871cb00ebee8833b5c070', label: '短周期(2.5月)', algoId: 'e7e1d9ebc6afef7a402349c0ecb46368' },
  { name: 'quantgpt_best_v1_hs300',   btId: 'ada0cbd3ca404b635c5795b35c1acd24', label: '短周期(2.5月)', algoId: '2104699e2152892ff7c842a83d5144bc' },
  { name: 'quantgpt_best_v1_csi1000', btId: 'd04dd06f3216c2f2d40c5f07b2169c61', label: '1年',             algoId: 'e7e1d9ebc6afef7a402349c0ecb46368' },
  { name: 'quantgpt_best_v1_hs300',   btId: '66cd1dbe8590291577c01caec68bb95c', label: '1年',             algoId: '2104699e2152892ff7c842a83d5144bc' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

// Pre-fetch context for each algoId
const ctxCache = {};
for (const item of items) {
  if (!ctxCache[item.algoId]) {
    ctxCache[item.algoId] = await client.getStrategyContext(item.algoId);
    console.log(`Cached ctx for ${item.algoId}`);
  }
}

const POLL_INTERVAL = 15000; // 15s
const MAX_POLLS = 60; // up to 15 min

for (const item of items) {
  const algoId = item.algoId;
  const ctx = ctxCache[algoId];
  console.log(`\n--- ${item.name} [${item.label}] btId=${item.btId} ---`);
  let got = false;
  for (let i = 0; i < MAX_POLLS && !got; i++) {
    await sleep(POLL_INTERVAL);
    try {
      const r = await client.getBacktestResult(item.btId, ctx);
      if (!r) {
        console.log(`  poll ${i+1}: empty response`);
        continue;
      }
      const state = r.state;
      if (state === 2) {
        got = true;
        const ovLast = r.ovLast;
        const annualRet = r.annualizedReturns;
        const maxDD = r.maxDrawdown;
        const sharpe = r.sharpe;
        const tradeCount = r.tradeCount;
        console.log(`  state=2 ✓`);
        console.log(`    ovLast=${ovLast}  年化=${(annualRet*100).toFixed(2)}%  maxDD=${(maxDD*100).toFixed(2)}%  sharpe=${sharpe?.toFixed(2)}  trades=${tradeCount}`);
        item.result = { state, ovLast, annualRet, maxDD, sharpe, tradeCount };
      } else if (state === 1) {
        // Still running
        if (i % 4 === 0) console.log(`  poll ${i+1}: running...`);
      } else if (state === 3) {
        got = true;
        console.log(`  state=3 ❌ 回测失败`);
        item.result = { state: 3, error: '回测失败' };
      } else if (state === 0) {
        got = true;
        console.log(`  state=0 等待中/排队`);
        item.result = { state: 0 };
      } else {
        console.log(`  poll ${i+1}: state=${state}`);
      }
    } catch (e) {
      console.log(`  poll ${i+1}: ${e.message.substring(0, 120)}`);
    }
  }
  if (!got) {
    console.log(`  ❌ 超时`);
    item.result = { state: -1, error: '超时' };
  }
}

// Output
console.log('\n' + '='.repeat(60));
console.log('quantgpt_best_v1 回测结果汇总');
console.log('='.repeat(60));
console.log('');
console.log('策略名                   周期         ovLast      年化         maxDD       sharpe      trades');
console.log('─'.repeat(100));
for (const item of items) {
  const r = item.result || {};
  if (r.state === 2) {
    const name = item.name.padEnd(25).slice(0,25);
    const label = item.label.padEnd(10).slice(0,10);
    const ov = (r.ovLast !== undefined) ? (r.ovLast*100).toFixed(2)+'%' : 'N/A';
    const ann = (r.annualRet !== undefined) ? (r.annualRet*100).toFixed(2)+'%' : 'N/A';
    const dd = (r.maxDD !== undefined) ? (r.maxDD*100).toFixed(2)+'%' : 'N/A';
    const sp = r.sharpe !== undefined ? r.sharpe.toFixed(2) : 'N/A';
    const tc = r.tradeCount !== undefined ? r.tradeCount.toString() : 'N/A';
    console.log(`${name} ${label} ${ov.padStart(10)} ${ann.padStart(10)} ${dd.padStart(10)} ${sp.padStart(10)} ${tc.padStart(8)}`);
  } else {
    console.log(`${item.name.padEnd(25).slice(0,25)} ${item.label.padEnd(10).slice(0,10)} ❌ state=${r.state} ${r.error || ''}`);
  }
}

fs.writeFileSync(path.join(ROOT, '.quantgpt_best_results.json'), JSON.stringify(items.map(i => ({ name: i.name, label: i.label, btId: i.btId, result: i.result })), null, 2));
console.log('\n结果已保存到 .quantgpt_best_results.json');
