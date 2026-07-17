#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { sleep } from './joinquant_strategy/utils/cli.js';

const RESULT_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.results.json';
const OUT_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/jukuan/.final_results.json';

async function main() {
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const results = JSON.parse(fs.readFileSync(RESULT_FILE, 'utf8'));
  
  const totalTimeout = 3600000; // 1 hour total
  const pollInterval = 30000;
  const startTime = Date.now();
  const finalResults = [];

  while (Date.now() - startTime < totalTimeout) {
    const elapsed = Math.floor((Date.now() - startTime) / 60000);
    process.stdout.write(`\n[${elapsed}min] Polling ${results.length} backtests...\n`);
    
    let allDone = true;
    for (const r of results) {
      if (r.status === 'done' || r.status === 'error') continue;
      const ctx = r.context;
      if (!ctx) { r.status = 'error'; continue; }
      
      try {
        const result = await client.getBacktestResult(r.backtestId, ctx);
        const state = result?.data?.state;
        const res = result?.data?.result || {};
        
        if (state === '3') {
          r.status = 'done';
          r.state = state;
          r.count = res.count;
          
          // Extract returns
          const ov = res.overallReturn || {};
          const bm = res.benchmark || {};
          const ovLast = ov.value?.[ov.value?.length - 1];
          const bmFirst = bm.value?.[0];
          const bmLast = bm.value?.[bm.value?.length - 1];
          r.overallReturnLast = ovLast;
          r.benchmarkFirst = bmFirst;
          r.benchmarkLast = bmLast;
          
          // Check for non-zero returns
          const maxVal = Math.max(...(ov.value || [0]));
          const minVal = Math.min(...(ov.value || [0]));
          r.overallReturnMax = maxVal;
          r.overallReturnMin = minVal;
          
          process.stdout.write(`  ${r.name}: DONE (count=${res.count}, ovLast=${ovLast}, bmFirst=${bmFirst}->${bmLast})\n`);
        } else if (state === '4') {
          r.status = 'error';
          process.stdout.write(`  ${r.name}: FAILED\n`);
        } else {
          allDone = false;
          process.stdout.write(`  ${r.name}: state=${state} (count=${res.count})\n`);
        }
      } catch (e) {
        process.stdout.write(`  ${r.name}: err=${e.message.slice(0, 40)}\n`);
      }
    }
    
    // Save progress
    fs.writeFileSync(OUT_FILE, JSON.stringify(results.map(r => ({
      name: r.name,
      file: r.backtestId,
      status: r.status,
      count: r.count,
      overallReturnLast: r.overallReturnLast,
      benchmarkFirst: r.benchmarkFirst,
      benchmarkLast: r.benchmarkLast
    })), null, 2));
    
    if (allDone) {
      console.log('\nAll backtests completed!');
      break;
    }
    
    await sleep(pollInterval);
  }
  
  // Print final results
  console.log('\n' + '='.repeat(60));
  console.log('FINAL RESULTS');
  console.log('='.repeat(60));
  const header = `${'策略'.padEnd(30)} ${'状态'.padEnd(8)} ${'交易次数'.padEnd(8)} ${'策略收益'.padEnd(12)} ${'基准起始'.padEnd(10)} ${'基准最终'.padEnd(10)}`;
  console.log(header);
  console.log('-'.repeat(80));
  
  for (const r of results) {
    const name = r.name.slice(7).padEnd(30);
    const status = (r.status || '?').padEnd(8);
    const count = String(r.count ?? '-').padEnd(8);
    const ov = r.overallReturnLast !== undefined ? r.overallReturnLast.toFixed(4) : '-';
    const bf = r.benchmarkFirst !== undefined ? r.benchmarkFirst.toFixed(4) : '-';
    const bl = r.benchmarkLast !== undefined ? r.benchmarkLast.toFixed(4) : '-';
    console.log(`${name} ${status} ${count} ${ov.padEnd(12)} ${bf.padEnd(10)} ${bl.padEnd(10)}`);
  }
  
  fs.writeFileSync(OUT_FILE, JSON.stringify(results.map(r => ({
    name: r.name, file: r.backtestId, status: r.status,
    count: r.count, overallReturnLast: r.overallReturnLast,
    benchmarkFirst: r.benchmarkFirst, benchmarkLast: r.benchmarkLast
  })), null, 2));
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
