#!/usr/bin/env node
import fs from 'node:fs';
import { JoinQuantStrategyClient } from './joinquant-strategy-client.js';
import { ensureJoinQuantSession } from './ensure-session.js';

export async function runStrategyWorkflow(options = {}) {
  const {
    algorithmId,
    codeFilePath,
    startTime,
    endTime,
    baseCapital,
    frequency = 'day',
    maxWait = 600,
    pollInterval = 5
  } = options;

  if (!algorithmId) throw new Error('Missing algorithmId');
  if (!codeFilePath || !fs.existsSync(codeFilePath)) throw new Error(`Strategy file not found: ${codeFilePath}`);

  const code = fs.readFileSync(codeFilePath, 'utf8');

  // 1. Ensure session
  await ensureJoinQuantSession({ algorithmId, ...options });

  const client = new JoinQuantStrategyClient(options);

  // 2. Get context (CSRF token)
  console.log(`Fetching context for strategy ${algorithmId}...`);
  const context = await client.getStrategyContext(algorithmId);
  console.log(`Target strategy name: ${context.name}`);

  // 3. Save/Sync code
  console.log('Syncing local code to JoinQuant...');
  await client.saveStrategy(algorithmId, context.name, code, context);

  // 4. Run Backtest
  console.log(`Starting backtest from ${startTime} to ${endTime}...`);
  const buildResult = await client.runBacktest(algorithmId, code, {
    startTime,
    endTime,
    baseCapital,
    frequency
  }, context);

  const backtestId = buildResult.backtestId;
  console.log(`Backtest started! ID: ${backtestId}`);

// 5. Poll for results
  console.log('Waiting for backtest to complete...');
  const startMs = Date.now();
  const maxWaitMs = maxWait * 1000;
  const pollMs = pollInterval * 1000;
  
  while (Date.now() - startMs < maxWaitMs) {
    await new Promise(resolve => setTimeout(resolve, pollMs));

    const result = await client.getBacktestResult(backtestId, context);
    const state = result.data?.state;
    process.stdout.write(`[State: ${state}]`);

    // Check stats API to determine completion
    try {
      const stats = await client.getBacktestStats(backtestId, context);
      const statsData = stats?.data;
      if (statsData && typeof statsData === 'object') {
        const keys = Object.keys(statsData);
        if (keys.length > 0 && (keys.includes('report_done_seconds') || keys.includes('annual_return') || keys.includes('total_return'))) {
          console.log('\nBacktest completed!');
          const fullReport = await client.getFullReport(backtestId, context);
          const resultPath = client.writeArtifact(`backtest-full-${backtestId}`, fullReport);
          console.log(`Detailed report saved to: ${resultPath}`);
          return { backtestId, resultPath, summary: fullReport.summary };
        }
      }
    } catch (e) {
      // Stats not ready yet
    }
  }

  throw new Error('Timeout waiting for backtest');

  // 6. Fetch Full Report
  console.log('Fetching detailed report (trades, positions, logs)...');
  const fullReport = await client.getFullReport(backtestId, context);

  // 7. Save results artifact
  const resultPath = client.writeArtifact(`backtest-full-${backtestId}`, fullReport);
  console.log(`Detailed report saved to: ${resultPath}`);

  const resultData = fullReport.resultData?.result || {};
  const metrics = {};
  if (resultData.count !== undefined) metrics.tradeCount = resultData.count;
  if (resultData.gains && typeof resultData.gains === 'object' && resultData.gains.length) {
    const values = resultData.gains.filter(g => g && g.value !== undefined).map(g => g.value);
    if (values.length > 0) {
      const first = values[0];
      const last = values[values.length - 1];
      const totalReturn = first ? (last - first) / first : 0;
      metrics.totalReturn = totalReturn;
      const years = fullReport.summary?.report_done_seconds ? 1 : 0;
      metrics.annualReturn = totalReturn;
      const maxDd = values.reduce((max, v, i) => {
        const peak = Math.max(...values.slice(0, i + 1));
        const dd = peak ? (peak - v) / peak : 0;
        return Math.max(max, dd);
      }, 0);
      metrics.maxDrawdown = maxDd;
    }
  }
  Object.assign(fullReport.summary, metrics);

  return {
    backtestId,
    resultPath,
    summary: fullReport.summary,
    result: resultData
  };
}
