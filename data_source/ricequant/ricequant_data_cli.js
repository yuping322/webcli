#!/usr/bin/env node
/**
 * RiceQuant 数据接口 CLI (thin CLI pattern)
 *
 * 通过 CLI 调用 RiceQuant Notebook 执行数据获取操作。
 * 读取外部 executor 文件，使用 --function/--params 参数风格。
 *
 * Usage:
 *   node ricequant_data_cli.js --function <name> --params '<json>'
 *   node ricequant_data_cli.js --list
 *   node ricequant_data_cli.js --test
 *
 * Environment:
 *   RICEQUANT_SESSION_FILE - Session file path
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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

function parseArgsCompat(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const current = argv[i];
    if (!current.startsWith('--')) continue;
    const key = current.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
      continue;
    }
    if (next.startsWith('{') || next.startsWith('[')) {
      try { args[key] = JSON.parse(next); } catch { args[key] = next; }
    } else {
      args[key] = next;
    }
    i++;
  }
  return args;
}

async function runDataCall(functionName, params) {
  const executorCode = fs.readFileSync(EXECUTOR_FILE, 'utf8');
  const paramsStr = JSON.stringify(params);
  const fullCode = `
import json, os
os.environ['RICEQUANT_FUNCTION'] = '${functionName}'
os.environ['RICEQUANT_PARAMS'] = ${JSON.stringify(paramsStr)}
${executorCode}
main()
`;

  try {
    const result = await runNotebookTest({
      sessionFile: SESSION_FILE,
      cellSource: fullCode,
      mode: 'partial',
      timeoutMs: 120000,
      kernelName: 'python3',
      appendCell: true,
      autoShutdown: true,
      autoDeleteNotebook: true,
      'create-new': true,
    });

    const textOutput = extractTextOutput(result);
    try {
      const parsed = JSON.parse(textOutput);
      return parsed;
    } catch {
      return { data: textOutput };
    }
  } catch (error) {
    throw new Error(`执行失败: ${error.message}`);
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

async function main() {
  const args = parseArgsCompat(process.argv.slice(2));

  if (args.help) {
    console.log(`
RiceQuant Data CLI (thin CLI pattern)

Usage:
  RICEQUANT_SESSION_FILE=/path/to/session.json \\
  node ricequant_data_cli.js --function <name> --params '<json>'

Examples:
  node ricequant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
  node ricequant_data_cli.js --function get_all_securities --params '{"types":["stock"]}'
  node ricequant_data_cli.js --list
  node ricequant_data_cli.js --test
`);
    return;
  }

  if (args.list) {
    console.log(`可用方法 (${Object.keys(METHODS).length} 个):\n`);
    for (const [name, info] of Object.entries(METHODS)) {
      console.log(`  ${name}`);
      console.log(`    ${info.desc}`);
      const pc = Object.keys(info.params).length;
      if (pc > 0) {
        console.log(`    参数:`);
        for (const [pn, pd] of Object.entries(info.params)) {
          console.log(`      ${pn}: ${pd}`);
        }
      }
      console.log();
    }
    return;
  }

  if (args.test) {
    console.log('测试 RiceQuant 连接...');
    try {
      const result = await runDataCall('get_all_securities', { types: ['stock'] });
      if (result.error) {
        console.error('连接失败:', result.error);
        process.exit(1);
      }
      console.log('连接成功!');
      return;
    } catch (e) {
      console.error('连接失败:', e.message);
      process.exit(1);
    }
  }

  const functionName = args.function;
  const params = args.params || {};

  if (!functionName) {
    console.error('请指定 --function 参数');
    console.error('使用 --list 查看所有可用方法');
    process.exit(1);
  }

  if (!METHODS[functionName]) {
    console.error(`未知方法: ${functionName}`);
    console.error(`可用方法 (${Object.keys(METHODS).length} 个). 使用 --list 查看`);
    process.exit(1);
  }

  try {
    const result = await runDataCall(functionName, params);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ function: functionName, error: error.message }));
    process.exit(1);
  }
}

main().catch(error => {
  console.error(JSON.stringify({ error: error.message }));
  process.exit(1);
});
