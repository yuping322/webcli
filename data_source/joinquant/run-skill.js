#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, outputJSON, exitError } from '../../node_api/common/skill-cli.js';
import { runNotebookTest } from '../../node_api/joinquant_notebook/request/test-joinquant-notebook.js';
import { ensureJoinQuantSession } from '../../node_api/joinquant_notebook/request/ensure-joinquant-session.js';
import { OUTPUT_ROOT, SESSION_FILE, DEFAULT_NOTEBOOK_URL } from '../../node_api/joinquant_notebook/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXECUTOR_FILE = path.join(__dirname, 'joinquant_data_executor.py');

const METHODS = {
  // 第一类：行情数据
  get_stock_daily: { desc: '获取股票日线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', adjust: '复权: qfq/hfq/none(可选)' } },
  get_stock_daily_batch: { desc: '批量获取股票日线', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)', adjust: '复权(可选)' } },
  get_stock_minute: { desc: '获取分钟行情', params: { symbol: '股票代码', date: '交易日期', freq: '频率: 1min/5min(默认)/15min/30min/60min' } },
  get_call_auction: { desc: '获取集合竞价', params: { symbol: '股票代码', date: '交易日期' } },
  get_ticks: { desc: '获取Tick数据', params: { symbol: '股票代码', date: '交易日期' } },

  // 第二类：估值数据
  get_valuation: { desc: '获取股票估值(PE/PB/PS等)', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_index_valuation: { desc: '获取指数估值', params: { index_symbol: '指数代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 第三类：财务数据
  get_financial: { desc: '获取财务报表', params: { symbol: '股票代码', table: '报表类型: income/balance/cashflow(可选)', period: '周期: quarterly/annual/ttm(可选)' } },
  get_finance_indicators: { desc: '获取财务指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_dividend: { desc: '获取分红送转', params: { symbol: '股票代码' } },

  // 第四类：指数与行业
  get_index_daily: { desc: '获取指数日线', params: { symbol: '指数代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_index_components: { desc: '获取指数成分股', params: { index_symbol: '指数代码', date: '查询日期(可选)' } },
  get_index_list: { desc: '获取指数列表', params: { date: '查询日期(可选)' } },
  get_industry_daily: { desc: '获取行业指数行情', params: { industry_code: '行业代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_industry_list: { desc: '获取行业分类列表', params: { level: '行业级别: sw_l1/sw_l2/sw_l3(可选)' } },
  get_industry_classification: { desc: '获取股票行业分类', params: { symbols: '股票代码列表', level: '行业级别(可选)' } },
  get_industry_stocks: { desc: '获取行业成分股', params: { industry_code: '行业代码', date: '查询日期(可选)' } },

  // 第五类：宏观与情绪
  get_market_spot: { desc: '获取全市场行情快照', params: { date: '交易日期' } },
  get_money_flow: { desc: '获取资金流向', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_money_flow_pro: { desc: '获取资金流向(新版)', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_analyst_forecast: { desc: '获取分析师预测', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_data: { desc: '获取股东人数', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 第六类：辅助数据
  get_trading_calendar: { desc: '获取交易日历', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_stock_info: { desc: '获取股票基本信息', params: { symbol: '股票代码' } },
  get_security_info: { desc: '获取证券信息', params: { symbol: '标的代码' } },
  get_normalize_code: { desc: '标准化股票代码', params: { code: '原始代码' } },
  get_extras: { desc: '获取ST信息等', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_all_trade_days: { desc: '获取所有交易日', params: {} },

  // 第七类：交易事件
  get_dragon_tiger_list: { desc: '获取龙虎榜明细', params: { date: '交易日期' } },
  get_dragon_tiger_summary: { desc: '获取龙虎榜汇总', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_limit_up_pool: { desc: '获取涨停股池', params: { date: '交易日期' } },
  get_limit_down_pool: { desc: '获取跌停股池', params: { date: '交易日期' } },
  get_limit_stats: { desc: '获取涨跌停统计', params: { date: '交易日期' } },
  get_restricted_release: { desc: '获取限售解禁', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_restricted_release_detail: { desc: '获取限售解禁明细', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 第八类：融资融券
  get_margin_trading: { desc: '获取融资融券汇总', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_mtss: { desc: '获取个股融资融券', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_margincash_stocks: { desc: '获取融资标的列表', params: { date: '查询日期(可选)' } },
  get_marginsec_stocks: { desc: '获取融券标的列表', params: { date: '查询日期(可选)' } },

  // 第九类：AH股与沪深港通
  get_ah_premium: { desc: '获取AH股溢价率', params: { symbol: 'A股代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_north_money: { desc: '获取北向资金数据', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_north_money_holdings: { desc: '获取北向资金持股', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_north_top_active: { desc: '获取北向活跃股', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_hk_hold_calendar: { desc: '获取港股通日历', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 第十类：板块与概念
  get_concept_list: { desc: '获取概念板块列表', params: {} },
  get_concept_constituents: { desc: '获取概念板块成分股', params: { concept_code: '概念板块代码' } },
  get_concept: { desc: '获取股票所属概念', params: { symbol: '股票代码' } },
  get_stock_industry: { desc: '获取个股行业信息', params: { symbol: '股票代码' } },
  get_st_stocks: { desc: '获取ST股票列表', params: {} },
  get_status_change: { desc: '获取上市公司状态变动', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 第十一类：基金与可转债
  get_etf_list: { desc: '获取ETF列表', params: {} },
  get_etf_hist: { desc: '获取ETF历史行情', params: { symbol: 'ETF代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_lof_list: { desc: '获取LOF列表', params: {} },
  get_fund_list: { desc: '获取基金列表', params: {} },
  get_fund_nav: { desc: '获取基金净值', params: { symbol: '基金代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_fund_portfolio: { desc: '获取基金资产组合', params: { symbol: '基金代码' } },
  get_fund_portfolio_stock: { desc: '获取基金持仓股票', params: { symbol: '基金代码' } },
  get_convert_bond_list: { desc: '获取可转债列表', params: {} },
  get_convert_bond_hist: { desc: '获取可转债历史行情', params: { symbol: '可转债代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 第十二类：因子数据
  get_all_factors: { desc: '获取所有因子', params: {} },
  get_factor_kanban_values: { desc: '获取因子看板数据', params: { universe: '股票池: hs300/zz500(可选)', bt_cycle: '周期: month_3/year_1(可选)', model: '模型: long_only/long_short(可选)', category: '因子分类(可选)' } },

  // 第十三类：公司事件
  get_performance_forecast: { desc: '获取业绩预告', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_performance_express: { desc: '获取业绩快报', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_equity_pledge: { desc: '获取股权质押', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_name_history: { desc: '获取名称变更记录', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_top_shareholders: { desc: '获取前十大股东', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_top10_float_shareholders: { desc: '获取前十大流通股东', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_changes: { desc: '获取股东增减持', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_block_deal: { desc: '获取大宗交易', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_capital_change: { desc: '获取股本变动', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_employee_info: { desc: '获取员工信息', params: { symbol: '股票代码' } },

  // 第十四类：宏观数据
  get_macro_indicator: { desc: '获取宏观指标(占位)', params: { indicator_name: '指标名称(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_bond_yield: { desc: '获取国债收益率(占位)', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },

  // 其他
  get_all_securities: { desc: '获取证券列表', params: { types: '类型列表(可选,默认["stock"])', date: '日期(可选)' } },
  get_trade_days: { desc: '获取交易日列表', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '数量(可选)' } },
  get_current_data: { desc: '获取当前行情', params: { symbols: '股票代码列表' } },
};

function getNotebookUrlFromSession(sessionFile) {
  try {
    if (fs.existsSync(sessionFile)) {
      const sessionData = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
      return sessionData.directNotebookUrl || sessionData.notebookUrl || DEFAULT_NOTEBOOK_URL;
    }
  } catch {}
  return DEFAULT_NOTEBOOK_URL;
}

function resolveNotebookUrl(args) {
  return args.notebookUrl || getNotebookUrlFromSession(args.sessionFile || SESSION_FILE);
}

async function ensureSession(options = {}) {
  const sessionFile = options.sessionFile || SESSION_FILE;
  const notebookUrl = options.notebookUrl || getNotebookUrlFromSession(sessionFile);
  await ensureJoinQuantSession({
    sessionFile,
    notebookUrl,
    outputRoot: OUTPUT_ROOT,
    forceRefresh: false,
    headed: options.headed,
    headless: !options.headed
  });
  return JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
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

  const executorCode = fs.readFileSync(EXECUTOR_FILE, 'utf8');
  const paramsStr2 = JSON.stringify(params);
  const fullCode = `
import json, os
os.environ['JQ_FUNCTION'] = '${functionName}'
os.environ['JQ_PARAMS'] = ${JSON.stringify(paramsStr2)}
${executorCode}
main()
`;

  try {
    const notebookUrl = resolveNotebookUrl(args);
    const sessionPayload = await ensureSession({
      sessionFile: args.sessionFile,
      notebookUrl,
      headed: args.headed
    });

    const result = await runNotebookTest({
      sessionFile: args.sessionFile,
      notebookUrl,
      outputRoot: OUTPUT_ROOT,
      cellSource: fullCode,
      mode: 'partial',
      timeoutMs: Number(args.timeout || 120000),
      kernelName: args.kernel || 'python3',
      appendCell: true,
      headed: args.headed,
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
  if (text.includes('__ERROR__')) {
    const errLine = text.split('\n').find(l => l.includes('__ERROR__'));
    return { data: null, error: errLine ? errLine.replace('__ERROR__: ', '') : text };
  }
  if (text.includes('__RESULT_TYPE__')) {
    const lines = text.split('\n');
    let typeLine = '';
    let shapeLine = '';
    let dataStart = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('__RESULT_TYPE__')) typeLine = lines[i].replace('__RESULT_TYPE__', '').trim();
      if (lines[i].includes('__RESULT_SHAPE__')) shapeLine = lines[i].replace('__RESULT_SHAPE__', '').trim();
      if (lines[i].includes('__RESULT_DATA__')) { dataStart = i + 1; break; }
    }
    const dataLines = dataStart > 0 ? lines.slice(dataStart).filter(l => l.trim()).join('\n') : '';
    const dataType = typeLine;
    const shape = shapeLine;

    if (dataType === 'DataFrame') {
      return {
        data_type: 'DataFrame',
        shape: shape,
        data: dataLines || '__EMPTY__'
      };
    }
    if (dataType === 'list' || dataType === 'dict') {
      try {
        return {
          data_type: dataType,
          data: JSON.parse(dataLines)
        };
      } catch {
        return {
          data_type: dataType,
          data: dataLines
        };
      }
    }
    return {
      data_type: dataType,
      data: dataLines || text
    };
  }
  return { data: text };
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
JoinQuant Data Source - run-skill.js

Usage:
  node run-skill.js fetch-data --function <name> --params '<json>' [options]
  node run-skill.js list-methods
  node run-skill.js test

Subcommands:
  fetch-data              Execute a data API call
  list-methods            List all available data methods
  test                    Test connection to JoinQuant

Options:
  --function, --fn <name>  Method name to call
  --params <json>          JSON params string
  --notebook-url <url>     Notebook URL (optional)
  --session-file <path>    Session file path (optional)
  --timeout <ms>           Timeout in ms (default: 120000)
  --headed                 Run browser in headed mode (for login debug)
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
      const testResult = await fetchData({ ...args, function: 'get_all_securities', params: { types: ['stock'], date: '2024-01-02' } });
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

main().catch(e => exitError(e.message));
