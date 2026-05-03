#!/usr/bin/env node
/**
 * RiceQuant 数据接口 run-skill.js (thin CLI pattern)
 *
 * 统一入口，支持 fetch-data / list-methods / test 三个 subcommand。
 * 读取外部 executor 文件，使用 --function/--params 参数风格。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { parseArgs, outputJSON, exitError } from '../../node_api/common/skill-cli.js';
import { runNotebookTest } from '../../node_api/ricequant_strategy/request/test-ricequant-notebook.js';
import { SESSION_FILE } from '../../node_api/ricequant_strategy/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXECUTOR_FILE = path.join(__dirname, 'ricequant_data_executor.py');

const METHODS = {
  // 行情数据
  get_stock_daily: { desc: '获取股票日线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', adjust: '复权: qfq/hfq/none(可选)' } },
  get_stock_daily_batch: { desc: '批量获取股票日线', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_stock_minute: { desc: '获取分钟行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', freq: '频率: 1min/5min(默认)/15min/30min/60min' } },
  
  // 指数数据
  get_index_daily: { desc: '获取指数日线', params: { symbol: '指数代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_index_components: { desc: '获取指数成分股', params: { index_symbol: '指数代码', date: '查询日期(可选)' } },
  get_index_list: { desc: '获取指数列表', params: {} },
  
  // 交易日历
  get_trading_calendar: { desc: '获取交易日历', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_trade_days: { desc: '获取交易日列表', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  
  // 股票信息
  get_stock_info: { desc: '获取股票基本信息', params: { symbol: '股票代码' } },
  get_all_securities: { desc: '获取证券列表', params: { types: '类型列表(可选)', date: '日期(可选)' } },
  
  // 估值数据
  get_valuation: { desc: '获取股票估值', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_index_valuation: { desc: '获取指数估值', params: { index_symbol: '指数代码', date: '查询日期(可选)' } },
  
  // 财务数据
  get_financial: { desc: '获取财务报表', params: { symbol: '股票代码', table: '报表类型: income/balance/cashflow(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_dividend: { desc: '获取分红送转', params: { symbol: '股票代码' } },
  
  // 期货数据
  get_future_daily: { desc: '获取期货日线', params: { symbol: '期货代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_future_list: { desc: '获取期货列表', params: {} },
  
  // 期权数据
  get_option_daily: { desc: '获取期权日线', params: { symbol: '期权代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_options_chain: { desc: '获取期权链', params: { underlying: '标的代码', option_type: '类型: call/put/all(默认)', date: '查询日期(可选)' } },
  get_option_list: { desc: '获取期权列表', params: {} },
  
  // 基金数据
  get_fund_list: { desc: '获取基金列表', params: {} },
  get_fund_daily: { desc: '获取基金日线', params: { symbol: '基金代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  
  // 因子数据
  get_factor: { desc: '获取因子数据', params: { symbols: '股票代码列表', factors: '因子列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_factor_exposure: { desc: '获取因子暴露', params: { symbols: '股票代码列表', factors: '因子列表', date: '查询日期(可选)' } },
  get_stock_screener: { desc: '股票筛选器', params: { filters: '筛选条件', date: '查询日期(可选)', limit: '数量限制(可选)' } },
  
  // 其他
  get_market_snapshot: { desc: '获取市场快照', params: { date: '交易日期(可选)' } },
  get_industry_list: { desc: '获取行业分类列表', params: {} },
};

async function fetchData(args) {
  const functionName = args.function || args.fn;
  const paramsStr = args.params || '{}';
  let params;
  try {
    params = JSON.parse(typeof paramsStr === 'string' ? paramsStr : JSON.stringify(paramsStr));
  } catch {
    params = {};
  }

  if (!functionName) {
    return { status: 'error', message: '需要 --function 参数指定方法名' };
  }

  if (!METHODS[functionName]) {
    return { status: 'error', message: `未知方法: ${functionName}`, available: Object.keys(METHODS) };
  }

  const executorCode = fs.readFileSync(EXECUTOR_FILE, 'utf8');
  const paramsStr2 = JSON.stringify(params);
  const fullCode = `
import json, os
os.environ['RICEQUANT_FUNCTION'] = '${functionName}'
os.environ['RICEQUANT_PARAMS'] = ${JSON.stringify(paramsStr2)}
${executorCode}
main()
`;

  try {
    const result = await runNotebookTest({
      sessionFile: SESSION_FILE,
      cellSource: fullCode,
      mode: 'partial',
      timeoutMs: Number(args.timeout || 120000),
      kernelName: 'python3',
      appendCell: true,
      autoShutdown: true,
      autoDeleteNotebook: true,
      'create-new': true,
    });

    const textOutput = extractTextOutput(result);
    const parsed = parseOutput(textOutput);
    return {
      status: 'success',
      function: functionName,
      params: params,
      ...parsed
    };
  } catch (error) {
    return {
      status: 'error',
      function: functionName,
      message: error.message
    };
  }
}

function extractTextOutput(result) {
  if (!result || !result.executions) return '';
  for (const exec of result.executions) {
    if (exec.text_output) return exec.text_output;
    if (exec.outputs) {
      for (const o of exec.outputs) {
        if (o.output_type === 'stream' && o.text) {
          return Array.isArray(o.text) ? o.text.join('') : String(o.text);
        }
        if (o.output_type === 'execute_result' && o.data && o.data['text/plain']) {
          return Array.isArray(o.data['text/plain']) ? o.data['text/plain'].join('') : String(o.data['text/plain']);
        }
      }
    }
  }
  return result.text_output || '';
}

function parseOutput(text) {
  if (!text) return { data: null, note: 'no output' };
  try {
    return JSON.parse(text);
  } catch {
    return { data: text };
  }
}

async function listMethods(args) {
  const list = Object.entries(METHODS).map(([name, info]) => ({
    name,
    desc: info.desc,
    params: info.params
  }));
  return { status: 'success', methods: list, count: list.length };
}

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
RiceQuant Data Source - run-skill.js

Usage:
  node run-skill.js fetch-data --function <name> --params '<json>' [options]
  node run-skill.js list-methods
  node run-skill.js test

Subcommands:
  fetch-data              Execute a data API call
  list-methods            List all available data methods
  test                    Test connection to RiceQuant

Options:
  --function, --fn <name>  Method name to call
  --params <json>          JSON params string
  --timeout <ms>           Timeout in ms (default: 120000)
  --help                   Show this help

Examples:
  node run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
  node run-skill.js fetch-data --function get_all_securities --params '{"types":["stock"]}'
  node run-skill.js list-methods
`);
    process.exit(0);
  }

  let result;
  switch (args.subcommand) {
    case 'fetch-data':
      result = await fetchData(args);
      break;
    case 'list-methods':
      result = await listMethods(args);
      break;
    case 'test': {
      const testResult = await fetchData({ ...args, function: 'get_all_securities', params: { types: ['stock'] } });
      if (testResult.status === 'success') {
        result = { status: 'success', message: 'Connection OK', detail: testResult };
      } else {
        result = { status: 'error', message: 'Connection failed', detail: testResult };
      }
      break;
    }
    default:
      exitError(`Unknown subcommand: ${args.subcommand}`);
  }

  outputJSON(result);
}

main().catch(error => {
  console.error(JSON.stringify({ status: 'error', message: error.message }));
  process.exit(1);
});
