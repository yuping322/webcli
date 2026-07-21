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
import { parseArgs, outputJSON, exitError } from '../../common/skill-cli.js';
import {
  resolveSessionFile,
  ensureSession,
} from '../../common/data-source-cli.js';
import { runNotebookTest } from '../../ricequant_strategy/request/test-ricequant-notebook.js';
import { SESSION_FILE } from '../../ricequant_strategy/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXECUTOR_FILE = path.join(__dirname, 'ricequant_data_executor.py');

const METHODS = {
  // 行情数据
  get_stock_daily: { desc: '获取股票日线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', adjust: '复权: qfq/hfq/none(可选)' } },
  get_stock_daily_batch: { desc: '批量获取股票日线', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', adjust: '复权(可选)' } },
  get_stock_minute: { desc: '获取分钟行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', freq: '频率: 1min/5min(默认)/15min/30min/60min' } },
  get_call_auction: { desc: '获取集合竞价数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 估值数据
  get_valuation: { desc: '获取股票估值', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_valuation_batch: { desc: '批量获取股票估值', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_index_valuation: { desc: '获取指数估值', params: { index_symbol: '指数代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 财务数据
  get_financial: { desc: '获取财务报表', params: { symbol: '股票代码', table: '报表类型: income/balance/cashflow(可选)', period: 'period(可选)' } },
  get_finance_indicators: { desc: '获取财务指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_dividend: { desc: '获取分红送转', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 指数与行业
  get_index_daily: { desc: '获取指数日线', params: { symbol: '指数代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_index_components: { desc: '获取指数成分股', params: { index_symbol: '指数代码', date: '查询日期(可选)' } },
  get_index_weights: { desc: '获取指数权重', params: { index_symbol: '指数代码', date: '查询日期(可选)' } },
  get_industry_daily: { desc: '获取行业指数日线', params: { industry_name: '行业名称', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_industry_list: { desc: '获取行业分类列表', params: { level: '级别(可选)' } },
  get_industry_classification: { desc: '获取行业分类', params: { symbols: '股票代码列表', level: '级别(可选)' } },
  get_stock_industry: { desc: '获取个股行业', params: { symbol: '股票代码' } },

  // 宏观与情绪
  get_market_spot: { desc: '获取市场快照', params: { date: '交易日期(可选)' } },
  get_bond_yield: { desc: '获取债券收益率', params: { date: '日期(可选)' } },
  get_money_flow: { desc: '获取资金流向', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', frequency: '频率(可选)' } },
  get_north_money: { desc: '获取北向资金', params: { symbols: '股票代码或连接类型', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_north_money_holdings: { desc: '获取北向资金持仓', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_margin_trading: { desc: '获取融资融券数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', fields: '字段(可选)' } },
  get_macro_indicator: { desc: '获取宏观指标', params: { indicator_type: '指标类型', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_analyst_forecast: { desc: '获取分析师预测', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_data: { desc: '获取股东人数数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 辅助数据
  get_trading_calendar: { desc: '获取交易日历', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_trade_days: { desc: '获取交易日列表', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_all_securities: { desc: '获取证券列表', params: { types: '类型列表(可选)', date: '日期(可选)' } },
  get_stock_info: { desc: '获取股票基本信息', params: { symbol: '股票代码' } },
  get_ah_premium: { desc: '获取AH股溢价', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_previous_trading_date: { desc: '获取前一交易日', params: { date: '日期(可选)' } },
  get_next_trading_date: { desc: '获取下一交易日', params: { date: '日期(可选)' } },

  // 交易事件
  get_dragon_tiger_list: { desc: '获取龙虎榜列表', params: { date: '日期', types: '类型(可选)' } },
  get_dragon_tiger_summary: { desc: '获取龙虎榜汇总', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', sides: 'sides(可选)', types: 'types(可选)' } },
  get_limit_up_pool: { desc: '获取涨停股票池', params: { date: '日期' } },
  get_limit_down_pool: { desc: '获取跌停股票池', params: { date: '日期' } },
  get_limit_stats: { desc: '获取涨跌停统计', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_limit_list: { desc: '获取涨跌停列表', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_block_deal: { desc: '获取大宗交易', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_block_deal_summary: { desc: '获取大宗交易汇总', params: { date: '日期(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 公司事件
  get_equity_pledge: { desc: '获取股权质押', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_restricted_release: { desc: '获取限售解禁', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_goodwill_data: { desc: '获取商誉数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_repurchase_data: { desc: '获取回购数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_performance_forecast: { desc: '获取业绩预告', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_performance_express: { desc: '获取业绩快报', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_institutional_research: { desc: '获取机构调研', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 板块与概念
  get_concept_list: { desc: '获取概念板块列表', params: {} },
  get_concept_constituents: { desc: '获取概念板块成分股', params: { concept_code: '概念代码' } },
  get_st_stocks: { desc: '获取ST股票列表', params: {} },
  get_name_history: { desc: '获取股票更名历史', params: { symbol: '股票代码' } },

  // 基金与可转债
  get_etf_list: { desc: '获取ETF列表', params: {} },
  get_etf_hist: { desc: '获取ETF历史行情', params: { symbol: 'ETF代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_fund_nav: { desc: '获取基金净值', params: { symbol: '基金代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_convert_bond_list: { desc: '获取可转债列表', params: {} },
  get_convert_bond_hist: { desc: '获取可转债历史行情', params: { symbol: '可转债代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_fund_portfolio: { desc: '获取基金持仓', params: { fund_code: '基金代码' } },
  get_lof_list: { desc: '获取LOF列表', params: {} },

  // 宏观扩展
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
  get_macro_series: { desc: '获取宏观数据序列', params: { indicators: '指标列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 股东深度
  get_top_shareholders: { desc: '获取前十大股东', params: { symbol: '股票代码', top: '数量(可选)' } },
  get_top10_float_shareholders: { desc: '获取前十大流通股东', params: { symbol: '股票代码', top: '数量(可选)' } },
  get_institution_holdings: { desc: '获取机构持仓详情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_changes: { desc: '获取股东增减持', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 期货
  get_futures_list: { desc: '获取期货列表', params: {} },
  get_futures_daily: { desc: '获取期货日线', params: { symbol: '期货代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_dominant_futures: { desc: '获取主力合约', params: { underlying: '标的' } },

  // 期权
  get_options_list: { desc: '获取期权列表', params: {} },
  get_options_daily: { desc: '获取期权日线', params: { symbol: '期权代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // Tick与快照
  get_tick_data: { desc: '获取Tick数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_current_snapshot: { desc: '获取实时快照', params: { symbols: '股票代码列表' } },

  // 换手率与停牌
  get_turnover_rate: { desc: '获取换手率', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  is_suspended: { desc: '查询是否停牌', params: { symbols: '股票代码列表', date: '日期(可选)' } },

  // 股本与除权除息
  get_shares: { desc: '获取股本数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_share_transformation: { desc: '获取股本变动', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_ex_factor: { desc: '获取复权因子', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // ST信息与板块概念
  get_st_info: { desc: '获取ST信息', params: { symbols: '股票代码列表', date: '日期(可选)' } },
  get_stock_concept: { desc: '获取个股概念', params: { symbol: '股票代码' } },
  get_sector_stocks: { desc: '获取板块成分股', params: { sector: '板块名称', date: '日期(可选)' } },

  // 融资标的
  get_margin_stocks_list: { desc: '获取融资标的列表', params: { date: '日期(可选)' } },

  // 宏观数据补充
  get_reserve_ratio: { desc: '获取存款准备金率', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_macro_factors: { desc: '获取宏观因子', params: { indicators: '指标列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 公司事件补充
  get_private_placement: { desc: '获取定向增发', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_allotment: { desc: '获取配股数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_split: { desc: '获取拆股数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 技术指标
  get_ma: { desc: '获取移动平均线', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', window: '窗口(可选)', field: '字段(可选)' } },
  get_macd: { desc: '获取MACD指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', fast: '快线(可选)', slow: '慢线(可选)', signal: '信号线(可选)' } },
  get_rsi: { desc: '获取RSI指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', window: '窗口(可选)' } },
  get_bollinger: { desc: '获取布林带', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', window: '窗口(可选)', num_std: '标准差倍数(可选)' } },
  get_kdj: { desc: '获取KDJ指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', n: '周期(可选)', m1: 'M1(可选)', m2: 'M2(可选)' } },

  // 基本面筛选
  get_stock_screener: { desc: '股票筛选器', params: { filters: '筛选条件', date: '查询日期(可选)', limit: '数量限制(可选)' } },
  get_factor_exposure: { desc: '获取因子暴露', params: { symbols: '股票代码列表', factors: '因子列表', date: '查询日期(可选)' } },

  // 期货增强
  get_futures_continuation: { desc: '获取期货连续合约', params: { underlying: '标的', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },

  // 期权增强
  get_options_chain: { desc: '获取期权链', params: { underlying: '标的代码', option_type: '类型: call/put/all(默认)', date: '查询日期(可选)' } },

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
  // Support legacy positional args: node cli.js functionName '{"params":...}'
  if (!args.function && argv.length >= 1) {
    const first = argv[0];
    if (!first.startsWith('--')) {
      args.function = first;
      if (argv.length >= 2 && !argv[1].startsWith('--')) {
        try {
          args.params = JSON.parse(argv[1]);
        } catch {
          args.params = argv[1];
        }
      }
    }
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

// ------------------------------------------------------------------
// Phase 2 registry hooks
// ------------------------------------------------------------------

const SITE = 'ricequant';
const ENV_VAR = 'RICEQUANT_SESSION_FILE';

/**
 * Registry hook. Called by `node_api/data_source/registry.js#autoRegister`.
 */
export function register(registerFn) {
  registerFn({
    site: SITE,
    envVar: ENV_VAR,
    executor: EXECUTOR_FILE,
    METHODS,
  });
}

/**
 * Programmatic entry. Returns the parsed JSON envelope from the executor or an
 * error envelope on failure.
 */
export async function run({ sessionFile: sessionFileArg, functionName, kwargs = {} } = {}) {
  if (!functionName) return { status: 'error', message: 'missing functionName' };
  if (!METHODS[functionName]) {
    return { status: 'error', message: `${SITE} does not expose function: ${functionName}` };
  }

  // 1. Session discovery
  const sessionFile = sessionFileArg
    || resolveSessionFile(SITE, ENV_VAR)
    || (process.env[ENV_VAR] || SESSION_FILE);

  // 2. Validate / auto-login
  try {
    await ensureSession(SITE, sessionFile, '');
  } catch (err) {
    return { status: 'error', message: `session error: ${err.message}` };
  }

  // 3. Per-function executor call (delegates to existing runDataCall)
  try {
    const result = await runDataCall(functionName, kwargs);
    if (result && typeof result === 'object' && 'error' in result) {
      return { status: 'error', message: result.error };
    }
    return { status: 'ok', data: result };
  } catch (e) {
    return { status: 'error', message: `execute failed: ${e.message}` };
  }
}

// Re-export the existing argv parser so the unified CLI can use it directly.
export { parseArgsCompat };

/**
 * Direct CLI invocation shim. Routes through `node_api/data_source/cli.js` so
 * behavior matches the unified entry point (--list, --test, --function, etc.).
 */
const __fileURL = fileURLToPath(import.meta.url);
const myFileURL = fileURLToPath(import.meta.url);
const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(myFileURL);
if (invokedDirectly) {
  const args = parseArgsCompat(process.argv.slice(2));
  const flagArgs = [];
  if (args.help) flagArgs.push('--help');
  else if (args.list) flagArgs.push('--source=ricequant', '--list');
  else if (args.test) flagArgs.push('--source=ricequant', '--test');
  else if (args.function) {
    flagArgs.push('--source=ricequant', `--function=${args.function}`);
    flagArgs.push(`--params=${typeof args.params === 'string' ? args.params : JSON.stringify(args.params || {})}`);
  } else {
    console.error('Use: node ricequant_data_cli.js --function <name> --params <json>');
    console.error('     node ricequant_data_cli.js --list | --test | --help');
    process.exit(1);
  }

  import('../cli.js').then(({ run: cliRun }) => cliRun(flagArgs));
}
