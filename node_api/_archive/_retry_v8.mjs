#!/usr/bin/env node
import fs from 'node:fs';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';

const ALGO_ID = 'd1d70a848592c8b66dd3c80f6e917f67';
const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v8_alpha_csi1000/strategy.py';
const MAX_ATTEMPTS = 15;

async function main() {
  console.log('=== QuantGPT v8 Retry Submit (' + MAX_ATTEMPTS + ' attempts, 30s interval) ===');
  console.log('AlgorithmId:', ALGO_ID);
  
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log('Code: ' + code.length + ' chars');

  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    const now = new Date().toISOString().slice(11, 19);
    process.stdout.write('[' + now + '] Attempt ' + i + '/' + MAX_ATTEMPTS + ' ... ');

    try {
      const ctx = await client.getStrategyContext(ALGO_ID);
      await client.saveStrategy(ALGO_ID, 'QuantGPT v8 Alpha CSI1000', code, ctx);

      const result = await client.runBacktest(ALGO_ID, code, {
        startTime: '2023-01-01', endTime: '2025-12-31',
        baseCapital: '1000000', frequency: 'day'
      }, ctx);

      console.log('\n✅ SUCCESS! backtestId=' + result.backtestId);
      console.log('Link: https://www.joinquant.com/algorithm/backtest?backtestId=' + result.backtestId);

      const stateFile = '/Users/fengzhi/Downloads/git/webcli/jqtest/.batch-state.json';
      const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      state.running = state.running || {};
      state.running['quantgpt_v8_alpha_csi1000__strategy'] = {
        name: 'quantgpt_v8_alpha_csi1000',
        version: 'strategy',
        algorithmId: ALGO_ID,
        backtestId: result.backtestId,
        startedAt: new Date().toISOString()
      };
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
      console.log('State saved to batch-state.json');
      return;
    } catch (e) {
      const msg = e.message || String(e);
      if (msg.includes('并行') || msg.includes('20000')) {
        console.log('⏳ parallel limit');
      } else {
        console.log('❌ ' + msg.slice(0, 100));
      }
      await new Promise(r => setTimeout(r, 30000));
    }
  }
  console.log('\n❌ Max attempts reached, still blocked');
  console.log('Manual: https://www.joinquant.com/algorithm/index/edit?algorithmId=' + ALGO_ID);
}

main().catch(e => console.error(e));
