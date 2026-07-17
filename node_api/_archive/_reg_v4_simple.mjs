/**
 * Quick v4 backtest runner
 * Uses existing strategy code + runs via API directly
 * Avoids creating new strategy (no browser needed)
 */
import { loadJson, JoinQuantStrategyClient } from './joinquant_strategy/request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './joinquant_strategy/request/ensure-session.js';
import { SESSION_FILE } from './joinquant_strategy/paths.js';
import fs from 'node:fs';

const STRATEGY_FILE = '/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v4_alpha_csi1000/strategy.py';
const STRATEGY_NAME = 'quantgpt_v4_alpha_csi1000';

// Use the existing algorithmId from the last successful save
const ALGORITHM_IDS = [
  '13817ba5e021305fe9b25d7c94d23bcb',
  'f9c92ca3df916b6fa31354de9d55f8aa',
];

const BACKTEST_CONFIG = {
  startTime: '2023-01-01', endTime: '2025-12-31',
  baseCapital: '1000000', frequency: 'day',
};

async function tryRun(algorithmId, code, context) {
  console.log(`\n  Trying algorithmId=${algorithmId}...`);
  try {
    client = new JoinQuantStrategyClient();
    const buildResult = await client.runBacktest(algorithmId, code, BACKTEST_CONFIG, context);
    if (buildResult && buildResult.backtestId) {
      return buildResult;
    }
  } catch (e) {
    console.log(`    Failed: ${e.message.slice(0, 120)}`);
  }
  return null;
}

async function main() {
  console.log('='.repeat(60));
  console.log('v4: Quick Backtest Runner');
  console.log('='.repeat(60));

  const code = fs.readFileSync(STRATEGY_FILE, 'utf8');
  console.log(`Code: ${code.length} chars`);

  await ensureJoinQuantSession({ headed: false, headless: true });

  const sessionData = loadJson(SESSION_FILE);
  const client = new JoinQuantStrategyClient();

  for (const aid of ALGORITHM_IDS) {
    try {
      console.log(`\n[1] Fetching context for ${aid}...`);
      const context = await client.getStrategyContext(aid);
      console.log(`    token=OK userId=${context.userId} name=${context.name}`);

      console.log(`[2] Saving code...`);
      const saveResult = await client.saveStrategy(aid, STRATEGY_NAME, code, context);
      console.log(`    Save status: ${saveResult.status}`);

      console.log(`[3] Running backtest...`);
      const buildResult = await client.runBacktest(aid, code, BACKTEST_CONFIG, context);
      console.log(`    Backtest ID: ${buildResult.backtestId}`);
      console.log(`    Status: ${buildResult.status} msg: ${buildResult.msg || 'OK'}`);

      const jqUrl = `https://www.joinquant.com/algorithm/backtest?backtestId=${buildResult.backtestId}`;
      console.log(`    🔗 ${jqUrl}`);

      // Poll
      console.log(`\n[4] Polling...`);
      const maxTries = 20;
      for (let i = 0; i < maxTries; i++) {
        await new Promise(r => setTimeout(r, 30000));
        try {
          const stats = await client.getBacktestStats(buildResult.backtestId);
          process.stdout.write('.');
          if (stats?.data) {
            const d = stats.data;
            if (d.report_done_seconds || d.annual_return !== undefined) {
              console.log('\n✅ Done!');
              console.log('\n=== KEY METRICS ===');
              ['annual_return','total_return','max_drawdown','sharpe','alpha','beta','volatility','information_ratio','win_rate'].forEach(k => {
                if (d[k] !== undefined) console.log(`  ${k}: ${typeof d[k] === 'number' ? d[k].toFixed(4) : d[k]}`);
              });

              const report = await client.getFullReport(buildResult.backtestId, {});
              client.writeArtifact(`backtest-v4-simple-${buildResult.backtestId}`, report);
              
              // Also dump log to check for errors
              if (report.log && report.log.logArr) {
                const errors = report.log.logArr.filter(l => l.includes('ERROR'));
                if (errors.length > 0) console.log(`\n⚠️ Errors in log (${errors.length}):`);
                errors.slice(0, 3).forEach(e => console.log(`  ${e.slice(0, 300)}...`));
              }
              return;
            }
          }
        } catch (e) {
          process.stdout.write('x');
        }
      }
      console.log('\n    Poll timeout');
    } catch (e) {
      console.log(`    ❌ ${e.message.slice(0, 200)}`);
    }
  }
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
