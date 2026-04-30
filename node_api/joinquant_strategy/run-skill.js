#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { runStrategyWorkflow } from './request/strategy-runner.js';
import { JoinQuantStrategyClient } from './request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './request/ensure-session.js';

async function runBacktest(args) {
  const { id, code, start, end, capital, freq, noWait, maxWait, pollInterval } = args;

  if (!id) exitError('Missing --id');
  if (!code) exitError('Missing --code');

  const codeFilePath = code;
  if (!fs.existsSync(codeFilePath)) {
    exitError(`Strategy file not found: ${codeFilePath}`);
  }

  const codeContent = fs.readFileSync(codeFilePath, 'utf8');

  if (noWait) {
    await ensureJoinQuantSession({});
    const client = new JoinQuantStrategyClient();

    const context = await client.getStrategyContext(id);
    await client.saveStrategy(id, context.name, codeContent, context);

    console.log(`Syncing code to JoinQuant for strategy ${id}...`);

    const buildResult = await client.runBacktest(id, codeContent, {
      startTime: start || '2021-01-01',
      endTime: end || '2025-03-28',
      baseCapital: capital || '100000',
      frequency: freq || 'day'
    }, context);

    const backtestId = buildResult.backtestId;
    console.log(`Backtest submitted! ID: ${backtestId}`);

    outputJSON({ status: 'submitted', backtest_id: backtestId, algorithm_id: id });
  } else {
    const result = await runStrategyWorkflow({
      algorithmId: id,
      codeFilePath,
      startTime: start || '2021-01-01',
      endTime: end || '2025-03-28',
      baseCapital: capital || '100000',
      frequency: freq || 'day',
      maxWait: maxWait || 600,
      pollInterval: pollInterval || 5
    });

    outputJSON({
      status: 'finished',
      backtest_id: result.backtestId,
      ...result.summary
    });
  }
}

async function waitBacktest(args) {
  const { id, backtestId, maxWait, pollInterval } = args;

  if (!backtestId) exitError('Missing --backtest-id');
  if (!id) exitError('Missing --id');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(id);

  const maxWaitMs = (maxWait || 600) * 1000;
  const intervalMs = (pollInterval || 15) * 1000;
  const startTime = Date.now();

  console.log(`Polling backtest ${backtestId} every ${pollInterval || 15}s, max ${maxWait || 600}s...`);

  while (Date.now() - startTime < maxWaitMs) {
    // Check stats API to detect completion (most reliable indicator)
    try {
      const stats = await client.getBacktestStats(backtestId, context);
      const statsData = stats?.data;
      if (statsData && typeof statsData === 'object') {
        const keys = Object.keys(statsData);
        if (keys.length > 0 && (keys.includes('report_done_seconds') || keys.includes('annual_return') || keys.includes('total_return'))) {
          const elapsed = (Date.now() - startTime) / 1000;
          outputJSON({ status: 'finished', backtest_id: backtestId, elapsed_seconds: elapsed });
          return;
        }
      }
    } catch (e) {
      // Stats not ready yet
    }

    // Also check state from backtest result for logging
    try {
      const result = await client.getBacktestResult(backtestId, context);
      const state = result.data?.state;
      console.log(`[State: ${state}]`);
    } catch (e) {
      console.log(`[checking...]`);
    }

    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }

  exitError('Timeout waiting for backtest', 2);
}

async function fetchResults(args) {
  const { id, backtestId } = args;

  if (!backtestId) exitError('Missing --backtest-id');
  if (!id) exitError('Missing --id');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(id);

  console.log(`Fetching full report for backtest ${backtestId}...`);
  const fullReport = await client.getFullReport(backtestId, context);

  outputJSON({
    status: 'finished',
    backtest_id: backtestId,
    ...fullReport.summary
  });
}

async function listStrategies(args) {
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  console.log('Fetching strategies...');
  const strategies = await client.listStrategies();

  outputJSON({
    status: 'finished',
    strategies: strategies.map(s => ({
      id: s.id || s.algorithm_id,
      name: s.name
    }))
  });
}

async function listBacktests(args) {
  const { id } = args;

  if (!id) exitError('Missing --id');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  console.log(`Fetching backtests for strategy ${id}...`);
  const backtests = await client.getBacktests(id);

  outputJSON(backtests);
}

async function getBacktestDetail(args) {
  const { id, backtestId } = args;

  if (!backtestId) exitError('Missing --backtest-id');
  if (!id) exitError('Missing --id');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const context = await client.getStrategyContext(id);

  console.log(`Fetching backtest detail for ${backtestId}...`);

  const [result, stats] = await Promise.all([
    client.getBacktestResult(backtestId, context),
    client.getBacktestStats(backtestId, context)
  ]);

  const resultData = result.data?.result || {};
  const statsData = stats.data || {};

  outputJSON({
    status: 'finished',
    backtest_id: backtestId,
    backtest: resultData.backtest || {},
    summary: statsData,
    benchmark: resultData.benchmark || {},
    equityCurve: resultData.overallReturn || {}
  });
}

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
Usage: node run-skill.js <subcommand> [options]

Subcommands:
  run-backtest         Submit and run a backtest
  wait                 Wait for backtest to complete
  fetch                Fetch backtest results
  list-strategies      List all strategies
  list-backtests       List backtests for a strategy
  get-backtest-detail  Get detailed backtest info

Options:
  --id <id>           Algorithm/Strategy ID
  --code <path>        Path to strategy file (.py or .json)
  --start <date>      Start date (YYYY-MM-DD)
  --end <date>        End date (YYYY-MM-DD)
  --capital <num>     Initial capital
   --freq <freq>       Frequency: day, minute
  --backtest-id <id>  Backtest ID
  --no-wait           Async submit, don't wait
  --max-wait <sec>    Max wait seconds (default: 600)
  --poll-interval <sec> Poll interval (default: 15)
  --help              Show this help
`);
    process.exit(0);
  }

  try {
    switch (args.subcommand) {
      case 'run-backtest':
        await runBacktest(args);
        break;
      case 'wait':
        await waitBacktest(args);
        break;
      case 'fetch':
        await fetchResults(args);
        break;
      case 'list-strategies':
        await listStrategies(args);
        break;
      case 'list-backtests':
        await listBacktests(args);
        break;
      case 'get-backtest-detail':
        await getBacktestDetail(args);
        break;
      default:
        exitError(`Unknown subcommand: ${args.subcommand}`);
    }
  } catch (err) {
    exitError(err.message);
  }
}

main();