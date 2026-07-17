#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const RESULTS_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.results.json';
const OUT_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.polled_results.json';

async function main() {
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'));

  const pollInterval = 30000;
  const maxWait = 3600000;
  const start = Date.now();

  // Get fresh contexts for all strategies
  const entries = [];
  for (const r of results) {
    try {
      const freshCtx = await client.getStrategyContext(r.algorithmId);
      entries.push({ name: r.name, backtestId: r.backtestId, ctx: freshCtx, status: 'polling' });
    } catch (e) {
      console.log(`${r.name}: failed to get context: ${e.message.slice(0, 60)}`);
      entries.push({ name: r.name, backtestId: r.backtestId, ctx: null, status: 'context_error' });
    }
  }

  while (Date.now() - start < maxWait) {
    const elapsed = Math.floor((Date.now() - start) / 60000);
    let allDone = true;

    for (const e of entries) {
      if (e.status !== 'polling') continue;
      if (!e.ctx) { e.status = 'no_ctx'; continue; }

      allDone = false;
      try {
        const result = await client.getBacktestResult(e.backtestId, e.ctx);
        const state = result?.data?.state;
        const res = result?.data?.result || {};
        
        if (state === '3') {
          e.state = state;
          e.count = res.count;
          
          const ov = res.overallReturn || {};
          const bm = res.benchmark || {};
          const ovVals = ov.value || [];
          const bmVals = bm.value || [];
          
          e.overallReturnNonZero = ovVals.filter(v => v !== 0).length;
          e.overallReturnMax = ovVals.length > 0 ? Math.max(...ovVals) : undefined;
          e.overallReturnLast = ovVals.length > 0 ? ovVals[ovVals.length - 1] : undefined;
          e.benchmarkNonZero = bmVals.filter(v => v !== 0).length;
          e.benchmarkFirst = bmVals.length > 0 ? bmVals[0] : undefined;
          e.benchmarkLast = bmVals.length > 0 ? bmVals[bmVals.length - 1] : undefined;
          e.status = 'done';
          process.stdout.write(`✓ ${e.name}: DONE (trades=${res.count}, ovReturn=${ovVals.filter(v=>v!==0).length > 0 ? ovVals[ovVals.length-1] : 'N/A'})\n`);
        } else if (state === '4') {
          e.status = 'failed';
          process.stdout.write(`✗ ${e.name}: FAILED\n`);
        } else {
          process.stdout.write(`  ${e.name}: state=${state}\n`);
        }
      } catch (err) {
        process.stdout.write(`  ${e.name}: poll_err=${err.message.slice(0, 40)}\n`);
      }
    }

    if (allDone) {
      console.log('\nAll done!');
      break;
    }

    await sleep(pollInterval);
  }

  // Print results
  console.log('\n' + '='.repeat(80));
  console.log('BACKTEST RESULTS');
  console.log('='.repeat(80));
  console.log(`${'策略'.padEnd(28)} ${'状态'.padEnd(10)} ${'交易'.padEnd(6)} ${'收益非零'.padEnd(10)} ${'收益最后'.padEnd(10)} ${'基准起始'.padEnd(10)} ${'基准最后'.padEnd(10)}`);
  console.log('-'.repeat(84));

  for (const e of entries) {
    const name = e.name.slice(7).padEnd(28);
    const status = (e.status || '?').padEnd(10);
    const count = String(e.count ?? '-').padEnd(6);
    const nz = String(e.overallReturnNonZero ?? '-').padEnd(10);
    const last = e.overallReturnLast !== undefined ? e.overallReturnLast.toFixed(4) : '-';
    const bf = e.benchmarkFirst !== undefined ? e.benchmarkFirst.toFixed(4) : '-';
    const bl = e.benchmarkLast !== undefined ? e.benchmarkLast.toFixed(4) : '-';
    console.log(`${name} ${status} ${count} ${nz} ${last.padEnd(10)} ${bf.padEnd(10)} ${bl.padEnd(10)}`);
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(entries, null, 2));
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
