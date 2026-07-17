#!/usr/bin/env node
import { JoinQuantStrategyClient } from './examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './examples/joinquant_strategy/request/ensure-session.js';

const ALGORITHM_ID = '55e5ba0f06e5a74d07626aba693f318f';
const BACKTEST_ID = '2c055fa2f9a0a3bba08550299128c4c7';

async function main() {
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(ALGORITHM_ID);
  
  console.log('\nWaiting for backtest to finish (state=1 = running)...');
  
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 5000));
    
    const result = await client.getBacktestResult(BACKTEST_ID, context);
    const state = result.data?.state;
    const overallReturn = result.data?.result?.overallReturn;
    
    process.stdout.write(`\rState: ${state}  overallReturn: ${overallReturn}     `);
    
    if (state === '0' || state === 0 || (overallReturn !== undefined && overallReturn !== null)) {
      console.log('\n\n✅ Backtest completed!');
      
      // Try full report
      try {
        const full = await client.getFullReport(BACKTEST_ID, context);
        const summary = full.summary || {};
        console.log('\n=== SUMMARY ===');
        for (const [k, v] of Object.entries(summary)) {
          if (v !== undefined && v !== null) {
            console.log(`  ${k}: ${typeof v === 'number' ? v.toFixed(4) : v}`);
          }
        }
        
        // Also show results
        const rd = full.resultData || {};
        console.log('\n=== RESULT DATA KEYS ===');
        console.log(Object.keys(rd).slice(0,20));
        
        if (rd.overallReturn !== undefined) console.log(`overallReturn: ${rd.overallReturn}`);
        if (rd.annualizedReturns !== undefined) console.log(`annualizedReturns: ${rd.annualizedReturns}`);
        if (rd.sharpe !== undefined) console.log(`sharpe: ${rd.sharpe}`);
        if (rd.maxDrawdown !== undefined) console.log(`maxDrawdown: ${rd.maxDrawdown}`);
      } catch(e) {
        console.log('Full report error:', e.message.slice(0,200));
      }
      return;
    }
    
    if (state === '3' || state === 3) {
      console.log('\n\n❌ Backtest failed!');
      return;
    }
  }
  
  console.log('\n\nTimeout waiting for backtest');
}
main();
