import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const items = [
  { name: 'quantgpt_v2_real_csi1000', btId: 'd73cfae3e34aa2b9bf77b6794f2ab01f', algoId: '309d6ce09510e7dc894137e2cdbbff7f', label: 'v2 1年' },
  { name: 'quantgpt_v2_real_hs300',   btId: 'aa837af95b445113f81f623043903f7d', algoId: 'ef8db4a70027e80bb5eacfbd88a91987', label: 'v2 1年' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const ctxCache = {};
for (const item of items) {
  if (!ctxCache[item.algoId]) ctxCache[item.algoId] = await client.getStrategyContext(item.algoId);
}

const POLL = 30000; // 30s
const MAX = 40; // up to 20 min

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
        const sells = (res.orders?.sell?.value || []).filter(v => v !== 0).length;
        const orderCount = res.count || 0;
        console.log(`  state=2 ✓ ovLast=${finalRet}% bm=${finalBm}% buys=${buys} sells=${sells} orders=${orderCount}`);
        item.result = { state: 2, ovLast: finalRet, bm: finalBm, buys, sells, orders: orderCount };
        done = true;
      } else if (state === '1') {
        console.log(`  poll ${i+1}: state=1 (running)`);
      } else if (state === '3') {
        console.log(`  state=3 ❌`);
        item.result = { state: 3 };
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
console.log('v2 (生产4因子+C2反转) 1年结果');
console.log('='.repeat(60));
for (const item of items) {
  if (item.result && item.result.state === 2) {
    const r = item.result;
    console.log(`${item.name}: ovLast=${r.ovLast}% bm=${r.bm}% buys=${r.buys} sells=${r.sells}`);
  } else {
    console.log(`${item.name}: no result`);
  }
}
