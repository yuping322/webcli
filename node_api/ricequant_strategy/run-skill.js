#!/usr/bin/env node
import { RiceQuantClient } from './request/ricequant-client.js';
import { ensureRiceQuantSession } from './request/ensure-session.js';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function ensureSession() {
  const credentials = {
    username: process.env.RICEQUANT_USERNAME,
    password: process.env.RICEQUANT_PASSWORD
  };
  return await ensureRiceQuantSession(credentials);
}

async function runBacktest(args) {
  const { id, code, start, end, capital, freq, benchmark, noWait } = args;

  if (!id || !code) {
    exitError('Error: --id and --code are required');
    return;
  }

  if (!fs.existsSync(code)) {
    exitError('Error: File not found: ' + code);
    return;
  }

  const strategyCode = fs.readFileSync(code, 'utf8');

  console.log('='.repeat(60));
  console.log('RiceQuant Backtest Runner');
  console.log('='.repeat(60));
  console.log('Strategy ID:', id);
  console.log('Strategy File:', code);
  console.log('Start Date:', start || '2021-01-01');
  console.log('End Date:', end || '2025-03-28');
  console.log('Initial Capital:', capital || '100000');
  console.log('Frequency:', freq || 'day');
  console.log('Benchmark:', benchmark || '000300.XSHG');
  console.log('='.repeat(60) + '\n');

  try {
    console.log('1. Verifying session...');
    const { cookies } = await ensureSession();
    console.log('   Session OK (' + cookies.length + ' cookies)');

    const client = new RiceQuantClient({ cookies });

    console.log('\n2. Checking login status...');
    const loginStatus = await client.checkLogin();

    if (loginStatus.code !== 0) {
      exitError('Error: Session invalid after verification');
      return;
    }
    console.log('   Logged in as:', loginStatus.fullname || loginStatus.phone);

    console.log('\n3. Getting strategy context...');
    const context = await client.getStrategyContext(id);
    console.log('   Strategy name:', context.name || 'N/A');
    console.log('   Workspace ID:', context.workspaceId);

    console.log('\n4. Saving strategy code...');
    const saveResult = await client.saveStrategy(id, context.name || 'Strategy', strategyCode, context);
    console.log('   Save result:', saveResult?.message || JSON.stringify(saveResult).substring(0, 100) || 'OK');

    if (args.waitIfFull) {
      const maxRunning = parseInt(args.maxRunning || '3', 10);
      console.log(`\n5. Checking capacity (Max: ${maxRunning})...`);
      let runningCount = await client.getRunningBacktestCount();

      while (runningCount >= maxRunning) {
        process.stdout.write(`   Capacity full (${runningCount}/${maxRunning}). Waiting 10s...\r`);
        await new Promise(resolve => setTimeout(resolve, 10000));
        runningCount = await client.getRunningBacktestCount();
      }
      console.log(`   Capacity available (${runningCount}/${maxRunning}). Proceeding.`);
    }

    console.log('\n6. Starting backtest...');
    const backtestResult = await client.runBacktest(id, strategyCode, {
      startTime: start || '2021-01-01',
      endTime: end || '2025-03-28',
      baseCapital: capital || '100000',
      frequency: freq || 'day',
      benchmark: benchmark || '000300.XSHG'
    }, context);

    console.log('   Backtest result:', JSON.stringify(backtestResult).substring(0, 200));

    let backtestId = backtestResult.backtestId || backtestResult._id || backtestResult.id;
    if (typeof backtestId === 'string') {
      backtestId = backtestId.replace(/"/g, '');
    }

    if (backtestId) {
      console.log(`\n   ✓ Backtest started! ID: ${backtestId}`);

      if (noWait) {
        console.log('   --no-wait specified, skipping result polling.');
        outputJSON({ status: 'submitted', backtest_id: backtestId });
        return;
      }

      console.log('\n7. Waiting for backtest to complete...');
      let attempts = 0;
      let result = null;

      while (attempts < 60) {
        await new Promise(r => setTimeout(r, 3000));
        attempts++;

        try {
          result = await client.getBacktestResult(backtestId);

          if (!result) {
            process.stdout.write(`   [${attempts}/60] Waiting for result...\r`);
            continue;
          }

          if (result.status === 'finished' || result.progress === 100) {
            console.log('\n   ✓ Backtest completed!');
            break;
          }

          if (result.status === 'error_exit' || result.status === 'failed') {
            console.log('\n   ✗ Backtest failed:', result.exception || result.message || 'Unknown error');
            break;
          }

          const progress = result.progress || 0;
          process.stdout.write(`   [${attempts}/60] Progress: ${progress}%\r`);
        } catch (e) {
          if (e.message && (e.message.includes('network') || e.message.includes('ECONN') || e.message.includes('timeout'))) {
            process.stdout.write(`   [${attempts}/60] Network error, retrying...\r`);
          } else {
            console.log('\n   ✗ Error:', e.message);
          }
        }
      }

      if (result) {
        console.log('\n8. Generating full report...');
        const report = await client.getFullReport(backtestId);
        const reportPath = client.writeArtifact(`ricequant-backtest-${backtestId}`, report);
        console.log('   Report saved:', reportPath);

        console.log('\n' + '='.repeat(60));
        console.log('Backtest Summary');
        console.log('='.repeat(60));

        const summary = result.summary || {};
        const risk = result.risk || {};

        const output = {
          status: 'finished',
          backtest_id: backtestId,
          annualReturn: risk.annual_returns || summary.annualReturn || 0,
          totalReturn: risk.total_returns || summary.totalReturn || 0,
          maxDrawdown: risk.max_drawdown || summary.maxDrawdown || 0,
          sharpe: risk.sharpe || summary.sharpe || 'N/A',
          winRate: risk.win_rate || summary.winRate || 0,
          raw: result
        };

        outputJSON(output);
        return;
      }
    } else {
      console.log('\n   ✗ Failed to start backtest');
      console.log('   Response:', JSON.stringify(backtestResult));
      exitError('Failed to start backtest');
      return;
    }

  } catch (e) {
    exitError(e.message);
  }
}

async function wait(args) {
  const { id, backtestId, maxWait, pollInterval } = args;

  if (!backtestId) {
    exitError('Error: --backtest-id is required for wait');
    return;
  }

  const maxAttempts = Math.floor((maxWait || 600) / (pollInterval || 15));
  let attempts = 0;

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.log(`Waiting for backtest ${backtestId}...`);

    while (attempts < maxAttempts) {
      await new Promise(r => setTimeout(r, (pollInterval || 15) * 1000));
      attempts++;

      try {
        const result = await client.getBacktestResult(backtestId);

        if (!result) {
          process.stdout.write(`   [${attempts}/${maxAttempts}] Waiting...\r`);
          continue;
        }

        if (result.status === 'finished' || result.progress === 100) {
          outputJSON({
            status: 'finished',
            backtest_id: backtestId,
            elapsed_seconds: attempts * (pollInterval || 15)
          });
          return;
        }

        if (result.status === 'error_exit' || result.status === 'failed') {
          exitError('Backtest failed: ' + (result.exception || result.message || 'Unknown error'));
          return;
        }

        const progress = result.progress || 0;
        process.stdout.write(`   [${attempts}/${maxAttempts}] Progress: ${progress}%\r`);
      } catch (e) {
        if (e.message && (e.message.includes('network') || e.message.includes('ECONN') || e.message.includes('timeout'))) {
          process.stdout.write(`   [${attempts}/${maxAttempts}] Network error, retrying...\r`);
        } else {
          exitError(e.message);
          return;
        }
      }
    }

    exitError('Timeout waiting for backtest', 2);

  } catch (e) {
    exitError(e.message);
  }
}

