#!/usr/bin/env node
/**
 * Check v5 backtest status
 */
import { JoinQuantStrategyClient } from './examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './examples/joinquant_strategy/request/ensure-session.js';

const ALGORITHM_ID = '55e5ba0f06e5a74d07626aba693f318f';
const BACKTEST_ID = '2c055fa2f9a0a3bba08550299128c4c7';

async function main() {
  console.log('=== v5 Backtest Check ===');
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(ALGORITHM_ID);
  
  console.log('\n[1] getBacktestResult...');
  try {
    const result = await client.getBacktestResult(BACKTEST_ID, context);
    console.log('status:', result.status);
    console.log('code:', result.code);
    console.log('msg:', result.msg);
    if (result.data) {
      const d = result.data;
      console.log('state:', d.state);
      if (d.result) {
        console.log('result keys:', Object.keys(d.result));
        if (d.result.summary) console.log('summary:', JSON.stringify(d.result.summary, null, 2));
        if (d.result.backtest) console.log('backtest:', JSON.stringify(d.result.backtest, null, 2));
      }
      try {
        const full = await client.getFullReport(BACKTEST_ID, context);
        console.log('\n[2] Full report available:', full ? Object.keys(full).slice(0,10) : 'null');
      } catch(e) {
        console.log('[2] Full report error:', e.message.slice(0,200));
      }
    }
  } catch (err) {
    console.error('Error:', err.message.slice(0,500));
  }
}
main();
