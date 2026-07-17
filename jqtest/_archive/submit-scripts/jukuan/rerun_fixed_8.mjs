#!/usr/bin/env node
// Re-submit and poll the 8 fixed strategies with correct completion detection.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from '../../node_api/examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from '../../node_api/examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const IDS_FILE = path.join(ROOT, '.algorithm_ids.json');
const OUT_FILE = path.join(ROOT, '.rerun_results.json');
const SHORT_FILE = path.join(ROOT, '.rerun_short.json');

const TARGETS = [
  'jukuan_sw6_vp_sector',
  'jukuan_wq_three_factors',
  'jukuan_csi1000_lowvol_stable',
  'jukuan_best_v4_12factors',
  'jukuan_hs300_orthogonal',
  'jukuan_v7_close_amount_neut',
  'jukuan_b_group_fundamental',
  'jukuan_wq6_csi2000_k30',
];

const nameToFile = {
  'jukuan_sw6_vp_sector': 'sw6_vp_sector_strategy.py',
  'jukuan_wq_three_factors': 'wq_three_factors.py',
  'jukuan_csi1000_lowvol_stable': 'csi1000_lowvol_stable.py',
  'jukuan_best_v4_12factors': 'best_v4_12factors.py',
  'jukuan_hs300_orthogonal': 'hs300_orthogonal_factors.py',
  'jukuan_v7_close_amount_neut': 'v7_close_amount_neut.py',
  'jukuan_b_group_fundamental': 'b_group_fundamental.py',
  'jukuan_wq6_csi2000_k30': 'wq6_csi2000_k30.py',
};

const startTime = process.argv.includes('--start') ? process.argv[process.argv.indexOf('--start') + 1] : '2026-03-20';
const endTime = process.argv.includes('--end') ? process.argv[process.argv.indexOf('--end') + 1] : '2026-06-21';
const capital = process.argv.includes('--capital') ? process.argv[process.argv.indexOf('--capital') + 1] : '1000000';
const pollMs = Number(process.argv.includes('--poll-ms') ? process.argv[process.argv.indexOf('--poll-ms') + 1] : 15000);
const maxPolls = Number(process.argv.includes('--max-polls') ? process.argv[process.argv.indexOf('--max-polls') + 1] : 60);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// A backtest is "done" once it reaches terminal state AND the result has data.
// JQ terminal states: 2 (success-with-stats) or 3 (success-with-summary).
// Failed states include state=4 or response text contains 'fail'/'error'/'编译失败'/'回测失败'.
function isTerminalState(state) {
  return state === '2' || state === '3' || state === '4' || state === '5';
}

function hasResultData(result) {
  const r = result?.data?.result || {};
  const ov = r.overallReturn;
  if (ov && Array.isArray(ov.value) && ov.value.length > 0) return true;
  const gains = r.gains;
  if (gains && ((Array.isArray(gains.earn?.value) && gains.earn.value.length > 0) ||
                (Array.isArray(gains.lose?.value) && gains.lose.value.length > 0))) return true;
  return false;
}

function isFailedState(result) {
  const state = String(result?.data?.state || '');
  if (state === '4' || state === '5') return true;
  const blob = JSON.stringify(result?.data || {}).toLowerCase();
  return blob.includes('回测失败') || blob.includes('编译失败') || blob.includes('"fail"') || blob.includes('"error"');
}

async function pollResult(client, item, context) {
  for (let i = 0; i < maxPolls; i += 1) {
    let result;
    try {
      result = await client.getBacktestResult(item.backtestId, context);
    } catch (e) {
      console.log(`  poll error ${item.name}: ${e.message}`);
      await sleep(pollMs);
      continue;
    }
    const state = String(result?.data?.state || '');
    if (isFailedState(result)) {
      return { ...item, status: 'error', state, raw: result };
    }
    if (isTerminalState(state) && hasResultData(result)) {
      const r = result.data.result;
      const ovArr = r.overallReturn?.value || [];
      const bmArr = r.benchmark?.value || [];
      const nonZero = ovArr.filter(v => v !== 0).length;
      return {
        ...item,
        status: 'done',
        state,
        count: ovArr.length,
        ovNonZero: nonZero,
        ovLast: ovArr[ovArr.length - 1] ?? 0,
        bmLast: bmArr[bmArr.length - 1] ?? 0,
        raw: result,
      };
    }
    console.log(`  waiting ${item.name}: state=${state || '?'} (${i + 1}/${maxPolls})`);
    await sleep(pollMs);
  }
  return { ...item, status: 'timeout' };
}

async function main() {
  const idMap = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const results = [];

  for (const name of TARGETS) {
    const file = nameToFile[name];
    const algo = idMap[name];
    if (!algo) { console.log(`skip ${name}: no algorithmId`); continue; }
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const record = { name, file, algorithmId: algo.algorithmId, startTime, endTime, capital, submittedAt: new Date().toISOString() };
    console.log(`\n== ${name} (${file}) ==`);
    try {
      const context = await client.getStrategyContext(algo.algorithmId);
      await client.saveStrategy(algo.algorithmId, name, code, { ...context, name });
      const build = await client.runBacktest(algo.algorithmId, code, { startTime, endTime, baseCapital: capital, frequency: 'day' }, { ...context, name });
      record.backtestId = build.backtestId;
      console.log(`  submitted ${record.backtestId}`);
      const final = await pollResult(client, record, context);
      results.push(final);
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2), 'utf8');
      const short = results.map(({ name, backtestId, ctx, state, count, ovNonZero, ovLast, bmLast, status }) => ({ name, backtestId, ctx, state, count, ovNonZero, ovLast, bmLast, status }));
      fs.writeFileSync(SHORT_FILE, JSON.stringify(short, null, 2), 'utf8');
      console.log(`  status=${final.status} state=${final.state || '?'} count=${final.count ?? 0} ovNonZero=${final.ovNonZero ?? 0} ovLast=${final.ovLast ?? 0}`);
    } catch (error) {
      results.push({ ...record, status: 'submit_error', error: error.message });
      fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2), 'utf8');
      console.log(`  submit error: ${error.message}`);
    }
  }

  console.log('\n=== SUMMARY ===');
  for (const r of results) {
    console.log(`${r.name}: status=${r.status} state=${r.state || '?'} count=${r.count ?? 0} ovNonZero=${r.ovNonZero ?? 0} ovLast=${r.ovLast ?? 0}`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