async function fetch(args) {
  const { id, backtestId } = args;

  if (!backtestId) {
    exitError('Error: --backtest-id is required for fetch');
    return;
  }

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.log(`Fetching backtest result ${backtestId}...`);

    const result = await client.getBacktestResult(backtestId);
    const summary = result?.summary || {};
    const risk = result?.risk || {};

    outputJSON({
      status: 'finished',
      backtest_id: backtestId,
      annualReturn: risk.annual_returns || summary.annualReturn || 0,
      totalReturn: risk.total_returns || summary.totalReturn || 0,
      maxDrawdown: risk.max_drawdown || summary.maxDrawdown || 0,
      sharpe: risk.sharpe || summary.sharpe || 'N/A',
      winRate: risk.win_rate || summary.winRate || 0,
      raw: result
    });

  } catch (e) {
    exitError(e.message);
  }
}

async function listStrategies(args) {
  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.log('Fetching strategies...');

    const strategies = await client.listStrategies();

    outputJSON({
      status: 'finished',
      strategies: strategies.map(s => ({
        id: s.id,
        name: s.name,
        workspaceId: s.workspaceId
      }))
    });

  } catch (e) {
    exitError(e.message);
  }
}

async function listBacktests(args) {
  const { id } = args;

  if (!id) {
    exitError('Error: --id is required for list-backtests');
    return;
  }

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.log('Fetching backtests for strategy:', id);

    const backtests = await client.listStrategyBacktests(id);

    outputJSON({
      status: 'finished',
      backtests: backtests.map(b => ({
        backtest_id: b.backtestId || b._id || b.id,
        status: b.status,
        created_at: b.createdAt || b.created_at
      }))
    });

  } catch (e) {
    exitError(e.message);
  }
}

async function getBacktestDetail(args) {
  const { backtestId } = args;

  if (!backtestId) {
    exitError('Error: --backtest-id is required for get-backtest-detail');
    return;
  }

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.log('Fetching backtest detail:', backtestId);

    const result = await client.getBacktestResult(backtestId);

    outputJSON({
      status: 'finished',
      backtest_id: backtestId,
      raw: result
    });

  } catch (e) {
    exitError(e.message);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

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

  switch (args.subcommand) {
    case 'run-backtest':
      await runBacktest(args);
      break;
    case 'wait':
      await wait(args);
      break;
    case 'fetch':
      await fetch(args);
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
      if (!args.subcommand && args.id && args.code) {
        await runBacktest(args);
      } else {
        exitError(`Unknown subcommand: ${args.subcommand}`);
      }
  }
}

main().catch(e => exitError(e.message));
