import fs from 'node:fs';
import path from 'node:path';
import { ensureJoinQuantSession } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy/request/joinquant-strategy-client.js';

const ROOT = '/Users/fengzhi/Downloads/git/webcli/jqtest';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const items = [
  { name: 'quantgpt_v3_real_csi1000', btId: 'dbe3f5e06d5d3cbb3f8c527827ba8271', algoId: '08a7f3a9f36dc1bafbfed4600f870988', label: '1年' },
  { name: 'quantgpt_v3_real_hs300',   btId: '307c1351936bfa523d60dac0ecc92f5b', algoId: '6fa8c38de63ef0fcad77297f56ff950c', label: '1年' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();

const ctxCache = {};
for (const item of items) {
  if (!ctxCache[item.algoId]) ctxCache[item.algoId] = await client.getStrategyContext(item.algoId);
}

const POLL = 15000;
const MAX = 40; // 10 分钟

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
        console.log(`  state=2 ✓ ovLast=${finalRet}% bm=${finalBm}% buys=${buys} sells=${sells}`);
        item.result = { state: 2, ovLast: finalRet, bm: finalBm, buys, sells };
        done = true;
      } else if (state === '1') {
        if (i % 4 === 0) console.log(`  poll ${i+1}: running...`);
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
console.log('v3 结果');
console.log('='.repeat(60));
for (const item of items) {
  const r = item.result || {};
  if (r.state === 2) {
    console.log(`${item.name}: ovLast=${r.ovLast}% bm=${r.bm}% buys=${r.buys} sells=${r.sells}`);
  } else {
    console.log(`${item.name}: state=${r.state}`);
  }
}

fs.writeFileSync(path.join(ROOT, '.v3_results.json'), JSON.stringify(items.map(i => ({ name: i.name, algorithmId: i.algoId, btId: i.btId, result: i.result })), null, 2));
