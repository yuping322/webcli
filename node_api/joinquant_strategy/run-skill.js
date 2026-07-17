#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { runStrategyWorkflow } from './request/strategy-runner.js';
import { JoinQuantStrategyClient } from './request/joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './request/ensure-session.js';
import { sleep } from './utils/cli.js';

/** Check if JQ API response is a concurrency-limit error */
function isConcurrencyError(errMsg) {
  return errMsg.includes('并行编译或回测数量最多2个') || errMsg.includes('并行') || errMsg.includes('"msg":"50001"') || errMsg.includes("'msg':'50001'");
}

/** Check if stats data has meaningful backtest results */
function hasBacktestResults(statsData) {
  if (!statsData || typeof statsData !== 'object') return false;
  const keys = Object.keys(statsData);
  if (keys.length === 0) return false;
  const resultKeys = ['annual_return', 'annual_algo_return', 'algorithm_return', 'total_return', 'sharpe', 'max_drawdown', 'win_ratio', 'trading_days', 'report_done_seconds'];
  return resultKeys.some(k => keys.includes(k));
}

async function runBacktest(args) {
  const { id, code, start, end, capital, freq, noWait, maxWait, pollInterval } = args;
  const lowerFreq = freq?.toLowerCase();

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
      frequency: lowerFreq || 'day'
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
      frequency: lowerFreq || 'day',
      maxWait: maxWait || 600,
      pollInterval: pollInterval || 5
    });

    const r = result.result || {};
    outputJSON({
      status: 'finished',
      backtest_id: result.backtestId,
      tradeCount: r.count || r.tradeCount || result.summary.tradeCount || 0,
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
    try {
      const stats = await client.getBacktestStats(backtestId, context);
      const statsData = stats?.data;
      if (statsData && typeof statsData === 'object') {
        const keys = Object.keys(statsData);
        if (keys.length > 0 && (keys.includes('report_done_seconds') || keys.includes('annual_return') || keys.includes('annual_algo_return') || keys.includes('algorithm_return') || keys.includes('total_return') || keys.includes('total_return') || keys.includes('algorithm_return') || keys.includes('algorithm_return'))) {
          const elapsed = (Date.now() - startTime) / 1000;
          outputJSON({ status: 'finished', backtest_id: backtestId, elapsed_seconds: elapsed });
          return;
        }
      }
    } catch (e) {
    }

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

function toCamelCase(str) {
  return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function convertKeysToCamelCase(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(convertKeysToCamelCase);
  
  const result = {};
  for (const [k, v] of Object.entries(obj)) {
    result[toCamelCase(k)] = convertKeysToCamelCase(v);
  }
  return result;
}

async function fetchResults(args) {
  let { id, backtestId } = args;

  if (!backtestId) exitError('Missing --backtest-id');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  if (!id) {
    exitError('JoinQuant fetch requires --id <strategyId> (JoinQuant backtest IDs are internal run IDs, not found via list-backtests)');
  }

  const context = await client.getStrategyContext(id);

  console.log(`Fetching full report for backtest ${backtestId}...`);
  const fullReport = await client.getFullReport(backtestId, context);

  const summaryCamel = convertKeysToCamelCase(fullReport.summary || {});
  const resultData = fullReport.resultData?.result || {};

  const metrics = {
    tradeCount: summaryCamel.tradeCount ?? resultData.count ?? 0,
  };

  const curve = resultData.overallReturn || {};
  const curveValues = curve.value || [];
  if (Array.isArray(curveValues) && curveValues.length > 1) {
    const first = curveValues[0];
    const last = curveValues[curveValues.length - 1];
    if (typeof first === 'number' && typeof last === 'number' && first !== 0) {
      const totalRet = (last - first) / first;
      metrics.totalReturn = totalRet;
      metrics.annualReturn = totalRet;
      const maxDd = curveValues.reduce((max, v, i) => {
        const peak = Math.max(...curveValues.slice(0, i + 1));
        const dd = peak ? (peak - v) / peak : 0;
        return Math.max(max, dd);
      }, 0);
      metrics.maxDrawdown = maxDd;
    }
  }

  outputJSON({
    status: 'finished',
    backtest_id: backtestId,
    ...metrics,
    ...summaryCamel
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
  let { id, backtestId } = args;

  if (!backtestId) exitError('Missing --backtest-id');

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  if (!id) {
    exitError('Missing --id (required for JoinQuant get-backtest-detail)');
  }

  const context = await client.getStrategyContext(id);

  console.log(`Fetching backtest detail for ${backtestId}...`);

  const [result, stats] = await Promise.all([
    client.getBacktestResult(backtestId, context),
    client.getBacktestStats(backtestId, context)
  ]);

  const resultData = result.data?.result || {};
  const statsData = stats.data || {};

  const curve = resultData.overallReturn || {};
  const curveValues = curve.value || [];
  const metrics = { tradeCount: resultData.count ?? 0 };
  if (Array.isArray(curveValues) && curveValues.length > 1) {
    const first = curveValues[0];
    const last = curveValues[curveValues.length - 1];
    if (typeof first === 'number' && typeof last === 'number' && first !== 0) {
      metrics.totalReturn = (last - first) / first;
    }
  }

  outputJSON({
    status: 'finished',
    backtest_id: backtestId,
    ...metrics,
    backtest: resultData.backtest || {},
    summary: statsData,
    benchmark: resultData.benchmark || {},
    equityCurve: curve
  });
}

async function batchDir(args) {
  const strategiesDir = args.dir || args.directory;
  if (!strategiesDir || !fs.existsSync(strategiesDir)) {
    exitError('Missing or invalid --dir <path> (directory of .py strategy files)');
  }

  const files = fs.readdirSync(strategiesDir)
    .filter(f => f.endsWith('.py'))
    .sort();

  if (files.length === 0) {
    exitError(`No .py files found in ${strategiesDir}`);
  }

  const idsRaw = (args.id || '').split(',').map(s => s.trim()).filter(Boolean);
  const namesRaw = (args.name || '').split(',').map(s => s.trim()).filter(Boolean);
  const capitalsRaw = (args.capital || '').split(',').map(s => s.trim()).filter(Boolean);

  const sharedAlgorithmId = idsRaw.length <= 1 ? idsRaw[0] || '' : '';
  if (idsRaw.length > 1 && idsRaw.length !== files.length) {
    exitError(`--id count (${idsRaw.length}) must be 1 (shared) or match --dir file count (${files.length})`);
  }

  const start = args.start || '2023-01-01';
  const end = args.end || '2025-12-31';
  const defaultCapital = args.capital || '1000000';
  const frequency = args.freq || 'day';
  const concurrency = parseInt(args.concurrency || '2', 10);
  const maxWait = parseInt(args.maxWait || '600', 10);
  const pollSecs = parseInt(args.pollInterval || '15', 10);

  const strategies = files.map((file, i) => ({
    name: namesRaw[i] || path.basename(file, '.py'),
    file: path.join(strategiesDir, file),
    algorithmId: idsRaw.length > 1 ? idsRaw[i] : sharedAlgorithmId,
    capital: capitalsRaw[i] || defaultCapital,
  }));

  console.log(`Found ${strategies.length} .py files in ${strategiesDir}`);
  console.log(`Backtest range: ${start} ~ ${end}, frequency: ${frequency}`);
  console.log(`Concurrency: ${concurrency}, timeout: ${maxWait}s\n`);

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  const results = [];
  const running = new Map();

  let i = 0;
  const startMs = Date.now();
  let done = false;

  while (!done) {
    while (running.size < concurrency && i < strategies.length) {
      const s = strategies[i];
      i++;
      console.log(`[${i}/${strategies.length}] Submitting ${s.name}...`);

      try {
        const code = fs.readFileSync(s.file, 'utf8');

        if (!s.algorithmId) {
          exitError(`No algorithmId for ${s.name}. Use --id <algId> to share, or provide one per strategy.`);
        }

        const ctx = await client.getStrategyContext(s.algorithmId);
        await client.saveStrategy(s.algorithmId, s.name, code, ctx);

        const buildResult = await client.runBacktest(s.algorithmId, code, {
          startTime: start, endTime: end, baseCapital: s.capital, frequency,
        }, ctx);

        const backtestId = buildResult.backtestId;
        console.log(`  Submitted, backtestId: ${backtestId}`);

        running.set(s.name, { ...s, context: ctx, backtestId });
        await sleep(3000);
      } catch (err) {
        console.error(`  Submit failed: ${err.message}`);
        results.push({ name: s.name, status: 'submit-error', error: err.message });
      }
    }

    if (running.size === 0) {
      done = true;
      break;
    }

    await sleep(pollSecs * 1000);

    for (const [name, r] of running) {
      if (Date.now() - startMs > maxWait * 1000) {
        console.log(`  ${name} TIMEOUT`);
        results.push({ name, status: 'timeout', backtestId: r.backtestId });
        running.delete(name);
        continue;
      }

      try {
        const result = await client.getBacktestResult(r.backtestId, r.context);
        const state = result.data?.state;

        try {
          const stats = await client.getBacktestStats(r.backtestId, r.context);
          const statsData = stats?.data;
          if (statsData && typeof statsData === 'object') {
            const keys = Object.keys(statsData);
            if (keys.length > 0 && (
              keys.includes('annual_return') || keys.includes('annual_algo_return') || keys.includes('algorithm_return') || keys.includes('total_return') || keys.includes('total_return') || keys.includes('algorithm_return') || keys.includes('algorithm_return') || keys.includes('sharpe')
            )) {
              const fullReport = await client.getFullReport(r.backtestId, r.context);
              const s = fullReport.summary || {};
              const rd = fullReport.resultData?.result || {};
              const annual = ((s.annual_return || 0) * 100).toFixed(2);
              const sharpe = (s.sharpe || 0).toFixed(2);
              console.log(`  ${name} DONE ✓ (annual=${annual}%, sharpe=${sharpe})`);
              results.push({
                name, status: 'done', backtestId: r.backtestId,
                summary: s, resultData: rd,
              });
              running.delete(name);
            }
          }
        } catch {
          // stats not ready yet
        }
      } catch (err) {
        console.log(`  ${name} poll error: ${err.message.slice(0, 60)}`);
      }
    }

    if (Date.now() - startMs > maxWait * 1000 && running.size > 0) {
      for (const [name, r] of running) {
        console.log(`  ${name} TIMEOUT (global)`);
        results.push({ name, status: 'timeout', backtestId: r.backtestId });
      }
      running.clear();
      done = true;
    }
  }

  const doneCount = results.filter(r => r.status === 'done').length;
  const failCount = results.filter(r => r.status !== 'done').length;
  const totalTime = ((Date.now() - startMs) / 1000 / 60).toFixed(1);

  console.log(`\n========================================`);
  console.log(`  BATCH COMPLETE`);
  console.log(`  Total: ${results.length}, Success: ${doneCount}, Failed: ${failCount}`);
  console.log(`  Time: ${totalTime} minutes`);
  console.log(`========================================\n`);

  const outFile = args.out || path.join(process.cwd(), '.batch-results.json');
  fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
  console.log(`Full results saved to: ${outFile}`);

  outputJSON({ status: 'finished', total: results.length, success: doneCount, failed: failCount });
}

async function batchCmd(args) {
  const ids = (args.id || '').split(',').map(s => s.trim()).filter(Boolean);
  const codes = (args.code || '').split(',').map(s => s.trim()).filter(Boolean);
  const names = (args.name || '').split(',').map(s => s.trim()).filter(Boolean);

  if (ids.length === 0) exitError('Missing --id (comma-separated algorithm IDs)');
  if (codes.length === 0) exitError('Missing --code (comma-separated strategy file paths)');

  if (ids.length > 1 && codes.length > 1 && ids.length !== codes.length) {
    exitError('--id count must be 1 (shared) or match --code count');
  }

  for (const c of codes) {
    if (!fs.existsSync(c)) exitError(`File not found: ${c}`);
  }

  const strategies = codes.map((code, i) => ({
    name: names[i] || path.basename(code, path.extname(code)),
    file: code,
    algorithmId: ids.length === 1 ? ids[0] : ids[i],
    capital: args.capital || '1000000',
  }));

  console.log(`Running ${strategies.length} strategies via batch-cmd...`);

  args.dir = path.dirname(codes[0]);
  args.id = strategies.map(s => s.algorithmId).join(',');
  args.name = strategies.map(s => s.name).join(',');

  return batchDir(args);
}

// ===================================================================
// resume-batch: Persistent batch runner with interrupt/resume support
// ===================================================================

async function resumeBatch(args) {
  const configPath = args.config || args.c || path.join(process.cwd(), 'batch-config.json');
  if (!fs.existsSync(configPath)) exitError(`Config not found: ${configPath}`);
  
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const stateFile = config.state_file || path.join(path.dirname(configPath), '.batch-state.json');
  const resultsFile = config.results_file || path.join(path.dirname(configPath), '.batch-results.ndjson');
  
  const def = config.defaults || {};
  const start = def.start || '2023-01-01';
  const end = def.end || '2025-12-31';
  const defaultCapital = def.capital || '1000000';
  const frequency = def.freq || 'day';
  const concurrency = parseInt(args.concurrency || def.concurrency || '2', 10);
  const maxWait = parseInt(args.maxWait || def.max_wait || '1200', 10);
  const pollInterval = parseInt(args.pollInterval || def.poll_interval || '15', 10);
  const submitDelay = parseInt(args['submit-delay'] || def.submit_delay_ms || '10000', 10);
  const resume = args.resume !== undefined ? true : fs.existsSync(stateFile);

  // Build task list from config
  const tasks = [];
  for (const s of config.strategies) {
    for (const ver of s.versions) {
      const fileMap = { 'strategy': 'strategy.py', 'v2': 'v2.py', 'v3': 'v3.py' };
      const fileName = fileMap[ver] || `${ver}.py`;
      const filePath = path.join(config.run_dir, s.name, fileName);
      if (!fs.existsSync(filePath)) {
        console.error(`  WARN: ${s.name}/${fileName} not found, skipping`);
        continue;
      }
      if (!s.algorithmId) {
        console.error(`  WARN: ${s.name} has no algorithmId, skipping`);
        continue;
      }
      tasks.push({
        key: `${s.name}__${ver}`,
        name: s.name,
        version: ver,
        file: filePath,
        algorithmId: s.algorithmId,
        capital: s.capital || defaultCapital,
      });
    }
  }

  console.log(`\n=== Resume-Batch: ${tasks.length} total tasks ===`);
  console.log(`Config: ${configPath}`);
  console.log(`State: ${stateFile}`);
  console.log(`Results: ${resultsFile}`);
  console.log(`Dates: ${start} ~ ${end}, concurrency: ${concurrency}\n`);

  // Load state
  let state = { completed: {}, running: {}, submitted: {} };
  if (resume && fs.existsSync(stateFile)) {
    try {
      state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      console.log(`Resumed: ${Object.keys(state.completed).length} done, ${Object.keys(state.running).length} running`);
    } catch {
      console.log('State file corrupt, starting fresh');
    }
  }

  // Filter remaining tasks
  const remaining = tasks.filter(t => !state.completed[t.key]);
  console.log(`Remaining: ${remaining.length} tasks\n`);

  if (remaining.length === 0 && Object.keys(state.running).length === 0) {
    console.log('All tasks completed!');
    // Generate summary
    printBatchSummary(state, resultsFile);
    return;
  }

  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();

  // Restore running tasks from state
  const runningMap = new Map();
  for (const [key, info] of Object.entries(state.running)) {
    if (info.backtestId) {
      try {
        const ctx = await client.getStrategyContext(info.algorithmId);
        runningMap.set(key, { ...info, context: ctx });
      } catch {
        // Context fetch failed, will resubmit
        delete state.running[key];
      }
    }
  }

  let i = 0;
  let pendingSubmitted = false;
  const startWallMs = Date.now();
  const taskStartMs = Date.now();

  // Helper: submit one task
  async function submitTask(t) {
    console.log(`\n[SUBMIT] ${t.name} ${t.version}...`);
    try {
      const code = fs.readFileSync(t.file, 'utf8');
      const ctx = await client.getStrategyContext(t.algorithmId);
      await client.saveStrategy(t.algorithmId, `${t.name}_${t.version}`, code, ctx);

      const buildResult = await client.runBacktest(t.algorithmId, code, {
        startTime: start, endTime: end, baseCapital: t.capital, frequency,
      }, ctx);

      const backtestId = buildResult.backtestId;
      console.log(`  -> backtestId: ${backtestId}`);

      const runInfo = { ...t, backtestId, submittedAt: Date.now() };
      state.running[t.key] = runInfo;
      runningMap.set(t.key, { ...runInfo, context: ctx });
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));

      // Append submit record
      fs.appendFileSync(resultsFile, JSON.stringify({
        type: 'submit', key: t.key, name: t.name, version: t.version,
        algorithmId: t.algorithmId, backtestId, time: new Date().toISOString()
      }) + '\n');

      return backtestId;
    } catch (err) {
      if (isConcurrencyError(err.message)) {
        console.log(`  SLOT FULL (50001), retrying ${t.name} ${t.version} in 60s...`);
        i--;
        await sleep(60000);
        return null;
      }
      console.error(`  SUBMIT FAILED: ${err.message}`);
      state.completed[t.key] = { status: 'submit-error', error: err.message, time: new Date().toISOString() };
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
      fs.appendFileSync(resultsFile, JSON.stringify({
        type: 'error', key: t.key, name: t.name, version: t.version,
        error: err.message, time: new Date().toISOString()
      }) + '\n');
      return null;
    }
  }

  // Main loop
  while (true) {
    // Submit new tasks if slots available
    while (runningMap.size < concurrency && i < remaining.length) {
      const t = remaining[i];
      i++;
      if (state.completed[t.key]) continue; // already done
      pendingSubmitted = true;
      const btId = await submitTask(t);
      if (btId) {
        await sleep(submitDelay);
      }
    }

    if (runningMap.size === 0) break;

    // Poll running tasks
    for (const [key, r] of runningMap) {
      try {
        const result = await client.getBacktestResult(r.backtestId, r.context);
        
        // Check stats for completion
        try {
          const stats = await client.getBacktestStats(r.backtestId, r.context);
          const statsData = stats?.data;
          if (statsData && typeof statsData === 'object') {
            const keys = Object.keys(statsData);
            if (keys.length > 0 && (
              keys.includes('annual_return') || keys.includes('annual_algo_return') || keys.includes('algorithm_return') || keys.includes('total_return') || keys.includes('total_return') || keys.includes('algorithm_return') || keys.includes('algorithm_return') || keys.includes('sharpe')
            )) {
              const metrics = {
                annual_return: statsData.annual_return,
                sharpe: statsData.sharpe,
                max_drawdown: statsData.max_drawdown,
                algorithm_return: statsData.algorithm_return,
                benchmark_return: statsData.benchmark_return,
                win_ratio: statsData.win_ratio,
                trading_days: statsData.trading_days,
              };
              const arPct = ((statsData.annual_return || 0) * 100).toFixed(2);
              console.log(`  [DONE] ${r.name} ${r.version} annual=${arPct}% sharpe=${(statsData.sharpe||0).toFixed(2)}`);

              state.completed[key] = { status: 'done', ...metrics, version: r.version, time: new Date().toISOString() };
              delete state.running[key];
              runningMap.delete(key);
              fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
              fs.appendFileSync(resultsFile, JSON.stringify({
                type: 'result', key, name: r.name, version: r.version,
                backtestId: r.backtestId, ...metrics, time: new Date().toISOString()
              }) + '\n');

              pendingSubmitted = true;
              break;
            }
          }
        } catch {
          // stats not ready
        }

        // Timeout check
        const elapsedSec = (Date.now() - startWallMs) / 1000;
        if (elapsedSec > maxWait) {
          console.log(`  [TIMEOUT] ${r.name} ${r.version}`);
          state.completed[key] = { status: 'timeout', backtestId: r.backtestId, version: r.version, time: new Date().toISOString() };
          delete state.running[key];
          runningMap.delete(key);
          fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
          fs.appendFileSync(resultsFile, JSON.stringify({
            type: 'timeout', key, name: r.name, version: r.version,
            backtestId: r.backtestId, time: new Date().toISOString()
          }) + '\n');
          pendingSubmitted = true;
        }
      } catch (err) {
        console.log(`  [POLL ERR] ${r.name}: ${err.message.slice(0, 60)}`);
      }
    }

    if (!pendingSubmitted) {
      await sleep(pollInterval * 1000);
    }
    pendingSubmitted = false;
  }

  // Print summary
  const elapsed = ((Date.now() - taskStartMs) / 1000 / 60).toFixed(1);
  console.log(`\n=== Batch Complete (${elapsed} min) ===`);
  printBatchSummary(state, resultsFile);
}

function printBatchSummary(state, resultsFile) {
  const done = Object.entries(state.completed).filter(([,v]) => v.status === 'done');
  const err = Object.entries(state.completed).filter(([,v]) => v.status !== 'done');
  
  if (done.length > 0) {
    console.log(`\n=== RESULTS (${done.length} done, ${err.length} failed) ===`);
    console.log('Name'.padEnd(35) + 'Version'.padEnd(10) + 'Annual%'.padEnd(10) + 'Sharpe'.padEnd(10) + 'MDD%'.padEnd(10) + 'Win%');
    console.log('-'.repeat(85));
    
    done.sort((a,b) => (b[1].annual_return||-1) - (a[1].annual_return||-1));
    
    for (const [key, v] of done) {
      const name = key.includes('__') ? key.split('__')[0] : key;
      const ver = key.includes('__') ? key.split('__')[1] : '';
      const ar = v.annual_return !== undefined ? (v.annual_return*100).toFixed(2) : '?';
      const sharpe = v.sharpe !== undefined ? v.sharpe.toFixed(2) : '?';
      const mdd = v.max_drawdown !== undefined ? (v.max_drawdown*100).toFixed(2) : '?';
      const win = v.win_ratio !== undefined ? (v.win_ratio*100).toFixed(1) : '?';
      console.log(`${name.slice(0,34).padEnd(35)} ${ver.padEnd(10)} ${ar.padEnd(10)} ${sharpe.padEnd(10)} ${mdd.padEnd(10)} ${win}`);
    }
    console.log('-'.repeat(85));
  }
  
  if (err.length > 0) {
    console.log(`\nFailed: ${err.length}`);
    for (const [key, v] of err) {
      console.log(`  ${key}: ${v.status} ${v.error || ''}`);
    }
  }
  
  console.log(`\nFull results: ${resultsFile}`);
  console.log(`State file: contains all details`);

  // Also append summary to results file
  if (resultsFile) {
    const summary = {
      type: 'summary',
      total: done.length + err.length,
      done: done.length,
      failed: err.length,
      time: new Date().toISOString(),
      top5: done.slice(0,5).map(([k,v]) => ({
        key: k, annualReturn: v.annual_return, sharpe: v.sharpe
      }))
    };
    try {
      fs.appendFileSync(resultsFile, JSON.stringify(summary) + '\n');
    } catch {}
  }
}



/**
 * submit-only: submit all pending tasks, retry on concurrency limit, no wait.
 */
async function submitOnly(args) {
  const configPath = args.config || args.c || path.join(process.cwd(), "batch-config.json");
  if (!fs.existsSync(configPath)) exitError("Config not found: " + configPath);
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const stateFile = config.state_file || path.join(path.dirname(configPath), ".batch-state.json");
  const resultsFile = config.results_file || path.join(path.dirname(configPath), ".batch-results.ndjson");
  const def = config.defaults || {};
  const start = def.start || "2023-01-01";
  const end = def.end || "2025-12-31";
  const defaultCapital = def.capital || "1000000";
  const frequency = def.freq || "day";
  const concurrency = parseInt(args.concurrency || def.concurrency || "2", 10);
  const submitDelay = parseInt(args["submit-delay"] || def.submit_delay_ms || "10000", 10);
  const tasks = [];
  for (const s of config.strategies) {
    if (!s.algorithmId) { console.log("  SKIP: " + s.name + " has no algorithmId"); continue; }
    for (const ver of s.versions) {
      const fileMap = { strategy: "strategy.py", v2: "v2.py", v3: "v3.py" };
      const fileName = fileMap[ver] || ver + ".py";
      const filePath = path.join(config.run_dir, s.name, fileName);
      if (!fs.existsSync(filePath)) { console.log("  SKIP: " + s.name + "/" + fileName + " not found"); continue; }
      tasks.push({ key: s.name + "__" + ver, name: s.name, version: ver, file: filePath, algorithmId: s.algorithmId, capital: s.capital || defaultCapital });
    }
  }
  console.log(""); console.log("=== Submit-Only: " + tasks.length + " tasks ===");
  console.log("State: " + stateFile);
  let state = { completed: {}, running: {}, submitted: {} };
  if (fs.existsSync(stateFile)) {
    try { state = JSON.parse(fs.readFileSync(stateFile, "utf8")); console.log("State loaded: " + Object.keys(state.completed).length + " done, " + Object.keys(state.running).length + " running"); }
    catch { console.log("State file corrupt, starting fresh"); }
  }
  const toSubmit = tasks.filter(t => !state.completed[t.key] && !state.running[t.key]);
  console.log("To submit: " + toSubmit.length + " tasks");
  if (toSubmit.length === 0) { console.log("Nothing to submit!"); return; }
  await ensureJoinQuantSession({});
  const client = new JoinQuantStrategyClient();
  const runningMap = new Map();
  const startMs = Date.now();
  for (const [key, info] of Object.entries(state.running)) {
    if (info.backtestId) {
      try { const ctx = await client.getStrategyContext(info.algorithmId); runningMap.set(key, { ...info, context: ctx }); } catch {}
    }
  }
  let submitIdx = 0, submitted = 0, retries = 0;
  while (submitIdx < toSubmit.length || runningMap.size > 0) {
    while (runningMap.size < concurrency && submitIdx < toSubmit.length) {
      const t = toSubmit[submitIdx]; submitIdx++;
      console.log("[" + submitIdx + "/" + toSubmit.length + "] " + t.name + " " + t.version + "...");
      try {
        const code = fs.readFileSync(t.file, "utf8");
        const ctx = await client.getStrategyContext(t.algorithmId);
        await client.saveStrategy(t.algorithmId, t.name + "_" + t.version, code, ctx);
        const buildResult = await client.runBacktest(t.algorithmId, code, { startTime: start, endTime: end, baseCapital: t.capital, frequency }, ctx);
        const backtestId = buildResult.backtestId;
        console.log("  - backtestId: " + backtestId);
        const runInfo = { ...t, backtestId, submittedAt: Date.now() };
        state.running[t.key] = runInfo; runningMap.set(t.key, { ...runInfo, context: ctx });
        submitted++;
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
        fs.appendFileSync(resultsFile, JSON.stringify({ type: "submit", key: t.key, name: t.name, version: t.version, algorithmId: t.algorithmId, backtestId, time: new Date().toISOString() }) + "\n");
        await sleep(submitDelay);
      } catch (err) {
        if (isConcurrencyError(err.message)) {
          console.log("  - Slot full (50001), retrying in 60s..."); submitIdx--; retries++;
          if (runningMap.size >= concurrency) break;
          await sleep(60000);
        } else {
          console.error("  - " + err.message);
          state.completed[t.key] = { status: "submit-error", error: err.message, time: new Date().toISOString() };
        }
      }
    }
    if (runningMap.size === 0 && submitIdx >= toSubmit.length) break;
    if (runningMap.size >= concurrency || retries > 0) {
      await sleep(30000);
      for (const [key, r] of runningMap) {
        try {
          const stats = await client.getBacktestStats(r.backtestId, r.context);
          if (hasBacktestResults(stats?.data)) {
            console.log("  [DONE] " + r.name + " " + r.version + " - slot freed");
            state.completed[key] = { status: "done", backtestId: r.backtestId, version: r.version, time: new Date().toISOString() };
            delete state.running[key]; runningMap.delete(key);
            fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
          }
        } catch {}
      }
      retries = 0;
    } else {
      await sleep(5000);
    }
  }
  const elapsed = ((Date.now() - startMs) / 1000 / 60).toFixed(1);
  console.log(""); console.log("=== Submit Complete (" + elapsed + " min) ===");
  console.log("Submitted: " + submitted + ", Running: " + runningMap.size + ", Total tracked: " + Object.keys(state.running).length);
  console.log("State: " + stateFile);
  outputJSON({ status: "submitted", total: submitted, running: Object.keys(state.running).length });
}

async function main() {
  const args = parseArgs();

  if (!args.subcommand) {
    if (args.dir || args.directory) {
      args.subcommand = 'batch-dir';
    } else if (args.config || args.c) {
      args.subcommand = 'resume-batch';
    }
  }

  if (args.help || !args.subcommand) {
    console.log(`
Usage: node run-skill.js <subcommand> [options]

Subcommands:
  submit               Submit all pending backtests (no-wait, handles concurrency)
  resume-batch         Persistent batch runner (interrupt/resume safe)
  batch-dir            Batch submit + poll all .py in a directory
  batch-cmd            Batch submit + poll specific strategy files
  run-backtest         Submit and run a single backtest
  wait                 Wait for a backtest to complete
  fetch                Fetch backtest results
  list-strategies      List all strategies
  list-backtests       List backtests for a strategy
  get-backtest-detail  Get detailed backtest info

Options:
  --config <path>     Batch config JSON file (for resume-batch)
  --dir <path>        Directory of .py strategy files (for batch-dir)
  --id <id|ids>        Algorithm/Strategy ID (comma-separated for multiple)
  --code <path(s)>     Strategy file path(s) (comma-separated)
  --name <name(s)>     Strategy name(s) (comma-separated)
  --start <date>       Start date (YYYY-MM-DD, default: 2023-01-01)
  --end <date>         End date (YYYY-MM-DD, default: 2025-12-31)
  --capital <num>      Initial capital (default: 1000000)
  --freq <freq>        Frequency: day (default) or minute
  --backtest-id <id>   Backtest ID (for wait/fetch)
  --no-wait            Async submit, don't wait
  --max-wait <sec>     Max wait seconds (default: 1200)
  --poll-interval <sec> Poll interval in seconds (default: 15)
  --concurrency <n>    Parallel backtests (default: 2, max: 2 for JQ free tier)
  --submit-delay <ms>  Delay between submits in ms (default: 10000)
  --resume             Force resume mode
  --out <file>         Output results JSON file
  --help               Show this help
`);
    process.exit(0);
  }

  try {
    switch (args.subcommand) {
      case 'resume-batch':
        await resumeBatch(args);
        break;
      case 'batch-dir':
        await batchDir(args);
        break;
      case 'batch-cmd':
        await batchCmd(args);
        break;
      case 'run-backtest':
        await runBacktest(args);
        break;
      case 'submit':
        await submitOnly(args);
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

    const fileUrl = new URL(import.meta.url).pathname;
    const oldScriptsDir = path.resolve(path.dirname(fileUrl), '..');
    const oldFiles = fs.readdirSync(oldScriptsDir)
      .filter(f => /^jukuan_.*\.js$/.test(f))
      .sort();
    if (oldFiles.length > 0) {
      console.log(`\n📌 Tip: ${oldFiles.length} old jukuan_*.js files remain in ${oldScriptsDir}/`);
      console.log('   These are no longer needed; clean up with:');
      console.log(`   cd ${oldScriptsDir} && rm jukuan_*.js`);
    }

  } catch (err) {
    exitError(err.message);
  }
}

main();
