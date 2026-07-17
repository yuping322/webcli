#!/usr/bin/env node
// Poll all 8 submitted backtests in parallel for completion.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const IDS_FILE = path.join(ROOT, '.algorithm_ids.json');
const SUBMITTED_FILE = path.join(ROOT, '.rerun_submitted.json');
const RESULTS_FILE = path.join(ROOT, '.rerun_results.json');
const SHORT_FILE = path.join(ROOT, '.rerun_short.json');

const pollMs = Number(process.argv.includes('--poll-ms') ? process.argv[process.argv.indexOf('--poll-ms') + 1] : 20000);
const maxPolls = Number(process.argv.includes('--max-polls') ? process.argv[process.argv.indexOf('--max-polls') + 1] : 90);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function isTerminalState(state) { return state === '2' || state === '3' || state === '4' || state === '5'; }
function hasResultData(result) {
  const r = result?.data?.result || {};
  const ov = r.overallReturn;
  if (ov && Array.isArray(ov.value) && ov.value.length > 0) return true;
  const gains = r.gains;
  if (gains && ((Array.isArray(gains.earn?.value) && gains.earn.value.length > 0) || (Array.isArray(gains.lose?.value) && gains.lose.value.length > 0))) return true;
  return false;
}
function isFailedState(result) {
  const state = String(result?.data?.state || '');
  if (state === '4' || state === '5') return true;
  const blob = JSON.stringify(result?.data || {}).toLowerCase();
  return blob.includes('回测失败') || blob.includes('编译失败') || blob.includes('"fail"') || blob.includes('"error"');
}

async function pollOne(client, item, context) {
  for (let i = 0; i < maxPolls; i += 1) {
    let result;
    try {
      result = await client.getBacktestResult(item.backtestId, context);
    } catch (e) {
      await sleep(pollMs);
      continue;
    }
    const state = String(result?.data?.state || '');
    if (isFailedState(result)) return { ...item, status: 'error', state, raw: result };
    if (isTerminalState(state) && hasResultData(result)) {
      const r = result.data.result;
      const ovArr = r.overallReturn?.value || [];
      const bmArr = r.benchmark?.value || [];
      const nonZero = ovArr.filter(v => v !== 0).length;
      return { ...item, status: 'done', state, count: ovArr.length, ovNonZero: nonZero, ovLast: ovArr[ovArr.length - 1] ?? 0, bmLast: bmArr[bmArr.length - 1] ?? 0 };
    }
    await sleep(pollMs);
  }
  return { ...item, status: 'timeout' };
}

function saveResults(results) {
  const arr = Object.values(results);
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(arr, null, 2), 'utf8');
  const short = arr.map(({ name, backtestId, ctx, state, count, ovNonZero, ovLast, bmLast, status }) => ({ name, backtestId, ctx, state, count, ovNonZero, ovLast, bmLast, status }));
  fs.writeFileSync(SHORT_FILE, JSON.stringify(short, null, 2), 'utf8');
}

function logStatus(results, attempt) {
  const lines = Object.values(results).map(r => {
    if (r.status === 'done') return `${r.name}: done (state=${r.state}, count=${r.count}, ovNonZero=${r.ovNonZero}, ovLast=${r.ovLast}%, bmLast=${r.bmLast}%)`;
    if (r.status === 'error') return `${r.name}: error (state=${r.state})`;
    if (r.status === 'timeout') return `${r.name}: timeout`;
    return `${r.name}: ${r.status || 'polling'} (attempt ${attempt})`;
  });
  console.log(`\n--- attempt ${attempt} (${new Date().toISOString().slice(11, 19)}) ---`);
  for (const l of lines) console.log(l);
}

async function main() {
  const idMap = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
  const submitted = JSON.parse(fs.readFileSync(SUBMITTED_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const contexts = {};
  for (const item of submitted) {
    if (!item.backtestId) continue;
    const algo = idMap[item.name];
    contexts[item.name] = await client.getStrategyContext(algo.algorithmId);
  }
  const results = {};
  for (const item of submitted) {
    if (!item.backtestId) results[item.name] = { ...item, status: 'no_backtestId' };
  }
  saveResults(results);

  const startedAt = Date.now();
  for (let i = 0; i < maxPolls; i += 1) {
    const pending = submitted.filter(item => item.backtestId && !results[item.name]);
    if (pending.length === 0) break;

    const checks = await Promise.allSettled(pending.map(async item => {
      let r;
      try { r = await client.getBacktestResult(item.backtestId, contexts[item.name]); }
      catch (e) { return null; }
      const state = String(r?.data?.state || '');
      if (isFailedState(r)) return { name: item.name, item, status: 'error', state, raw: r };
      if (isTerminalState(state) && hasResultData(r)) {
        const rd = r.data.result;
        const ovArr = rd.overallReturn?.value || [];
        const bmArr = rd.benchmark?.value || [];
        const nonZero = ovArr.filter(v => v !== 0).length;
        return { name: item.name, item, status: 'done', state, count: ovArr.length, ovNonZero: nonZero, ovLast: ovArr[ovArr.length - 1] ?? 0, bmLast: bmArr[bmArr.length - 1] ?? 0 };
      }
      return { name: item.name, item, status: 'pending', state };
    }));

    for (const c of checks) {
      if (!c.value) continue;
      const v = c.value;
      if (v.status === 'done' || v.status === 'error') {
        const final = { ...v.item, status: v.status, state: v.state, count: v.count, ovNonZero: v.ovNonZero, ovLast: v.ovLast, bmLast: v.bmLast };
        delete final.raw;
        results[v.name] = final;
      }
    }
    saveResults(results);
    logStatus(results, i + 1);
    const done = Object.values(results).filter(r => r.status === 'done' || r.status === 'error').length;
    if (done === submitted.filter(s => s.backtestId).length) {
      console.log('\nAll done!');
      break;
    }
    await sleep(pollMs);
  }
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(0);
  console.log(`\n=== FINAL SUMMARY (elapsed ${elapsed}s) ===`);
  for (const r of Object.values(results)) {
    const line = r.status === 'done' ? `${r.name}: state=${r.state} count=${r.count} ovNonZero=${r.ovNonZero} ovLast=${r.ovLast} bmLast=${r.bmLast}` : `${r.name}: ${r.status}`;
    console.log(line);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
