#!/usr/bin/env node
// Poll all 10 algorithms for their latest backtest
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ID_MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '.algorithm_ids.json'), 'utf8'));
const V4 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v4_submitted.json'), 'utf8'));
const V3 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v3_submitted.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '.v2_submitted.json'), 'utf8'));
const FIXED = JSON.parse(fs.readFileSync(path.join(__dirname, '.fixed_submitted.json'), 'utf8'));
const RERUN = JSON.parse(fs.readFileSync(path.join(__dirname, '.rerun_results.json'), 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const OUT = path.join(__dirname, '.all_results.json');
const sleep_ms = 15000;

// Build a map of all known backtestIds per algorithm (v4 > v3 > v2 > v1)
const allBtIds = {};
function addBt(name, btId, src) {
  if (!btId) return;
  if (!allBtIds[name]) allBtIds[name] = [];
  allBtIds[name].push({ btId, src });
}
for (const v of V4) addBt(v.name, v.backtestId, 'v4');
for (const v of V3) addBt(v.name, v.backtestId, 'v3');
for (const v of V2) addBt(v.name, v.backtestId, 'v2');
for (const v of FIXED) addBt(v.name, v.backtestId, 'v1');
for (const r of RERUN) addBt(r.name, r.backtestId, 'rerun');

function isTerminal(s) { return s === '2' || s === '3' || s === '4' || s === '5'; }

async function pollOne(client, name, results) {
  const algo = ID_MAP[name];
  if (!algo) return;
  const candidates = allBtIds[name] || [];
  // Remove duplicates and undefined
  const seen = new Set();
  const unique = candidates.filter(c => {
    if (!c.btId || seen.has(c.btId)) return false;
    seen.add(c.btId);
    return true;
  });
  for (const cand of unique) {
    try {
      const ctx = await client.getStrategyContext(algo.algorithmId);
      const r = await client.getBacktestResult(cand.btId, ctx);
      const state = String(r?.data?.state || '');
      if (isTerminal(state)) {
        const rd = r?.data?.result || {};
        const ov = rd.overallReturn?.value || [];
        const nz = ov.filter(v => v !== 0).length;
        const last = ov[ov.length-1] || 0;
        const buyCount = rd.orders?.buy?.value?.length || 0;
        const sellCount = rd.orders?.sell?.value?.length || 0;
        const rec = {
          name,
          backtestId: cand.btId,
          src: cand.src,
          state,
          count: ov.length,
          ovNonZero: nz,
          ovLast: last,
          buyCount,
          sellCount,
        };
        const j = results.findIndex(x => x.name === name);
        if (j >= 0) {
          // Keep the latest result (prefer higher state, or higher ovNonZero)
          if (state === '2' || (results[j].state !== '2' && state === '3')) {
            results[j] = rec;
          }
        } else {
          results.push(rec);
        }
        const sign = last >= 0 ? '+' : '';
        console.log(`${name} (${cand.src}): state=${state} ovLast=${sign}${last.toFixed(2)}% count=${ov.length} buy=${buyCount} sell=${sellCount}`);
        return rec;
      } else {
        console.log(`${name} (${cand.src}): state=${state} (not terminal) btId=${cand.btId.substring(0,12)}...`);
      }
    } catch (e) {
      console.log(`${name}: ERROR ${e.message}`);
    }
  }
}

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  let results = [];
  if (fs.existsSync(OUT)) {
    try { results = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch {}
  }
  // Poll each algorithm
  for (const name of Object.keys(ID_MAP)) {
    await pollOne(client, name, results);
    await sleep(2000);
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(`\n=== FINAL ===`);
  for (const r of results) {
    const sign = (r.ovLast || 0) >= 0 ? '+' : '';
    console.log(`  ${r.name.replace('jukuan_','').padEnd(30)} ${r.src} state=${r.state} ov=${sign}${(r.ovLast||0).toFixed(2)}% trades=${r.buyCount||0}/${r.sellCount||0}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
