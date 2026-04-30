#!/usr/bin/env node
import fs from 'node:fs';
import { runStrategyWorkflow, runRealtimeSelection, runHistoricalSelection } from './request/strategy-runner.js';
import { GuornStrategyClient, FACTOR_IDS } from './request/guorn-strategy-client.js';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';

const args = parseArgs(process.argv.slice(2));

if (args.help) {
  console.log(`
Usage: node run-skill.js [command] [options]

Commands:
  run-backtest        Run strategy backtest (code or formula)
  list-strategies     List available strategies
  realtime            Run realtime stock selection
  history             Run historical stock selection
  factors             List available factor IDs from /stock/meta

Options:
  --code <path>       Path to strategy code (.py) or config (.json) file
  --start <date>      Backtest start date (YYYY-MM-DD)
  --end <date>        Backtest end date (YYYY-MM-DD)
  --benchmark <name>  Benchmark: hs300 (default), zz500, zz1000
  --cost <rate>       Transaction cost (single side), default: 0.002
  --count <n>         Max stock count, default: 10
  --period <n>        Rebalance period (trading days), default: 20
  --rank <factorId>   Rank factor ID (from 'factors' command)
  --date <date>       Date for historical selection (YYYY-MM-DD)
  --headed            Run browser in headed mode
  --force-refresh     Force refresh session

Examples:
  # List available factors
  node run-skill.js factors

  # List strategies
  node run-skill.js list-strategies

  # Run backtest (last year, ROA factor)
  node run-skill.js run-backtest --start 2025-04-01 --end 2026-04-01 --rank "${FACTOR_IDS.ROA}"

  # Run backtest with config file
  node run-skill.js run-backtest --code strategy.json --start 2025-04-01 --end 2026-04-01

  # Run realtime selection
  node run-skill.js realtime --code strategy.json

  # Run historical selection
  node run-skill.js history --code strategy.json --date 2025-01-01
`);
  process.exit(0);
}

function loadStrategyConfig(filePath) {
  if (!filePath) return null;
  if (!fs.existsSync(filePath)) {
    exitError(`Strategy file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function convertPercentageString(value) {
  if (typeof value === 'string' && value.includes('%')) {
    const num = parseFloat(value.replace(/%/g, ''));
    if (!isNaN(num)) {
      return num / 100;
    }
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const num = parseFloat(value);
    if (!isNaN(num)) {
      return num;
    }
  }
  return value;
}

function mapMetricsToCamelCase(summary) {
  return {
    annualReturn: convertPercentageString(summary.winsorize_annual ?? summary.annual_return),
    totalReturn: convertPercentageString(summary.total_return),
    maxDrawdown: summary.max_drawdown != null 
      ? convertPercentageString(summary.max_drawdown) 
      : (summary.maxdrop_day != null ? summary.maxdrop_day / 100 : null),
    sharpe: convertPercentageString(summary.sharpe),
    sortino: convertPercentageString(summary.sortino),
    informationRatio: convertPercentageString(summary.year_information_ratio ?? summary.information_ratio),
    alpha: convertPercentageString(summary.alpha),
    beta: convertPercentageString(summary.beta),
    winRate: convertPercentageString(summary.win_ratio ?? summary.winRate),
    volatility: convertPercentageString(summary.volatility),
    tradeCount: summary.trade_count ?? summary.tradeCount ?? summary.sell_count,
    avgHoldingDays: summary.avg_holding_days ?? summary.avgHoldingDays,
    elapsedSeconds: summary.elapsed_seconds
  };
}

async function main() {
  const subcommand = args.subcommand || 'run-backtest';

  const strategyConfig = loadStrategyConfig(args.code);

  try {
    let result;

    switch (subcommand) {
      case 'factors': {
        const client = new GuornStrategyClient();
        const meta = await client.getStockMeta();
        const measures = [];
        function collectMeasures(node) {
          if (!node) return;
          if (node.id && node.name) measures.push({ id: node.id, name: node.name });
          if (node.values) node.values.forEach(collectMeasures);
        }
        if (meta.data?.measures) meta.data.measures.forEach(collectMeasures);
        console.log(`\nAvailable factors (${measures.length} total):\n`);
        measures.forEach(m => console.log(`  ${m.id.padEnd(50)} ${m.name}`));
        break;
      }

      case 'list-strategies':
        outputJSON({ status: 'error', message: 'list-strategies not supported on guorn platform (strategies are computed dynamically, not saved)' });
        break;

      case 'run-backtest': {
        const cfg = strategyConfig || {};

        if (args.rank) {
          cfg.ranks = [{ id: args.rank, weight: 1.0, asc: false, industry: 0 }];
        }
        if (args.count) cfg.count = String(args.count);
        if (args.period) cfg.period = Number(args.period);

        const backtestConfig = {
          startTime: args.start,
          endTime: args.end,
          benchmark: args.benchmark || 'hs300',
          transactionCost: args.cost ? Number(args.cost) : 0.002
        };

        const backtestResult = await runStrategyWorkflow({
          strategyConfig: cfg,
          backtestConfig,
          headed: args.headed,
          forceRefresh: args.forceRefresh
        });

        const mappedMetrics = mapMetricsToCamelCase(backtestResult.summary);
        outputJSON({
          status: 'finished',
          backtest_id: backtestResult.backtestId || 'guorn-backtest',
          resultPath: backtestResult.resultPath,
          ...mappedMetrics,
          raw: backtestResult
        });
        break;
      }

      case 'realtime': {
        if (!strategyConfig) {
          exitError('Strategy config required for realtime selection (--code)');
        }
        result = await runRealtimeSelection({
          strategyConfig,
          headed: args.headed,
          forceRefresh: args.forceRefresh
        });
        outputJSON({
          status: 'finished',
          stocks: result.stocks,
          resultPath: result.resultPath
        });
        break;
      }

      case 'history': {
        if (!strategyConfig) {
          exitError('Strategy config required for historical selection (--code)');
        }
        if (!args.date) {
          exitError('--date required for historical selection');
        }
        result = await runHistoricalSelection({
          strategyConfig,
          date: args.date,
          headed: args.headed,
          forceRefresh: args.forceRefresh
        });
        outputJSON({
          status: 'finished',
          date: result.date,
          stocks: result.stocks,
          resultPath: result.resultPath
        });
        break;
      }

      case 'wait':
      case 'fetch':
        outputJSON({ status: 'error', message: `${subcommand} not supported on guorn (sync platform)` });
        break;

      case 'list-backtests':
      case 'get-backtest-detail':
        outputJSON({ status: 'error', message: `${subcommand} not implemented on guorn` });
        break;

      default:
        exitError(`Unknown subcommand: ${subcommand}`);
    }
  } catch (err) {
    exitError(err.message);
  }
}

main();
