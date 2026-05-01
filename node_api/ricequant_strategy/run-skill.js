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
    return { status: 'error', message: '--id and --code are required' };
  }

  if (!fs.existsSync(code)) {
    return { status: 'error', message: 'File not found: ' + code };
  }

  const strategyCode = fs.readFileSync(code, 'utf8');

  try {
    console.warn('1. Verifying session...');
    const { cookies } = await ensureSession();
    console.warn('   Session OK (' + cookies.length + ' cookies)');

    const client = new RiceQuantClient({ cookies });

    console.warn('\n2. Checking login status...');
    const loginStatus = await client.checkLogin();

    if (loginStatus.code !== 0) {
      return { status: 'error', message: 'Session invalid after verification' };
    }
    console.warn('   Logged in as:', loginStatus.fullname || loginStatus.phone);

    console.warn('\n3. Getting strategy context...');
    const context = await client.getStrategyContext(id);
    console.warn('   Strategy name:', context.name || 'N/A');
    console.warn('   Workspace ID:', context.workspaceId);

    console.warn('\n4. Saving strategy code...');
    const saveResult = await client.saveStrategy(id, context.name || 'Strategy', strategyCode, context);
    console.warn('   Save result:', saveResult?.message || JSON.stringify(saveResult).substring(0, 100) || 'OK');

    if (args.waitIfFull) {
      const maxRunning = parseInt(args.maxRunning || '3', 10);
      console.warn(`\n5. Checking capacity (Max: ${maxRunning})...`);
      let runningCount = await client.getRunningBacktestCount();

      while (runningCount >= maxRunning) {
        process.stderr.write(`   Capacity full (${runningCount}/${maxRunning}). Waiting 10s...\r`);
        await new Promise(resolve => setTimeout(resolve, 10000));
        runningCount = await client.getRunningBacktestCount();
      }
      console.warn(`   Capacity available (${runningCount}/${maxRunning}). Proceeding.`);
    }

    console.warn('\n6. Starting backtest...');
    const backtestResult = await client.runBacktest(id, strategyCode, {
      startTime: start || '2021-01-01',
      endTime: end || '2025-03-28',
      baseCapital: capital || '100000',
      frequency: freq || 'day',
      benchmark: benchmark || '000300.XSHG'
    }, context);

    console.warn('   Backtest result:', JSON.stringify(backtestResult).substring(0, 200));

    let backtestId = backtestResult.backtestId || backtestResult._id || backtestResult.id;
    if (typeof backtestId === 'string') {
      backtestId = backtestId.replace(/"/g, '');
    }

    if (!backtestId) {
      console.warn('\n   \u2717 Failed to start backtest');
      console.warn('   Response:', JSON.stringify(backtestResult));
      return { status: 'error', message: 'Failed to start backtest' };
    }

    console.warn(`\n   \u2713 Backtest started! ID: ${backtestId}`);

    if (noWait) {
      console.warn('   --no-wait specified, skipping result polling.');
      return { status: 'submitted', backtest_id: backtestId };
    }

    console.warn('\n7. Waiting for backtest to complete...');
    let attempts = 0;
    let result = null;

    while (attempts < 60) {
      await new Promise(r => setTimeout(r, 3000));
      attempts++;

      try {
        result = await client.getBacktestResult(backtestId);

        if (!result) {
          process.stderr.write(`   [${attempts}/60] Waiting for result...\r`);
          continue;
        }

        if (result.status === 'finished' || result.status === 'normal_exit' || result.status === 'completed' || result.progress === 100) {
          console.warn('\n   \u2713 Backtest completed!');
          break;
        }

        if (result.status === 'error_exit' || result.status === 'failed') {
          console.warn('\n   \u2717 Backtest failed:', result.exception || result.message || 'Unknown error');
          break;
        }

        const progress = result.progress || 0;
        process.stderr.write(`   [${attempts}/60] Progress: ${progress}%\r`);
      } catch (e) {
        if (e.message && (e.message.includes('network') || e.message.includes('ECONN') || e.message.includes('timeout'))) {
          process.stderr.write(`   [${attempts}/60] Network error, retrying...\r`);
        } else {
          console.warn('\n   \u2717 Error:', e.message);
        }
      }
    }

    if (result) {
      console.warn('\n8. Generating full report...');
      const report = await client.getFullReport(backtestId);
      const reportPath = client.writeArtifact(`ricequant-backtest-${backtestId}`, report);
      console.warn('   Report saved:', reportPath);

      const summary = result.summary || {};
      const risk = result.risk || {};

      return {
        status: 'finished',
        backtest_id: backtestId,
        annualReturn: risk.annual_returns || summary.annualReturn || 0,
        totalReturn: risk.total_returns || summary.totalReturn || 0,
        maxDrawdown: risk.max_drawdown || summary.maxDrawdown || 0,
        sharpe: risk.sharpe || summary.sharpe || 'N/A',
        winRate: risk.win_rate || summary.winRate || 0,
        raw: result
      };
    }

    return { status: 'error', message: 'No result obtained', backtest_id: backtestId };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

async function wait(args) {
  const { id, backtestId, maxWait, pollInterval } = args;

  if (!backtestId) {
    return { status: 'error', message: '--backtest-id is required for wait' };
  }

  const maxAttempts = Math.floor((maxWait || 600) / (pollInterval || 15));
  let attempts = 0;

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.warn(`Waiting for backtest ${backtestId}...`);

    while (attempts < maxAttempts) {
      await new Promise(r => setTimeout(r, (pollInterval || 15) * 1000));
      attempts++;

      try {
        const result = await client.getBacktestResult(backtestId);

        if (!result) {
          process.stderr.write(`   [${attempts}/${maxAttempts}] Waiting...\r`);
          continue;
        }

        if (result.status === 'finished' || result.status === 'normal_exit' || result.status === 'completed' || result.progress === 100) {
          return {
            status: 'finished',
            backtest_id: backtestId,
            elapsed_seconds: attempts * (pollInterval || 15)
          };
        }

        if (result.status === 'error_exit' || result.status === 'failed') {
          return {
            status: 'error',
            message: 'Backtest failed: ' + (result.exception || result.message || 'Unknown error'),
            backtest_id: backtestId
          };
        }

        const progress = result.progress || 0;
        process.stderr.write(`   [${attempts}/${maxAttempts}] Progress: ${progress}%\r`);
      } catch (e) {
        if (e.message && (e.message.includes('network') || e.message.includes('ECONN') || e.message.includes('timeout'))) {
          process.stderr.write(`   [${attempts}/${maxAttempts}] Network error, retrying...\r`);
        } else {
          return { status: 'error', message: e.message, backtest_id: backtestId };
        }
      }
    }

    return {
      status: 'timeout',
      backtest_id: backtestId,
      elapsed_seconds: attempts * (pollInterval || 15)
    };
  } catch (e) {
    return { status: 'error', message: e.message, backtest_id: backtestId };
  }
}

async function fetch(args) {
  const { id, backtestId } = args;

  if (!backtestId) {
    return { status: 'error', message: '--backtest-id is required for fetch' };
  }

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.warn(`Fetching backtest result ${backtestId}...`);

    const result = await client.getBacktestResult(backtestId);
    const summary = result?.summary || {};
    const risk = result?.risk || {};

    return {
      status: 'finished',
      backtest_id: backtestId,
      annualReturn: risk.annual_returns || summary.annualReturn || 0,
      totalReturn: risk.total_returns || summary.totalReturn || 0,
      maxDrawdown: risk.max_drawdown || summary.maxDrawdown || 0,
      sharpe: risk.sharpe || summary.sharpe || 'N/A',
      winRate: risk.win_rate || summary.winRate || 0,
      raw: result
    };
  } catch (e) {
    return { status: 'error', message: e.message, backtest_id: backtestId };
  }
}

