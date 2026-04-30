#!/usr/bin/env node
/**
 * BigQuant Strategy Skill
 * CLI 统一方案 v5 - A 组：回测
 *
 * 用法:
 *   node run-skill.js run-backtest --code <file.py> [options]
 *   node run-skill.js wait --backtest-id <id> [options]
 *   node run-skill.js fetch --backtest-id <id> [options]
 *   node run-skill.js list-strategies [options]
 *
 * 参数映射:
 *   --strategy/--cell-source → --code (自动检测 .py vs .json 扩展名)
 *   --start-date → --start
 *   --end-date → --end
 *   --frequency → --freq
 */

import { parseArgs, outputJSON, exitError } from '../common/skill-cli.js';
import { runStrategyTest } from './request/strategy-runner.js';
import { BigQuantClient } from './request/bigquant-client.js';
import { ensureBigQuantSession } from './request/ensure-session.js';
import { existsSync, readFileSync } from 'node:fs';

function detectCodeType(codePath) {
  if (!codePath) return 'cell';
  const ext = codePath.split('.').pop().toLowerCase();
  if (ext === 'json') return 'config';
  if (ext === 'py') return 'code';
  return 'cell';
}

function extractMetrics(result) {
  const metrics = result.metrics || {};
  const flat = {
    annualReturn: metrics.annualReturn,
    totalReturn: metrics.totalReturn,
    maxDrawdown: metrics.maxDrawdown,
    sharpe: metrics.sharpe,
    sortino: metrics.sortino,
    informationRatio: metrics.informationRatio,
    alpha: metrics.alpha,
    beta: metrics.beta,
    winRate: metrics.winRate,
    volatility: metrics.volatility,
    tradeCount: metrics.tradeCount,
    avgHoldingDays: metrics.avgHoldingDays,
  };
  Object.keys(flat).forEach(k => flat[k] === undefined && delete flat[k]);
  return flat;
}

function transformResult(result) {
  const flat = extractMetrics(result);
  return {
    status: result.success ? 'finished' : 'failed',
    backtest_id: result.taskId,
    ...flat,
    elapsed_seconds: result.elapsedSeconds,
    raw: {
      taskId: result.taskId,
      runId: result.runId,
      taskName: result.taskName,
      state: result.state,
      config: result.config,
      metrics: result.metrics,
      executions: result.executions,
      text_output: result.text_output,
      outputs: result.outputs,
      logs: result.logs,
      resultFile: result.resultFile
    }
  };
}

async function runBacktest(args) {
  const code = args.code || '';
  const codeType = detectCodeType(code);

  let strategyPath = null;
  let cellSource = null;

  if (codeType === 'code' || codeType === 'config') {
    if (!existsSync(code)) {
      return { status: 'error', message: `策略文件不存在: ${code}` };
    }
    strategyPath = code;
  } else {
    cellSource = code;
  }

  const result = await runStrategyTest({
    strategy: strategyPath,
    cellSource: cellSource,
    taskName: args.name,
    startDate: args.start || '2023-01-01',
    endDate: args.end || '2023-12-31',
    capital: Number(args.capital) || 100000,
    benchmark: args.benchmark || '000300.XSHG',
    frequency: args.freq || 'day',
    timeoutMs: Number(args.timeoutMs) || 300000,
    studioId: args.studioId,
    resourceSpecId: args.resourceSpecId
  });

  return transformResult(result);
}

async function waitBacktest(args) {
  const backtestId = args.backtestId || args.id;
  if (!backtestId) {
    return { status: 'error', message: '缺少 --backtest-id 参数' };
  }

  const session = await ensureBigQuantSession({});
  const client = new BigQuantClient(session);

  const maxWait = Number(args.maxWait) || 600;
  const pollInterval = Number(args.pollInterval) || 15;
  const start = Date.now();
  let lastState = '';

  console.warn(`Waiting for backtest ${backtestId}...`);

  while (Date.now() - start < maxWait * 1000) {
    const task = await client.getTask(backtestId);
    const state = task.data?.last_run?.state;

    if (state === 'completed' || state === 'success') {
      return {
        status: 'finished',
        backtest_id: backtestId,
        elapsed_seconds: (Date.now() - start) / 1000
      };
    }
    if (state === 'failed' || state === 'error') {
      return {
        status: 'failed',
        backtest_id: backtestId,
        elapsed_seconds: (Date.now() - start) / 1000
      };
    }

    if (state !== lastState) {
      console.warn(`[${state || 'running'}] Waiting... (${Math.round((Date.now() - start) / 1000)}s)`);
      lastState = state;
    }

    await client.sleep(pollInterval * 1000);
  }

  return {
    status: 'timeout',
    backtest_id: backtestId,
    elapsed_seconds: (Date.now() - start) / 1000
  };
}

