import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { StrategyRunner } from './request/strategy-runner.js';

async function runBacktest(args) {
  if (!args.code) {
    return { status: 'error', message: 'run-backtest requires --code <configFile.json>' };
  }

  const cwd = process.cwd();
  const resolvedPath = path.resolve(cwd, args.code);

  if (!fs.existsSync(resolvedPath)) {
    return { status: 'error', message: `File not found: ${resolvedPath}` };
  }

  const stat = fs.statSync(resolvedPath);
  if (stat.isDirectory()) {
    return { status: 'error', message: `Expected file, got directory: ${resolvedPath}` };
  }

  const config = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  const runner = new StrategyRunner({ verbose: true });

  try {
    const result = await runner.run(config);
    if (result.status === 'error') {
      return result;
    }
    return {
      status: 'finished',
      backtest_id: result.backtest_id,
      annualReturn: result.metrics?.annualReturn ?? 0,
      totalReturn: result.metrics?.totalReturn ?? 0,
      maxDrawdown: result.metrics?.maxDrawdown ?? 0,
      sharpe: result.metrics?.sharpe ?? 0,
      sortino: result.metrics?.sortino ?? 0,
      informationRatio: result.metrics?.informationRatio ?? 0,
      winRate: result.metrics?.winRate ?? 0,
      tradeCount: result.metrics?.tradeCount ?? 0,
      avgHoldingDays: result.metrics?.avgHoldingDays ?? 0,
      raw: result.raw
    };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

async function listStrategies() {
  return { status: 'error', message: 'list-strategies not supported on 10jqka platform' };
}

async function notSupported(subcommand) {
  return { status: 'error', message: `${subcommand} not supported on 10jqka (sync platform)` };
}

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest            Run strategy backtest (sync, result returned inline)
  wait                    Not supported (sync platform, result returned in run-backtest)
  fetch                   Not supported (sync platform, result returned in run-backtest)
  list-strategies         Not supported
  list-backtests          Not supported
  get-backtest-detail     Not supported

Options:
  --code <path>        Path to strategy config (.json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
  --benchmark <id>    Benchmark index
  --help              Show this help

Example:
  node run-skill.js run-backtest --code examples/formula_strategy.json
`);
    process.exit(0);
  }

  let result;
  switch (args.subcommand) {
    case 'run-backtest':
      result = await runBacktest(args);
      break;
    case 'list-strategies':
      result = await listStrategies();
      break;
    case 'wait':
    case 'fetch':
    case 'list-backtests':
    case 'get-backtest-detail':
      result = await notSupported(args.subcommand);
      break;
    default:
      exitError(`Unknown subcommand: ${args.subcommand}`);
  }

  outputJSON(result);
  process.exit(result.status === 'finished' ? 0 : 1);
}

main().catch(e => exitError(e.message));