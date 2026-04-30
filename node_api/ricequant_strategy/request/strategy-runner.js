#!/usr/bin/env node
import fs from 'node:fs';
import { RiceQuantClient } from './ricequant-client.js';
import { ensureRiceQuantSession } from './ensure-session.js';

export async function runStrategyWorkflow(options = {}) {
  const {
    strategyId,
    codeFilePath,
    startTime,
    endTime,
    baseCapital,
    frequency = 'day',
    benchmark = '000300.XSHG'
  } = options;

  if (!strategyId) throw new Error('Missing strategyId');
  if (!codeFilePath || !fs.existsSync(codeFilePath)) {
    throw new Error(`Strategy file not found: ${codeFilePath}`);
  }

  const code = fs.readFileSync(codeFilePath, 'utf8');

  // 1. 确保会话
  console.warn('Ensuring RiceQuant session...');
  const credentials = {
    username: process.env.RICEQUANT_USERNAME,
    password: process.env.RICEQUANT_PASSWORD
  };
  await ensureRiceQuantSession(credentials);

  const client = new RiceQuantClient(options);

  // 2. 获取策略上下文
  console.warn(`Fetching context for strategy ${strategyId}...`);
  const context = await client.getStrategyContext(strategyId);
  console.warn(`Target strategy: ${context.name || strategyId}`);

  // 3. 同步代码
  console.warn('Syncing local code to RiceQuant...');
  await client.saveStrategy(strategyId, context.name || 'Strategy', code, context);
  console.warn('Code synced successfully');

  // 4. 运行回测
  console.warn(`Starting backtest from ${startTime} to ${endTime}...`);
  const backtestResult = await client.runBacktest(strategyId, code, {
    startTime,
    endTime,
    baseCapital,
    frequency,
    benchmark
  }, context);

  const backtestId = backtestResult.backtestId || backtestResult.id;
  console.warn(`Backtest started! ID: ${backtestId}`);

  // 5. 轮询等待回测完成
  console.warn('Waiting for backtest to complete...');
  let isComplete = false;
  let attempts = 0;
  const maxAttempts = 60; // 最多等待5分钟
  
  const baseInterval = 2000;
  const maxInterval = 10000;
  
  while (!isComplete && attempts < maxAttempts) {
    const interval = Math.min(baseInterval * Math.pow(1.5, attempts), maxInterval);
    await new Promise(resolve => setTimeout(resolve, interval));
    attempts++;
    
    try {
      const result = await client.getBacktestResult(backtestId);
      const status = result.status || result.backtest?.status;
      const progress = result.progress || result.backtest?.progress || 0;
      
      process.stdout.write(`\r[Status: ${status || 'running'}, Progress: ${progress}%] Attempt ${attempts}/${maxAttempts}`);
      
      if (status === 'finished' || status === 'completed' || status === 'success') {
        isComplete = true;
        console.warn('\nBacktest completed!');
      } else if (status === 'failed' || status === 'error') {
        throw new Error(`Backtest failed: ${result.message || JSON.stringify(result)}`);
      }
} catch (error) {
        if (attempts >= maxAttempts) {
          const timeoutError = new Error(`Backtest timeout after ${maxAttempts} attempts: ${error.message}`);
          timeoutError.originalError = error;
          timeoutError.stack = `${timeoutError.stack}\nCaused by: ${error.stack}`;
          throw timeoutError;
        }
      }
  }

  if (!isComplete) {
    throw new Error('Backtest did not complete within timeout period');
  }

  // 6. 获取完整报告
  console.warn('Fetching detailed report...');
  const fullReport = await client.getFullReport(backtestId, context);

  // 7. 保存结果
  const resultPath = client.writeArtifact(`backtest-full-${backtestId}`, fullReport);
  console.warn(`Detailed report saved to: ${resultPath}`);

  return {
    backtestId,
    resultPath,
    summary: fullReport.summary
  };
}
