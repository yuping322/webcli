#!/usr/bin/env node
/**
 * RiceQuant 数据接口 run-skill.js
 *
 * 统一入口，支持 fetch-data / list-methods / test 三个 subcommand。
 * 基于 ricequant_data_cli.js 的执行机制，集成自动登录和 Notebook 执行。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { parseArgs, outputJSON, exitError } from '../../node_api/common/skill-cli.js';
import { runNotebookTest } from '../../node_api/ricequant_strategy/request/test-ricequant-notebook.js';
import { SESSION_FILE } from '../../node_api/ricequant_strategy/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Reuse codeMap from ricequant_data_cli.js for execution
// We inline a simplified version here to avoid circular dependency issues
const _RQFIELDS = ["open", "close", "high", "low", "volume", "total_turnover"];

const METHODS = {
  get_stock_daily: { desc: '获取股票日线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)', adjust: '复权类型(qfq/hfq/none,默认qfq)' } },
  get_stock_daily_batch: { desc: '批量获取股票日线', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)', adjust: '复权类型' } },
  get_stock_minute: { desc: '获取分钟行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)', freq: '频率(1min/5min/15min/30min/60min,默认5min)' } },
  get_call_auction: { desc: '获取集合竞价数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_valuation: { desc: '获取股票估值', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_valuation_batch: { desc: '批量获取估值数据', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_index_valuation: { desc: '获取指数估值', params: { index_symbol: '指数代码(默认000300.XSHG)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_financial: { desc: '获取财务报表', params: { symbol: '股票代码', table: '报表类型(income/balance/cashflow,默认income)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_finance_indicators: { desc: '获取财务指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_dividend: { desc: '获取分红送转', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_index_daily: { desc: '获取指数日线', params: { symbol: '指数代码(默认000300.XSHG)', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_index_components: { desc: '获取指数成分股', params: { index_symbol: '指数代码(默认000300.XSHG)', date: '日期(可选)' } },
  get_index_weights: { desc: '获取指数权重', params: { index_symbol: '指数代码(默认000300.XSHG)', date: '日期(可选)' } },
  get_industry_list: { desc: '获取行业分类列表', params: { level: '级别(可选,默认sw_l1)' } },
  get_industry_classification: { desc: '获取股票行业分类', params: { symbols: '股票代码列表', level: '级别(可选)' } },
  get_stock_industry: { desc: '获取个股行业信息', params: { symbol: '股票代码' } },
  get_industry_daily: { desc: '获取行业指数日线', params: { industry_name: '行业名称', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_bond_yield: { desc: '获取国债收益率', params: { date: '日期(可选)' } },
  get_market_spot: { desc: '获取全市场行情快照', params: { date: '日期(可选)' } },
  get_money_flow: { desc: '获取资金流向', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', frequency: '频率(可选,默认1d)' } },
  get_north_money: { desc: '获取北向资金', params: { symbols: '标的列表(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_north_money_holdings: { desc: '获取北向资金持仓', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_analyst_forecast: { desc: '获取分析师预测', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_data: { desc: '获取股东人数数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_macro_indicator: { desc: '获取宏观指标', params: { indicator_type: '指标类型(cpi/ppi/gdp/pmi/m2/shibor/reserve)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_margin_trading: { desc: '获取融资融券数据', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)', fields: '字段列表(可选)' } },
  get_trading_calendar: { desc: '获取交易日历', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_trade_days: { desc: '获取交易日列表', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_all_securities: { desc: '获取证券列表', params: { types: '类型列表(可选)', date: '日期(可选)' } },
  get_stock_info: { desc: '获取股票基本信息', params: { symbol: '股票代码' } },
  get_ah_premium: { desc: '获取AH股溢价', params: { symbol: '股票代码(可选)' } },
  get_dragon_tiger_list: { desc: '获取龙虎榜', params: { date: '日期(可选)', types: '类型(可选)' } },
  get_dragon_tiger_summary: { desc: '获取龙虎榜汇总', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', sides: '方向(可选)', types: '类型(可选)' } },
  get_limit_up_pool: { desc: '获取涨停股池', params: { date: '日期(可选)' } },
  get_limit_down_pool: { desc: '获取跌停股池', params: { date: '日期(可选)' } },
  get_limit_stats: { desc: '获取涨跌停统计', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_limit_list: { desc: '获取涨跌停列表', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_block_deal: { desc: '获取大宗交易', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_block_deal_summary: { desc: '获取大宗交易汇总', params: { date: '日期(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_equity_pledge: { desc: '获取股权质押', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_restricted_release: { desc: '获取限售解禁', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_goodwill_data: { desc: '获取商誉数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_repurchase_data: { desc: '获取回购数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_performance_forecast: { desc: '获取业绩预告', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_performance_express: { desc: '获取业绩快报', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_institutional_research: { desc: '获取机构调研', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_concept_list: { desc: '获取概念板块列表', params: {} },
  get_concept_constituents: { desc: '获取概念板块成分股', params: { concept_code: '概念板块代码' } },
  get_st_stocks: { desc: '获取ST股票列表', params: {} },
  get_name_history: { desc: '获取股票更名历史', params: { symbol: '股票代码' } },
  get_etf_list: { desc: '获取ETF列表', params: {} },
  get_etf_hist: { desc: '获取ETF历史行情', params: { symbol: 'ETF代码(默认510300.XSHG)', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_fund_nav: { desc: '获取基金净值', params: { symbol: '基金代码(默认510300.XSHG)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_convert_bond_list: { desc: '获取可转债列表', params: {} },
  get_convert_bond_hist: { desc: '获取可转债历史行情', params: { symbol: '可转债代码(默认113009.XSHG)', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_fund_portfolio: { desc: '获取基金持仓', params: { fund_code: '基金代码' } },
  get_lof_list: { desc: '获取LOF列表', params: {} },
  get_cpi_data: { desc: '获取CPI数据', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_ppi_data: { desc: '获取PPI数据', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_pmi_index: { desc: '获取PMI指数', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_m2_supply: { desc: '获取M2货币供应量', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_gdp: { desc: '获取GDP数据', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_gold_price: { desc: '获取黄金价格', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_crude_oil: { desc: '获取原油价格', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shibor_rate: { desc: '获取Shibor利率', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_social_financing: { desc: '获取社会融资规模', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_foreign_trade: { desc: '获取外贸数据', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_currency_exchange_rate: { desc: '获取汇率数据', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_macro_series: { desc: '获取宏观指标系列', params: { indicators: '指标列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_top_shareholders: { desc: '获取前十大股东', params: { symbol: '股票代码', top: '数量(默认10)' } },
  get_top10_float_shareholders: { desc: '获取前十大流通股东', params: { symbol: '股票代码', top: '数量(默认10)' } },
  get_institution_holdings: { desc: '获取机构持仓', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_changes: { desc: '获取股东增减持', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_futures_list: { desc: '获取期货列表', params: {} },
  get_futures_daily: { desc: '获取期货日线', params: { symbol: '期货代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_dominant_futures: { desc: '获取主力合约', params: { underlying: '标的(默认IF)' } },
  get_options_list: { desc: '获取期权列表', params: {} },
  get_options_daily: { desc: '获取期权日线', params: { symbol: '期权代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_tick_data: { desc: '获取Tick数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_current_snapshot: { desc: '获取实时快照', params: { symbols: '股票代码列表' } },
  get_turnover_rate: { desc: '获取换手率', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  is_suspended: { desc: '查询停牌状态', params: { symbols: '股票代码列表', date: '日期(可选)' } },
  get_shares: { desc: '获取股本数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_share_transformation: { desc: '获取股本变动', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_ex_factor: { desc: '获取复权因子', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_st_info: { desc: '获取ST信息', params: { symbols: '股票代码列表(可选)', date: '日期(可选)' } },
  get_stock_concept: { desc: '获取个股概念', params: { symbol: '股票代码' } },
  get_sector_stocks: { desc: '获取板块成分股', params: { sector: '板块名称', date: '日期(可选)' } },
  get_margin_stocks_list: { desc: '获取融资标的列表', params: { date: '日期(可选)' } },
  get_reserve_ratio: { desc: '获取存款准备金率', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_macro_factors: { desc: '获取宏观因子', params: { indicators: '指标列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_private_placement: { desc: '获取定向增发', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_allotment: { desc: '获取配股数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_split: { desc: '获取拆股数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_ma: { desc: '获取移动平均线', params: { symbol: '股票代码', window: '周期(默认20)', field: '字段(默认close)', count: '获取数量(可选)' } },
  get_macd: { desc: '获取MACD指标', params: { symbol: '股票代码', fast: '快线(默认12)', slow: '慢线(默认26)', signal: '信号线(默认9)', count: '获取数量(可选)' } },
  get_rsi: { desc: '获取RSI指标', params: { symbol: '股票代码', window: '周期(默认14)', count: '获取数量(可选)' } },
  get_bollinger: { desc: '获取布林带', params: { symbol: '股票代码', window: '周期(默认20)', num_std: '标准差倍数(默认2)', count: '获取数量(可选)' } },
  get_kdj: { desc: '获取KDJ指标', params: { symbol: '股票代码', n: '周期(默认9)', m1: 'K平滑(默认3)', m2: 'D平滑(默认3)', count: '获取数量(可选)' } },
  get_stock_screener: { desc: '股票筛选器', params: { filters: '筛选条件对象', date: '日期(可选)', limit: '数量限制(默认100)' } },
  get_factor_exposure: { desc: '因子暴露分析', params: { symbols: '股票代码列表', factors: '因子列表(可选)', date: '日期(可选)' } },
  get_futures_continuation: { desc: '获取期货连续合约', params: { underlying: '标的(默认IF)', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_options_chain: { desc: '获取期权链', params: { underlying: '标的(默认510050)', option_type: '类型(call/put/all,默认all)', date: '日期(可选)' } },
  get_previous_trading_date: { desc: '获取前一交易日', params: { date: '日期(可选)' } },
  get_next_trading_date: { desc: '获取下一交易日', params: { date: '日期(可选)' } },
};

function getNotebookUrlFromSession(sessionFile) {
  try {
    if (fs.existsSync(sessionFile || SESSION_FILE)) {
      const sessionData = JSON.parse(fs.readFileSync(sessionFile || SESSION_FILE, 'utf8'));
      return sessionData.directNotebookUrl || sessionData.notebookUrl || null;
    }
  } catch {}
  return null;
}

// Import codeMap dynamically to avoid duplication
async function getCodeMap() {
  const { codeMap } = await import('./ricequant_data_cli.js');
  return codeMap;
}

const PREFIX = `
import json
from datetime import datetime, timedelta
import pandas as pd
import numpy as np

def _to_dict(df):
    if df is None or df.empty:
        return {"data": [], "columns": [], "shape": [0, 0]}
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    elif isinstance(df.index, pd.DatetimeIndex):
        df = df.reset_index().rename(columns={'index': 'date'})
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    return {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}

def _normalize_symbol(symbol):
    if not symbol: return symbol
    symbol = str(symbol).strip()
    if '.' not in symbol:
        if symbol.startswith('6'): symbol += '.XSHG'
        elif symbol.startswith(('0', '3')): symbol += '.XSHE'
    return symbol

_RQFIELDS = ["open", "close", "high", "low", "volume", "total_turnover"]
`;

async function executeFunction(functionName, kwargs, options = {}) {
  // Load codeMap from ricequant_data_cli.js
  const cliModule = await import('./ricequant_data_cli.js');
  const codeMap = cliModule.codeMap || {};

  const functionCode = codeMap[functionName];
  if (!functionCode) {
    throw new Error(`不支持的函数: ${functionName}`);
  }

  const fullCode = PREFIX + `
function_name = "${functionName}"
kwargs = ${JSON.stringify(kwargs)}

_result = None
_error = None

try:
${functionCode.split('\n').map(line => '    ' + line).join('\n').trimEnd()}
except Exception as e:
    _error = str(e)

if _error:
    print(json.dumps({"error": _error, "function": function_name}))
else:
    print(json.dumps(_result, ensure_ascii=False, default=str))
`;

  const notebookUrl = process.env.RICEQUANT_NOTEBOOK_URL || getNotebookUrlFromSession(process.env.RICEQUANT_SESSION_FILE);

  const result = await runNotebookTest({
    sessionFile: process.env.RICEQUANT_SESSION_FILE,
    notebookUrl,
    cellSource: fullCode,
    timeoutMs: Number(options.timeoutMs || 120000),
    createNew: options.notebookId ? false : true,
    autoShutdown: options.noShutdown ? false : true,
    notebookId: options.notebookId || null,
  });

  if (!result.executions || result.executions.length === 0) {
    throw new Error('执行无输出');
  }

  const textOutput = result.executions[0].text_output;
  if (!textOutput) {
    throw new Error('执行无文本输出');
  }

  try {
    return JSON.parse(textOutput);
  } catch {
    return { data: textOutput, _raw: true };
  }
}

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

  try {
    const data = await executeFunction(functionName, params, {
      timeoutMs: args.timeout,
      notebookId: args['notebook-id'],
      noShutdown: args['no-shutdown']
    });
    return {
      status: 'success',
      function: functionName,
      params: params,
      ...data
    };
  } catch (error) {
    return {
      status: 'error',
      function: functionName,
      message: error.message
    };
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

async function testConnection(args) {
  try {
    const result = await executeFunction('get_all_securities', { types: ['stock'] }, {
      timeoutMs: args.timeout || 60000
    });
    if (result.error) {
      return { status: 'error', message: 'Connection failed', detail: result };
    }
    return { status: 'success', message: 'Connection OK', detail: result };
  } catch (error) {
    return { status: 'error', message: 'Connection failed', error: error.message };
  }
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
  --notebook-id <id>       Reuse existing notebook (optional)
  --no-shutdown            Keep notebook session alive
  --timeout <ms>           Timeout in ms (default: 120000)
  --help                   Show this help

Examples:
  node run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.XSHE","count":5}'
  node run-skill.js fetch-data --function get_index_components --params '{"index_symbol":"000300.XSHG"}'
  node run-skill.js list-methods
  node run-skill.js test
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
    case 'test':
      result = await testConnection(args);
      break;
    default:
      exitError(`Unknown subcommand: ${args.subcommand}`);
  }

  outputJSON(result);
}

main().catch(error => {
  console.error(JSON.stringify({ status: 'error', message: error.message }));
  process.exit(1);
});
