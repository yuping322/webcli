#!/usr/bin/env node
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { runStrategyWorkflow } from './request/strategy-runner.js';
import { THSQuantClient } from './request/thsquant-client.js';
import { ensureTHSQuantSession } from './request/ensure-session.js';

const SUB_COMMANDS = [
  'run-backtest', 'wait', 'fetch',
  'list-strategies', 'list-backtests', 'get-backtest-detail'
];

async function getClient() {
  const credentials = {
    username: process.env.THSQUANT_USERNAME,
    password: process.env.THSQUANT_PASSWORD
  };
  const auth = await ensureTHSQuantSession(credentials);
  return new THSQuantClient({ cookies: auth.cookies });
}

async function runBacktest(args) {
  const { id, code, start, end, capital, freq, benchmark, noWait } = args;

  if (!code) {
    return { status: 'error', message: 'run-backtest requires --code <strategyFile>' };
  }

  const result = await runStrategyWorkflow({
    algoId: id,
    strategyName: args.name,
    codeFilePath: code,
    beginDate: start || '2021-01-01',
    endDate: end || '2025-03-28',
    capitalBase: capital || '100000',
    frequency: freq || 'DAILY',
    benchmark: benchmark || '000300.SH',
    createNew: !id,
    headed: !!args.headed
  });

  const s = result.summary;
  return {
    status: 'finished',
    backtest_id: s.backtestId,
    algo_id: s.algoId,
    annualReturn: s.annualReturn,
    totalReturn: s.totalReturn,
    maxDrawdown: s.maxDrawdown,
    sharpe: s.sharpe,
    sortino: s.sortino,
    alpha: s.alpha,
    beta: s.beta,
    informationRatio: s.informationRatio,
    winRate: s.winRate,
    tradeCount: s.tradeCount,
    volatility: s.volatility,
    period: s.period,
    capitalBase: s.capitalBase,
    frequency: s.frequency,
    benchmark: s.benchmark,
    elapsed_seconds: null,
    raw: result
  };
}

async function wait(args) {
  const { id, backtestId, maxWait, pollInterval } = args;

  if (!backtestId) {
    return { status: 'error', message: 'wait requires --backtest-id <id>' };
  }

  const client = await getClient();

  const start = Date.now();
  const maxWaitMs = (maxWait || 600) * 1000;
  const intervalMs = (pollInterval || 15) * 1000;

  let lastProgress = -1;
  while (Date.now() - start < maxWaitMs) {
    const status = await client.pollBacktestStatus(backtestId);
    const progress = status.progress || 0;

    if (status.status === 'SUCCESS') {
      return {
        status: 'finished',
        backtest_id: backtestId,
        elapsed_seconds: (Date.now() - start) / 1000
      };
    }
    if (status.status === 'FAILED' || status.status === 'ERROR') {
      return {
        status: 'failed',
        backtest_id: backtestId,
        error: status.error || '回测失败',
        elapsed_seconds: (Date.now() - start) / 1000
      };
    }

    if (progress !== lastProgress) {
      console.warn(`[${status.status || 'RUNNING'}] Progress: ${progress}%`);
      lastProgress = progress;
    }

    await new Promise(r => setTimeout(r, intervalMs));
  }

  return {
    status: 'timeout',
    backtest_id: backtestId,
    elapsed_seconds: (Date.now() - start) / 1000
  };
}

async function fetchResults(args) {
  const { backtestId } = args;

  if (!backtestId) {
    return { status: 'error', message: 'fetch requires --backtest-id <id>' };
  }

  const client = await getClient();
  const report = await client.getFullReport(backtestId);
  const perf = report.detail?.performance || report.performance || {};

  return {
    status: 'finished',
    backtest_id: backtestId,
    totalReturn: perf.yield,
    annualReturn: perf.annual_yield,
    benchmarkReturn: perf.benchmark_yield,
    maxDrawdown: perf.max_drawdown,
    sharpe: perf.sharpe_ratio,
    sortino: perf.sortino,
    alpha: perf.alpha,
    beta: perf.beta,
    informationRatio: perf.information_ratio,
    winRate: perf.win_rate,
    tradeCount: report.tradeLog?.length || 0,
    volatility: perf.volatility,
    raw: report
  };
}

