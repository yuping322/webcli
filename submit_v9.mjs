import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureJoinQuantSession } from './node_api/joinquant_strategy/request/ensure-session.js';
import { JoinQuantStrategyClient } from './node_api/joinquant_strategy/request/joinquant-strategy-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ALGO_ID = 'd1d70a848592c8b66dd3c80f6e917f67';
const STATE_FILE = path.join(__dirname, 'jqtest/.batch-state.json');

async function submitV9() {
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  
  const codePath = path.join(__dirname, 'jqtest/strategies/quantgpt_v9_alpha_csi1000/strategy.py');
  if (!fs.existsSync(codePath)) {
    console.log('❌ strategy.py not found');
    return;
  }
  const code = fs.readFileSync(codePath, 'utf8');
  console.log('✅ Strategy code loaded:', code.length, 'chars');
  
  console.log('🔍 Getting strategy context...');
  const ctx = await client.getStrategyContext(ALGO_ID);
  console.log('✅ Context obtained');
  
  console.log('💾 Saving strategy...');
  await client.saveStrategy(ALGO_ID, 'quantgpt_v9_alpha_csi1000', code, ctx);
  console.log('✅ Strategy saved');
  
  console.log('🚀 Running backtest...');
  const buildResult = await client.runBacktest(ALGO_ID, code, {
    startTime: '2023-01-01',
    endTime: '2025-12-31',
    baseCapital: '1000000',
    frequency: 'day'
  }, ctx);
  
  const backtestId = buildResult.backtestId;
  console.log('✅ Backtest started, ID:', backtestId);
  
  let state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  state.running['quantgpt_v9_alpha_csi1000__strategy'] = {
    algorithmId: ALGO_ID,
    backtestId: backtestId,
    version: 'strategy',
    submittedAt: new Date().toISOString()
  };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  console.log('✅ State updated');
  
  console.log('⏳ Waiting for results (polling every 10s)...');
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 10000));
    try {
      const result = await client.getBacktestResult(backtestId, ctx);
      const s = parseInt(result.data?.state);
      const trades = result.data?.result?.count ?? 0;
      console.log(`  poll ${i+1}: state=${s} trades=${trades}`);
      if (s === 2 || s === 3 || s === -1) {
        if (s === 2 && trades > 0) {
          const stats = await client.getBacktestStats(backtestId, ctx);
          const d = stats?.data || {};
          console.log('\n✅ DONE');
          console.log('  AnnReturn:', d.annual_algo_return || d.annual_return);
          console.log('  Sharpe:', d.sharpe);
          console.log('  MDD:', d.max_drawdown);
          console.log('  WinRatio:', d.win_ratio);
          console.log('  TotalReturn:', d.algorithm_return);
          
          state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
          state.completed['quantgpt_v9_alpha_csi1000__strategy'] = {
            status: 'done',
            algorithm_return: d.algorithm_return,
            annual_return: d.annual_return,
            annual_algo_return: d.annual_algo_return,
            sharpe: d.sharpe,
            max_drawdown: d.max_drawdown,
            win_ratio: d.win_ratio,
            trading_days: d.trading_days,
            benchmark_return: d.benchmark_return,
            version: 'strategy',
            backtestId: backtestId,
            time: new Date().toISOString()
          };
          delete state.running['quantgpt_v9_alpha_csi1000__strategy'];
          fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
        } else {
          console.log('⚠️ No trades or error');
          state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
          state.completed['quantgpt_v9_alpha_csi1000__strategy'] = {
            status: s === 3 ? 'completed-error' : 'failed',
            backtestId: backtestId,
            time: new Date().toISOString()
          };
          delete state.running['quantgpt_v9_alpha_csi1000__strategy'];
          fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
        }
        console.log('✅ State saved');
        return;
      }
    } catch(e) {
      console.log(`  poll ${i+1}: ${e.message.slice(0,80)}`);
    }
  }
  console.log('⚠️ Timeout after 10 min');
}

submitV9().catch(e => console.error('❌ Fatal:', e));