async function listStrategies(args) {
  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.warn('Fetching strategies...');

    const strategies = await client.listStrategies();

    return {
      status: 'finished',
      strategies: strategies.map(s => ({
        id: s.id,
        name: s.name,
        workspaceId: s.workspaceId
      }))
    };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

async function listBacktests(args) {
  const { id } = args;

  if (!id) {
    return { status: 'error', message: '--id is required for list-backtests' };
  }

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.warn('Fetching backtests for strategy:', id);

    const backtests = await client.listStrategyBacktests(id);

    return {
      status: 'finished',
      backtests: backtests.map(b => ({
        backtest_id: b.backtestId || b._id || b.id,
        status: b.status,
        created_at: b.createdAt || b.created_at
      }))
    };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

async function getBacktestDetail(args) {
  const { backtestId } = args;

  if (!backtestId) {
    return { status: 'error', message: '--backtest-id is required for get-backtest-detail' };
  }

  try {
    const { cookies } = await ensureSession();
    const client = new RiceQuantClient({ cookies });

    console.warn('Fetching backtest detail:', backtestId);

    const result = await client.getBacktestResult(backtestId);

    return {
      status: 'finished',
      backtest_id: backtestId,
      raw: result
    };
  } catch (e) {
    return { status: 'error', message: e.message, backtest_id: backtestId };
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || !args.subcommand) {
    console.warn(`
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

  let result;
  switch (args.subcommand) {
    case 'run-backtest':
      result = await runBacktest(args);
      break;
    case 'wait':
      result = await wait(args);
      break;
    case 'fetch':
      result = await fetch(args);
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
    default:
      if (!args.subcommand && args.id && args.code) {
        result = await runBacktest(args);
      } else {
        exitError(`Unknown subcommand: ${args.subcommand}`);
      }
  }

  outputJSON(result);
}

main().catch(e => exitError(e.message));
