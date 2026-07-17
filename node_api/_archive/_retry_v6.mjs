#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from './examples/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './examples/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ALGO_ID = '55e5ba0f06e5a74d07626aba693f318f';
const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v6_alpha_csi1000/strategy.py';
const MAX_ATTEMPTS = 10;

async function main() {
  console.log('=== v6 Retry Submit (up to ' + MAX_ATTEMPTS + ' attempts, 30s interval) ===');
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log('Strategy code: ' + code.length + ' chars');

  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    const now = new Date().toISOString().slice(11, 19);
    process.stdout.write(`[${now}] Attempt ${i}/${MAX_ATTEMPTS} ... `);

    try {
      const ctx = await client.getStrategyContext(ALGO_ID);
      await client.saveStrategy(ALGO_ID, 'QuantGPT v6 Alpha CSI1000', code, ctx);

      const result = await client.runBacktest(ALGO_ID, code, {
        startTime: '2023-01-01', endTime: '2025-12-31',
        baseCapital: '1000000', frequency: 'day'
      }, ctx);

      console.log('✅ SUCCESS! backtestId=' + result.backtestId);
      console.log('Link: https://www.joinquant.com/algorithm/backtest?backtestId=' + result.backtestId);
      
      // Save to state
      const stateFile = '/Users/fengzhi/Downloads/git/webcli/jqtest/.batch-state.json';
      const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      state.running = state.running || {};
      state.running['quantgpt_v6_alpha_csi1000__strategy'] = {
        name: 'quantgpt_v6_alpha_csi1000',
        version: 'strategy',
        algorithmId: ALGO_ID,
        backtestId: result.backtestId,
        startedAt: new Date().toISOString()
      };
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
      console.log('State saved to batch-state.json');
      
      return;
    } catch (e) {
      if (e.message.includes('并行')) {
        console.log('⏳ parallel limit');
        await new Promise(r => setTimeout(r, 30000));
      } else {
        console.log('❌ ' + e.message.slice(0, 80));
        await new Promise(r => setTimeout(r, 30000));
      }
    }
  }
  console.log('❌ Max attempts reached, still blocked');
  console.log('Manual check: https://www.joinquant.com/algorithm/index/edit?algorithmId=' + ALGO_ID);
}

main().catch(e => console.error(e.message));