async function listStrategies(args) {
  const client = await getClient();
  const strategies = await client.listStrategies();

  return {
    status: 'finished',
    strategies: strategies.map(s => ({
      id: s.id,
      name: s.name,
      backtestCount: s.backtestCount,
      latestBacktestId: s.latestBacktestId,
      modified: s.modified
    })),
    raw: strategies
  };
}

async function listBacktests(args) {
  const { id } = args;

  if (!id) {
    return { status: 'error', message: 'list-backtests requires --id <algoId>' };
  }

  const client = await getClient();
  const backtests = await client.listBacktests(id, 1, 50);

  return {
    status: 'finished',
    backtests: backtests.map(b => ({
      id: b.backtest_id || b._id || b.id,
      status: b.status,
      createdAt: b.created_time || b.create_time,
      beginDate: b.begin_date,
      endDate: b.end_date
    })),
    raw: backtests
  };
}

async function getBacktestDetail(args) {
  const { backtestId } = args;

  if (!backtestId) {
    return { status: 'error', message: 'get-backtest-detail requires --backtest-id <id>' };
  }

  const client = await getClient();
  const info = await client.getBacktestInfo(backtestId);
  const detail = await client.getBacktestDetail(backtestId);

  return {
    status: 'finished',
    backtest_id: backtestId,
    info,
    detail,
    raw: { info, detail }
  };
}

async function main() {
  const args = parseArgs();

  if (!args.subcommand) {
    console.log(`
Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest          Run strategy backtest
  wait                  Wait for backtest to complete
  fetch                 Fetch backtest results
  list-strategies       List all strategies
  list-backtests        List backtests for a strategy
  get-backtest-detail   Get detailed info for a backtest

Options:
  --code <path>         Strategy file (.py) or config (.json)
  --id <algoId>         Strategy ID (reuse existing or create new)
  --name <name>         Business name for the strategy
  --start <date>        Backtest start date (YYYY-MM-DD)
  --end <date>          Backtest end date (YYYY-MM-DD)
  --capital <num>       Initial capital
  --freq <freq>         Frequency: day, minute, DAILY, 1d, 1h, 1m
  --benchmark <id>      Benchmark index
  --backtest-id <id>    Backtest ID (for wait/fetch/detail)
  --max-wait <seconds>  Max wait time (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --headed              Run browser in headed mode
  --no-wait             Submit backtest without waiting

Examples:
  node run-skill.js run-backtest --code strategy.py --name my_strategy
  node run-skill.js run-backtest --code strategy.py --id 67c935e607887b957629ad72
  node run-skill.js wait --backtest-id <id>
  node run-skill.js fetch --backtest-id <id>
  node run-skill.js list-strategies
  node run-skill.js list-backtests --id <algoId>
  node run-skill.js get-backtest-detail --backtest-id <id>
`);
    process.exit(0);
  }

  if (!SUB_COMMANDS.includes(args.subcommand)) {
    exitError(`Unknown subcommand: ${args.subcommand}. Valid: ${SUB_COMMANDS.join(', ')}`);
  }

  let result;
  switch (args.subcommand) {
    case 'run-backtest':
      result = await runBacktest(args);
      break;
    case 'wait':
      result = await wait(args);
      break;
    case 'fetch':
      result = await fetchResults(args);
      break;
    case 'list-strategies':
      result = await listStrategies(args);
      break;
    case 'list-backtests':
      result = await listBacktests(args);
      break;
    case 'get-backtest-detail':
      result = await getBacktestDetail(args);
      break;
  }

  outputJSON(result);
}

main().catch(e => exitError(e.message));