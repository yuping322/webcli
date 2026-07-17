#!/usr/bin/env node
/**
 * Diagnose v5 backtest - get logs and full details
 */
import fs from 'node:fs';
import { JoinQuantStrategyClient } from './examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './examples/joinquant_strategy/request/ensure-session.js';

const ALGORITHM_ID = '55e5ba0f06e5a74d07626aba693f318f';
const BACKTEST_ID = '2c055fa2f9a0a3bba08550299128c4c7';

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(ALGORITHM_ID);
  
  console.log('=== v5 Full Diagnosis ===\n');
  
  // 1. Get full report
  console.log('[1] Getting full report...');
  const full = await client.getFullReport(BACKTEST_ID, context);
  
  // 2. Check logs
  if (full.log) {
    console.log(`\n[2] Log entries: ${full.log.length}`);
    // Print first 30 and last 30 log lines
    const logs = full.log;
    for (let i = 0; i < Math.min(30, logs.length); i++) {
      console.log(`  ${logs[i].slice(0, 200)}`);
    }
    if (logs.length > 60) {
      console.log(`  ... (${logs.length - 60} more lines)`);
    }
    for (let i = Math.max(0, logs.length - 30); i < logs.length; i++) {
      console.log(`  ${logs[i].slice(0, 200)}`);
    }
  }
  
  // 3. Check transactions
  if (full.transactions) {
    console.log(`\n[3] Transactions: ${full.transactions.length}`);
    if (full.transactions.length > 0) {
      console.log('   First 10:');
      full.transactions.slice(0, 10).forEach(t => {
        console.log(`    ${JSON.stringify(t).slice(0, 150)}`);
      });
      console.log('   Last 10:');
      full.transactions.slice(-10).forEach(t => {
        console.log(`    ${JSON.stringify(t).slice(0, 150)}`);
      });
    }
  }
  
  // 4. Check equity curve
  if (full.equityCurve) {
    const ec = full.equityCurve;
    console.log(`\n[4] Equity curve points: ${ec.length}`);
    if (ec.length > 0) {
      console.log('   First: ', JSON.stringify(ec[0]).slice(0, 100));
      console.log('   Last:  ', JSON.stringify(ec[ec.length-1]).slice(0, 100));
    }
  }
  
  // 5. Summary
  const summary = full.summary || {};
  console.log('\n[5] Summary metrics:');
  const keys = ['algorithm_return', 'benchmark_return', 'annual_algo_return', 'annual_bm_return', 'sharpe', 'max_drawdown', 'win_ratio', 'beta', 'alpha', 'trading_days', 'turnover_rate'];
  for (const k of keys) {
    if (summary[k] !== undefined) {
      console.log(`  ${k}: ${summary[k]}`);
    }
  }
  
  // Save for analysis
  const outFile = `/tmp/v5_diagnosis_${Date.now()}.json`;
  fs.writeFileSync(outFile, JSON.stringify(full, null, 2));
  console.log(`\nFull report saved to: ${outFile}`);
}
main();
