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

async function poll(name, btId, maxMs = 360000) {
  const algo = ID_MAP[name];
  if (!ctxCache[algo.algorithmId]) {
    ctxCache[algo.algorithmId] = await client.getStrategyContext(algo.algorithmId);
  }
  const ctx = ctxCache[algo.algorithmId];
  const start = Date.now();
  let lastLog = '';
  while (Date.now() - start < maxMs) {
    const r = await client.getBacktestResult(btId, ctx);
    const state = r?.data?.state || '?';
    const ov = r?.data?.result?.overallReturn?.value || [];
    const last = ov[ov.length - 1] || 0;
    const nz = ov.filter(v => v !== 0).length;
    const log = `${name} state=${state} ret=${last.toFixed(2)}% nz=${nz} elapsed=${((Date.now()-start)/1000).toFixed(0)}s`;
    if (log !== lastLog) {
      console.log(log);
      lastLog = log;
    }
    if (String(state) === '2') {
      return { name, btId, state, lastRet: last, nz, full: r?.data };
    }
    if (String(state) === '3') {
      return { name, btId, state, error: r?.data?.error || r?.data };
    }
    await sleep(10000);
  }
  throw new Error(`timeout after ${maxMs}ms for ${name}`);
}

const out = path.join(__dirname, '.v5_poll.json');
const results = [];
for (const t of TARGETS) {
  try {
    const r = await poll(t.name, t.btId);
    results.push(r);
  } catch (e) {
    console.log(`${t.name}: ${e.message}`);
    results.push({ name: t.name, btId: t.btId, error: e.message });
  }
}
fs.writeFileSync(out, JSON.stringify(results, null, 2));
console.log(`\nSaved to ${out}`);
