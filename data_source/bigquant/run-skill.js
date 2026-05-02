#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { parseArgs, outputJSON, exitError } from '../../node_api/common/skill-cli.js';
import { BigQuantClient } from '../../node_api/bigquant_strategy/request/bigquant-client.js';
import { ensureBigQuantSession } from '../../node_api/bigquant_strategy/request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION_FILE = process.env.BIGQUANT_SESSION_FILE || path.join(__dirname, '../../node_api/bigquant_strategy/data/session.json');
const EXECUTOR_FILE = path.join(__dirname, 'bigquant_data_executor.py');

const METHODS = {
  get_stock_daily: { desc: '获取股票日线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_daily_batch: { desc: '批量获取股票日线', params: { symbols: '股票代码列表', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_minute: { desc: '获取分钟行情', params: { symbol: '股票代码', date: '交易日期', count: '获取数量(可选)' } },
  get_valuation: { desc: '获取股票估值', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_index_daily: { desc: '获取指数日线', params: { symbol: '指数代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_index_valuation: { desc: '获取指数估值', params: { index_symbol: '指数代码', end_date: '结束日期(可选)' } },
  get_index_components: { desc: '获取指数成分股', params: { index_symbol: '指数代码' } },
  get_index_list: { desc: '获取指数列表', params: {} },
  get_trading_calendar: { desc: '获取交易日历', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_trade_days: { desc: '获取交易日列表', params: { start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_info: { desc: '获取股票基本信息', params: { symbol: '股票代码' } },
  get_all_securities: { desc: '获取证券列表', params: { types: '类型列表(可选)', count: '获取数量(可选)' } },
  get_stock_list: { desc: '分页获取股票列表', params: { page: '页码(可选)', page_size: '每页数量(可选)' } },
  get_industry_list: { desc: '获取行业分类列表', params: {} },
  get_industry_classification: { desc: '获取股票行业分类', params: { symbols: '股票代码列表(可选)' } },
  get_stock_industry: { desc: '获取个股行业信息', params: { symbol: '股票代码' } },
  get_financial: { desc: '获取财务报表', params: { symbol: '股票代码', table: '报表类型(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_finance_indicators: { desc: '获取财务指标', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_dividend: { desc: '获取分红送转', params: { symbol: '股票代码' } },
  get_market_spot: { desc: '获取全市场行情快照', params: { date: '交易日期(可选)', count: '获取数量(可选)' } },
  get_money_flow: { desc: '获取资金流向', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_shareholder_data: { desc: '获取股东数据', params: { symbol: '股票代码' } },
  get_suspend_data: { desc: '获取停牌数据', params: { symbol: '股票代码(可选)', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_limit_up_pool: { desc: '获取涨停股池', params: { date: '交易日期(可选)' } },
  get_limit_down_pool: { desc: '获取跌停股池', params: { date: '交易日期(可选)' } },
  get_limit_up_stats: { desc: '获取涨停统计', params: { date: '交易日期(可选)' } },
  get_limit_down_stats: { desc: '获取跌停统计', params: { date: '交易日期(可选)' } },
  get_daily_market_summary: { desc: '获取每日市场汇总', params: { date: '交易日期(可选)' } },
  get_margin_trading: { desc: '获取融资融券数据', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)' } },
  get_concept_list: { desc: '获取概念板块列表', params: {} },
  get_concept_constituents: { desc: '获取概念板块成分股', params: { concept_code: '概念板块代码' } },
  get_st_stocks: { desc: '获取ST股票列表', params: {} },
  get_stock_st_mark: { desc: '获取股票ST标记', params: { symbol: '股票代码' } },
  get_etf_list: { desc: '获取ETF列表', params: {} },
  get_etf_hist: { desc: '获取ETF历史行情', params: { symbol: 'ETF代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_convert_bond_list: { desc: '获取可转债列表', params: {} },
  get_convert_bond_hist: { desc: '获取可转债历史行情', params: { symbol: '可转债代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_macro_data: { desc: '获取宏观数据', params: { indicator: '指标(可选)', count: '获取数量(可选)' } },
  get_fund_list: { desc: '获取基金列表', params: {} },
  get_fund_daily: { desc: '获取基金日线行情', params: { symbol: '基金代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_future_list: { desc: '获取期货列表', params: {} },
  get_future_daily: { desc: '获取期货日线行情', params: { symbol: '期货代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_option_daily: { desc: '获取期权日线行情', params: { symbol: '期权代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_valuation_batch: { desc: '批量获取估值数据', params: { symbols: '股票代码列表(可选)', date: '日期(可选)' } },
  get_market_cap_ranking: { desc: '获取市值排名', params: { date: '日期(可选)', count: '获取数量(可选)' } },
  get_pe_ranking: { desc: '获取PE排名', params: { date: '日期(可选)', count: '获取数量(可选)', min_pe: '最小PE(可选)', max_pe: '最大PE(可选)' } },
  get_pb_ranking: { desc: '获取PB排名', params: { date: '日期(可选)', count: '获取数量(可选)', min_pb: '最小PB(可选)', max_pb: '最大PB(可选)' } },
  get_turnover_ranking: { desc: '获取换手率排名', params: { date: '日期(可选)', count: '获取数量(可选)' } },
  get_stock_real_bar1d: { desc: '获取未复权日线', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_bar1m: { desc: '获取1分钟行情', params: { symbol: '股票代码', date: '交易日期', count: '获取数量(可选)' } },
  get_stock_weekly: { desc: '获取周线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_monthly: { desc: '获取月线行情', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_status: { desc: '获取股票状态', params: { symbol: '股票代码', date: '日期(可选)' } },
  get_index_weights: { desc: '获取指数权重', params: { index_symbol: '指数代码', date: '日期(可选)' } },
  get_income_sheet: { desc: '获取利润表', params: { symbol: '股票代码', start: '开始日期(可选)', end: '结束日期(可选)' } },
  get_balance_sheet: { desc: '获取资产负债表', params: { symbol: '股票代码', start: '开始日期(可选)', end: '结束日期(可选)' } },
  get_cash_flow_sheet: { desc: '获取现金流量表', params: { symbol: '股票代码', start: '开始日期(可选)', end: '结束日期(可选)' } },
  get_stock_announcement: { desc: '获取公告数据', params: { symbol: '股票代码', start: '开始日期(可选)', end: '结束日期(可选)', count: '获取数量(可选)' } },
  get_stock_rights_issue: { desc: '获取配股数据', params: { symbol: '股票代码', count: '获取数量(可选)' } },
  get_stock_split: { desc: '获取拆股数据', params: { symbol: '股票代码', count: '获取数量(可选)' } },
  get_stock_repurchase: { desc: '获取回购数据', params: { symbol: '股票代码', count: '获取数量(可选)' } },
  get_macro_national_economy: { desc: '获取国民经济数据', params: { indicator: '指标(可选)', count: '获取数量(可选)' } },
  get_macro_cpi: { desc: '获取CPI数据', params: { count: '获取数量(可选)' } },
  get_macro_ppi: { desc: '获取PPI数据', params: { count: '获取数量(可选)' } },
  get_macro_pmi: { desc: '获取PMI数据', params: { count: '获取数量(可选)' } },
  get_hk_stock_daily: { desc: '获取港股日线', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_us_stock_daily: { desc: '获取美股日线', params: { symbol: '股票代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  get_bond_daily: { desc: '获取债券行情', params: { symbol: '债券代码', start_date: '开始日期(可选)', end_date: '结束日期(可选)', count: '获取数量(可选)' } },
  probe_tables: { desc: '探测数据表', params: {} },
  probe_instruments: { desc: '探测instruments表', params: {} },
};

async function executeInNotebook(client, code, functionName) {
  try {
    await client.activateStudio();
  } catch (e) {
    console.error(`[Warning] Studio 激活失败: ${e.message}`);
  }

  const notebook = {
    metadata: {
      kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
      language_info: { name: 'python', version: '3.8.0' }
    },
    nbformat: 4,
    nbformat_minor: 4,
    cells: [{
      cell_type: 'code',
      execution_count: null,
      metadata: {},
      outputs: [],
      source: [
        'import json\n',
        'import os\n',
        'result = None\n',
        'try:\n',
        ...code.split('\n').map(l => l.trim() === '' ? '\n' : '    ' + l + '\n'),
        'except Exception as e:\n',
        `    result = {"error": str(e), "function": "${functionName}"}\n`,
        '\n',
        'print(json.dumps(result, ensure_ascii=False, default=str))\n'
      ]
    }]
  };

  const taskName = `data_query_${Date.now()}`;
  let taskId;
  try {
    taskId = await client.createTask(taskName, notebook);
  } catch (e) {
    throw new Error(`创建 task 失败: ${e.message}`);
  }

  let runId;
  try {
    runId = await client.triggerTask(taskId);
  } catch (e) {
    console.error(`触发执行失败 (需要手动运行): ${e.message}`);
  }

  if (runId) {
    const waitResult = await client.waitForCompletion(taskId, 120000);
    if (waitResult.success) {
      const outputs = await client.getNotebookOutputs(taskId);
      for (const output of outputs) {
        if (output.output_type === 'stream' && output.text) {
          const text = Array.isArray(output.text) ? output.text.join('') : String(output.text);
          if (text.trim()) return text;
        }
        if (output.output_type === 'execute_result' && output.data?.['text/plain']) {
          const text = Array.isArray(output.data['text/plain'])
            ? output.data['text/plain'].join('')
            : String(output.data['text/plain']);
          if (text.trim()) return text;
        }
      }

      try {
        const logs = await client.getLogs(runId, 200);
        if (logs && logs.length > 0) {
          for (const log of logs) {
            const trimmed = log.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
              return trimmed;
            }
          }
          return logs.join('\n');
        }
      } catch (logErr) {
        console.error(`获取日志失败: ${logErr.message}`);
      }
    } else {
      console.error(`\n任务执行失败，状态: ${waitResult.state}`);
      try {
        const logs = await client.getLogs(runId, 50);
        if (logs && logs.length > 0) {
          console.error('\n--- 错误日志 ---');
          logs.forEach(log => console.error(log));
          console.error('--- 日志结束 ---\n');
        }
      } catch (logErr) {
        console.error(`获取日志失败: ${logErr.message}`);
      }
    }
  }

  const task = await client.getTask(taskId);
  const codeStr = task.data?.data?.code;
  if (codeStr) {
    try {
      const nb = JSON.parse(codeStr);
      const outputs = (nb.cells || []).flatMap(c => c.outputs || []);
      for (const output of outputs) {
        if (output.output_type === 'stream' && output.text) {
          return output.text.join('');
        }
      }
    } catch { /* ignore */ }
  }

  return JSON.stringify({
    taskId,
    taskUrl: `https://bigquant.com/aistudio/studios/${client.studioId}?task=${taskId}`,
    message: '任务已创建，请在浏览器中打开 URL 运行后查看输出'
  });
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
os.environ['BIGQUANT_FUNCTION'] = '${functionName.replace(/'/g, "\\'")}'
os.environ['BIGQUANT_PARAMS'] = ${JSON.stringify(paramsStr2)}
${executorCode}
main()
`;

  try {
    let session;
    const sessionFile = args.sessionFile || SESSION_FILE;

    if (fs.existsSync(sessionFile)) {
      // Session 文件存在时，先尝试读取并验证
      const cachedSession = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
      try {
        // 使用 BigQuant 的 verifySession 进行在线验证
        const { verifySession } = await import('../../node_api/common_auth/sites/bigquant.js');
        const relevantCookies = (cachedSession.cookies || []).filter(c => c.domain && c.domain.includes('bigquant.com'));
        const verifyResult = await verifySession(relevantCookies);
        if (verifyResult.success) {
          session = cachedSession;
          console.error(`[Session] 使用缓存 session（用户: ${verifyResult.user}）`);
        } else {
          throw new Error(`缓存 session 已失效: ${verifyResult.message}`);
        }
      } catch (verifyErr) {
        console.error(`[Session] 缓存验证失败，尝试自动登录: ${verifyErr.message}`);
        const auth = await ensureBigQuantSession();
        session = auth.session || auth;
      }
    } else {
      console.error('[Session] 无缓存 session，尝试自动登录...');
      const auth = await ensureBigQuantSession();
      session = auth.session || auth;
    }

    const client = new BigQuantClient(session);
    const output = await executeInNotebook(client, fullCode, functionName);
    
    try {
      const parsed = JSON.parse(output);
      return {
        status: 'success',
        function: functionName,
        params: params,
        ...parsed
      };
    } catch {
      return {
        status: 'success',
        function: functionName,
        params: params,
        data: output
      };
    }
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

async function main() {
  const args = parseArgs();

  if (args.help || !args.subcommand) {
    console.log(`
BigQuant Data Source - run-skill.js

Usage:
  node run-skill.js fetch-data --function <name> --params '<json>' [options]
  node run-skill.js list-methods
  node run-skill.js test

Subcommands:
  fetch-data              Execute a data API call
  list-methods            List all available data methods
  test                    Test connection to BigQuant

Options:
  --function, --fn <name>  Method name to call
  --params <json>          JSON params string
  --session-file <path>    Session file path (optional)
  --timeout <ms>           Timeout in ms (default: 120000)
  --help                   Show this help

Examples:
  node run-skill.js fetch-data --function get_stock_daily --params '{"symbol":"000001.SZ","count":5}'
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
      const testResult = await fetchData({ ...args, function: 'get_all_securities', params: { types: ['stock'], count: 10 } });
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
