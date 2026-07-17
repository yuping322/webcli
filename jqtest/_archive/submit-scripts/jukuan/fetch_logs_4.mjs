import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const TARGETS = [
  { name: 'jukuan_alpha_zoo_top3_csi1000', btId: 'afda22d4538de2e9494def144c0b5ab9' },
  { name: 'jukuan_moneyflow_atr_davol_csi1000', btId: '6787651c417a0304b40ecd67242e1dbb' },
  { name: 'jukuan_final_alpha_v7_csi500', btId: 'ba1c39ea1ed591a8a385e65fe99b532d' },
  { name: 'jukuan_north_smart_money_hs300', btId: 'c8cf963da1936b32fc4db59de4a2e30b' },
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
    // count by level
    const types = {};
    for (const l of arr) {
      const m = l.match(/ (\w+) +- /);
      if (m) types[m[1]] = (types[m[1]] || 0) + 1;
    }
    console.log('level counts:', types);
    // unique content (first 100 chars after timestamp/level)
    const seen = new Set();
    const unique = [];
    for (const l of arr) {
      const msg = l.replace(/^[\d\-: ]+ \w+ +- /, '').substring(0, 120);
      if (!seen.has(msg)) {
        seen.add(msg);
        unique.push(l);
      }
    }
    console.log(`unique msgs: ${unique.length}`);
    // print first 40 unique lines
    for (let i = 0; i < Math.min(40, unique.length); i++) {
      console.log(`  ${unique[i].substring(0, 200)}`);
    }
    out[t.name] = arr;
  } catch (e) {
    console.log(`${t.name}: ERROR ${e.message}`);
    out[t.name] = { error: e.message };
  }
  await sleep(3000);
}
fs.writeFileSync(path.join(__dirname, '.v5_logs.json'), JSON.stringify(out, null, 2));