async function fetchResults(args) {
  const backtestId = args.backtestId || args.id;
  if (!backtestId) {
    return { status: 'error', message: '缺少 --backtest-id 参数' };
  }

  const session = await ensureBigQuantSession({});
  const client = new BigQuantClient(session);

  const task = await client.getTask(backtestId);
  const taskData = task.data;
  const state = taskData?.last_run?.state;
  const runId = taskData?.last_run?.id;

  const outputs = await client.getNotebookOutputs(backtestId);
  const logs = runId ? await client.getLogs(runId, 200) : [];

  const outputText = outputs
    .map(o => {
      if (o.output_type === 'stream') return Array.isArray(o.text) ? o.text.join('') : String(o.text || '');
      if (o.output_type === 'error') return o.ename + ': ' + o.evalue;
      return '';
    })
    .filter(Boolean)
    .join('');

  const logOutput = logs
    .filter(l => !l.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} (?:任务运行|任务运行状态|\[info\s*\]|\[warn\s*\]|\[error\s*\])/))
    .join('\n');

  const textOutput = outputText || logOutput;

  const metrics = {};
  const patterns = [
    { key: 'totalReturn', re: /总收益[率:]?\s*([-\d.]+)\s*%/ },
    { key: 'annualReturn', re: /年化收益[率:]?\s*([-\d.]+)\s*%/ },
    { key: 'maxDrawdown', re: /最大回撤[率:]?\s*([-\d.]+)\s*%/ },
    { key: 'sharpe', re: /夏普[比率:]?\s*([-\d.]+)/ },
    { key: 'winRate', re: /胜率[:]?\s*([-\d.]+)\s*%/ },
    { key: 'tradeCount', re: /(?:总)?交易[次数日]?[数:]?\s*(\d+)/ },
  ];
  for (const { key, re } of patterns) {
    const m = textOutput.match(re);
    if (m) metrics[key] = parseFloat(m[1]);
  }

  const flat = extractMetrics({ metrics });
  const status = (state === 'completed' || state === 'success') ? 'finished'
    : (state === 'failed' || state === 'error') ? 'failed'
    : 'error';

  return {
    status,
    backtest_id: backtestId,
    ...flat,
    raw: {
      taskId: backtestId,
      runId,
      state,
      taskName: taskData?.name,
      outputs,
      logs,
      textOutput
    }
  };
}

async function listStrategies(args) {
  const session = await ensureBigQuantSession({});
  const client = new BigQuantClient(session);

  const result = await client.listTasks({ size: 100 });
  const tasks = result.data?.items || result.data || [];

  const strategies = tasks.map(t => ({
    id: t.id,
    name: t.name,
    state: t.last_run?.state || t.state,
    created_at: t.created_at
  }));

  return {
    status: 'finished',
    strategies
  };
}

async function listBacktests(args) {
  return {
    status: 'error',
    message: 'list-backtests not supported on BigQuant platform'
  };
}

async function getBacktestDetail(args) {
  const backtestId = args.backtestId || args.id;
  if (!backtestId) {
    return { status: 'error', message: 'Missing --backtest-id' };
  }

  const session = await ensureBigQuantSession({});
  const client = new BigQuantClient(session);

  const task = await client.getTask(backtestId);
  const taskData = task.data;

  return {
    status: 'finished',
    backtest_id: backtestId,
    taskName: taskData?.name,
    state: taskData?.last_run?.state,
    created_at: taskData?.created_at,
    raw: taskData
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.warn(`
用法: node run-skill.js <子命令> [选项]

子命令:
  run-backtest          提交并执行回测
  wait                   等待回测完成
  fetch                  获取回测结果
  list-strategies        列出策略
  list-backtests         列出回测历史
  get-backtest-detail    获取回测详情

run-backtest 选项:
  --code <path>          策略文件路径 (.py 或 .json)
  --start <date>         开始日期 (默认: 2023-01-01)
  --end <date>           结束日期 (默认: 2025-03-28)
  --capital <num>        初始资金 (默认: 100000)
  --freq <str>           频率 day/minute (默认: day)
  --benchmark <id>       基准指数 (默认: 000300.XSHG)
  --name <name>          任务名称
  --timeout-ms <ms>      超时毫秒 (默认: 300000)
  --studio-id <id>       Studio ID
  --resource-spec-id <id> 资源规格 ID
  --no-wait              异步提交，立即返回

wait 选项:
  --backtest-id <id>     回测 ID
  --max-wait <sec>       最大等待秒数 (默认: 600)
  --poll-interval <sec>  轮询间隔秒数 (默认: 15)

fetch 选项:
  --backtest-id <id>     回测 ID

list-strategies 选项:
  (无额外参数)
`);
    process.exit(0);
  }

  const subcommand = args.subcommand;

  try {
    let result;
    switch (subcommand) {
      case 'run-backtest':
        result = await runBacktest(args);
        break;
      case 'wait':
        result = await waitBacktest(args);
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
      default:
        exitError(`未知子命令: ${subcommand}`);
    }
    outputJSON(result);
  } catch (e) {
    outputJSON({ status: 'error', message: e.message });
  }
}

main();
