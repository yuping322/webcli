#!/usr/bin/env node
/**
 * Submit QuantGPT v6 Alpha to JQ for 3-year backtest
 * 
 * v6 vs v5 fixes:
 *   1. 09:40 rebalance (avoid limit-up @14:00)
 *   2. No 52-week filter (killed too many stocks)
 *   3. monthday=1 (simpler than monthday=3)
 *   4. get_money_flow with close*volume fallback
 *   5. Only S/A+ grade factors: flow(40)+atr(25)+pb(20)+davol(15)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JoinQuantStrategyClient } from './examples/joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './examples/joinquant_strategy/request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v6_alpha_csi1000/strategy.py';
const ALGORITHM_ID = '55e5ba0f06e5a74d07626aba693f318f';

const BACKTEST_CONFIG = {
  startTime: '2023-01-01',
  endTime: '2025-12-31',
  baseCapital: '1000000',
  frequency: 'day'
};

async function main() {
  console.log('='.repeat(70));
  console.log('QuantGPT v6 Alpha - CSI1000 3年回测提交');
  console.log('='.repeat(70));
  console.log(`\n策略文件: ${STRATEGY_FILE}`);
  console.log(`算法ID: ${ALGORITHM_ID}`);
  console.log(`周期: ${BACKTEST_CONFIG.startTime} ~ ${BACKTEST_CONFIG.endTime}`);

  if (!fs.existsSync(STRATEGY_FILE)) {
    console.error(`\n❌ 策略文件不存在: ${STRATEGY_FILE}`);
    process.exit(1);
  }

  // Step 1: Ensure session
  console.log('\n[1/5] 确保 Session 有效...');
  await ensureJoinQuantSession({ headed: false, headless: true });
  const client = new JoinQuantStrategyClient();

  // Step 2: Read strategy code
  console.log('\n[2/5] 读取策略代码...');
  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log(`代码长度: ${code.length} 字符`);

  // Step 3: Get strategy context
  console.log('\n[3/5] 获取策略上下文...');
  let context;
  try {
    context = await client.getStrategyContext(ALGORITHM_ID);
    console.log(`策略名称: ${context.name || 'N/A'}`);
  } catch (err) {
    console.error(`\n❌ 获取上下文失败: ${err.message}`);
    console.log('请先在 JQ 平台手动创建策略（算法ID可能不存在）');
    process.exit(1);
  }

  // Step 4: Save strategy code
  console.log('\n[4/5] 保存策略到 JQ 平台...');
  try {
    await client.saveStrategy(ALGORITHM_ID, context.name || 'QuantGPT v6 Alpha CSI1000', code, context);
    console.log('策略已保存');
  } catch (err) {
    console.error(`\n❌ 保存策略失败: ${err.message}`);
    process.exit(1);
  }

  // Step 5: Run backtest
  console.log('\n[5/5] 运行回测...');
  console.log(`  起始: ${BACKTEST_CONFIG.startTime}`);
  console.log(`  结束: ${BACKTEST_CONFIG.endTime}`);
  console.log(`  资金: ${BACKTEST_CONFIG.baseCapital}`);

  let buildResult;
  try {
    buildResult = await client.runBacktest(ALGORITHM_ID, code, BACKTEST_CONFIG, context);
  } catch (err) {
    console.error(`\n❌ 启动回测失败: ${err.message}`);
    process.exit(1);
  }

  const backtestId = buildResult.backtestId;
  console.log(`\n回测已启动! ID: ${backtestId}`);
  console.log(`JQ链接: https://www.joinquant.com/algorithm/backtest?backtestId=${backtestId}`);

  // Step 6: Poll for results
  console.log('\n等待回测完成（3年周期约需20分钟）...\n');
  const maxAttempts = 360;  // ~30 minutes at 5s intervals
  const pollMs = 5000;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await new Promise(resolve => setTimeout(resolve, pollMs));

    try {
      const result = await client.getBacktestResult(backtestId, context);

      if (result.status === 'error') {
        console.log(`\n❌ 回测失败: ${result.message || 'Unknown error'}`);
        break;
      }

      // Check stats for completion
      try {
        const stats = await client.getBacktestStats(backtestId, context);
        const d = stats?.data;
        if (d && (d.report_done_seconds !== undefined || d.annual_return !== undefined)) {
          console.log(`\n✅ 回测完成! (${attempt * 5}秒)`);
          console.log('\n' + '='.repeat(70));
          console.log('   关键指标:');
          console.log('='.repeat(70));

          const fmt = (v, decimals=2) => v !== undefined && v !== null 
            ? (typeof v === 'number' ? v.toFixed(decimals) : v) : 'N/A';
          
          const ann = d.annual_return != null ? d.annual_return * 100 
            : d.annualized_returns != null ? d.annualized_returns * 100 : null;
          const tot = d.total_return != null ? d.total_return * 100 : null;
          const dd  = d.max_drawdown != null ? d.max_drawdown * 100 : null;
          const alpha = d.alpha != null ? d.alpha * 100 : null;
          const win  = d.win_rate != null ? d.win_rate * 100 : null;
          
          console.log(`  年化收益:     ${fmt(ann)}%`);
          console.log(`  累计收益:     ${fmt(tot)}%`);
          console.log(`  夏普比率:     ${fmt(d.sharpe, 3)}`);
          console.log(`  最大回撤:     ${fmt(dd)}%`);
          console.log(`  Alpha:        ${fmt(alpha)}%`);
          console.log(`  Beta:         ${fmt(d.beta, 3)}`);
          console.log(`  信息比率:     ${fmt(d.information_ratio, 3)}`);
          console.log(`  胜率:         ${fmt(win)}%`);
          console.log(`  交易天数:     ${d.trading_days || 'N/A'}`);

          // Save results
          const outDir = path.join(__dirname, 'output');
          if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
          const resultFile = path.join(outDir, `v6_backtest_${Date.now()}.json`);
          fs.writeFileSync(resultFile, JSON.stringify(stats, null, 2));
          console.log(`\n  完整结果: ${resultFile}`);
          console.log(`  JQ链接: https://www.joinquant.com/algorithm/backtest?backtestId=${backtestId}`);
          
          return;
        }

        // Progress info
        if (d && d.progress !== undefined) {
          process.stdout.write(`\r  进度: ${d.progress}%`);
        } else {
          process.stdout.write(`\r  等待中... ${Math.floor(attempt * 5 / 60)}分${(attempt * 5) % 60}秒`);
        }
      } catch {
        process.stdout.write(`\r  等待中... ${Math.floor(attempt * 5 / 60)}分${(attempt * 5) % 60}秒`);
      }
    } catch (err) {
      process.stdout.write(`\r  ⚠ 查询错误: ${err.message.slice(0, 50)}`);
    }
  }

  console.log(`\n\n⚠️ 回测超时 (${maxAttempts * pollMs / 1000}秒)`);
  console.log(`请手动查看: https://www.joinquant.com/algorithm/backtest?backtestId=${backtestId}`);
}

main().catch(err => {
  console.error(`\n❌ 执行失败: ${err.message}`);
  process.exit(1);
});
