import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'jukuan_alpha_zoo_top3_csi1000', btId: 'e11475eb92731b9c358511245abb58d5' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000', btId: 'f64a0c0996e3e81e179c27987300b0d1' },
  { name: 'jukuan_final_alpha_v7_csi500', btId: 'c71c970444cfdb6f19f6612c9430aa25' },
  { name: 'jukuan_north_smart_money_hs300', btId: 'e9a5766c66150734ddca850facba10d6' },
];

await ensureJoinQuantSession({ headed: false, headless: true });
const client = new JoinQuantStrategyClient();
const ctxCache = {};
const out = {};

for (const t of TARGETS) {
  const algo = ID_MAP[t.name];
  if (!ctxCache[algo.algorithmId]) {
    ctxCache[algo.algorithmId] = await client.getStrategyContext(algo.algorithmId);
  }
  const ctx = ctxCache[algo.algorithmId];
  await sleep(2000);
  try {
    const r = await client.getLog(t.btId, ctx);
    const arr = r?.data?.logArr || [];
    console.log(`\n=== ${t.name}: ${arr.length} log lines ===`);
    // Find filter log lines
    const filterLines = arr.filter(l => l.includes('[filter]'));
    for (const fl of filterLines) {
      console.log(`  ${fl.substring(0, 220)}`);
    }
    // Find buy/sell lines
    const buySellLines = arr.filter(l => l.includes('【买入】') || l.includes('【卖出】') || l.includes('【调仓】'));
    console.log(`  buy/sell/rebalance lines: ${buySellLines.length}`);
    for (let i = 0; i < Math.min(8, buySellLines.length); i++) {
      console.log(`    ${buySellLines[i].substring(0, 200)}`);
    }
    out[t.name] = arr;
  } catch (e) {
    console.log(`${t.name}: ERROR ${e.message}`);
    out[t.name] = { error: e.message };
  }
  await sleep(3000);
}
fs.writeFileSync(path.join(__dirname, '.v5_logs2.json'), JSON.stringify(out, null, 2));
