import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const items = [
  { name: 'quantgpt_best_v1_csi1000', btId: 'c4f932405ef4b469564c90b1afdc0a6a', algoId: 'e7e1d9ebc6afef7a402349c0ecb46368', label: 'v3短周期' },
  { name: 'quantgpt_best_v1_hs300',   btId: '61384fa7e419a35b0954a22d7401dae2', algoId: '2104699e2152892ff7c842a83d5144bc', label: 'v3短周期' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const ctxCache = {};
for (const item of items) {
  if (!ctxCache[item.algoId]) ctxCache[item.algoId] = await client.getStrategyContext(item.algoId);
}

const POLL = 15000;
const MAX = 60;

for (const item of items) {
  console.log(`\n--- ${item.name} [${item.label}] btId=${item.btId} ---`);
  let done = false;
  for (let i = 0; i < MAX && !done; i++) {
    await sleep(POLL);
    try {
      const r = await client.getBacktestResult(item.btId, ctxCache[item.algoId]);
      const data = r?.data;
      if (!data) { console.log(`  poll ${i+1}: empty`); continue; }
      const state = data.state;
      if (state === '2') {
        const res = data.result;
        const ov = res.overallReturn?.value;
        const bm = res.benchmark?.value;
        const finalRet = ov ? ov[ov.length-1] : null;
        const finalBm = bm ? bm[bm.length-1] : null;
        const buys = (res.orders?.buy?.value || []).filter(v => v > 0).length;
        const sells = (res.orders?.sell?.value || []).filter(v => v > 0).length;
        const orderCount = res.count || 0;
        console.log(`  state=2 ✓ ovLast=${finalRet}% bm=${finalBm}% buys=${buys} sells=${sells} orders=${orderCount}`);
        done = true;
      } else if (state === '1') {
        if (i % 4 === 0) console.log(`  poll ${i+1}: running...`);
      } else if (state === '3') {
        console.log(`  state=3 ❌`);
        done = true;
      } else {
        console.log(`  poll ${i+1}: state=${state}`);
      }
    } catch(e) {
      console.log(`  poll ${i+1}: ${e.message.substring(0,100)}`);
    }
  }
  if (!done) console.log(`  超时`);
}

console.log('\n' + '='.repeat(60));
console.log('v3 结果');
console.log('='.repeat(60));
for (const item of items) {
  if (item.result) {
    const r = item.result;
    console.log(`${item.name}: ovLast=${r.ovLast}% bm=${r.bm}% buys=${r.buys} sells=${r.sells}`);
  } else {
    console.log(`${item.name}: no result`);
  }
}
