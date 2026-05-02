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

const ALL_FUNCTIONS = [
  'get_stock_daily', 'get_stock_daily_batch', 'get_stock_minute',
  'get_valuation', 'get_index_daily', 'get_index_valuation', 'get_index_components',
  'get_trading_calendar', 'get_trade_days', 'get_stock_info', 'get_all_securities',
  'get_industry_list', 'get_industry_classification', 'get_stock_industry',
  'get_financial', 'get_finance_indicators', 'get_dividend',
  'get_market_spot', 'get_money_flow', 'get_shareholder_data', 'get_suspend_data',
  'get_limit_up_pool', 'get_limit_down_pool', 'get_margin_trading',
  'get_concept_list', 'get_concept_constituents', 'get_st_stocks',
  'get_etf_list', 'get_etf_hist', 'get_convert_bond_list', 'get_convert_bond_hist',
  'get_macro_data',
  'get_stock_st_mark', 'get_stock_list', 'get_valuation_batch',
  'get_market_cap_ranking', 'get_pe_ranking', 'get_pb_ranking', 'get_turnover_ranking',
  'get_limit_up_stats', 'get_limit_down_stats', 'get_daily_market_summary',
  'get_fund_list', 'get_fund_daily',
  'get_future_list', 'get_future_daily',
  'get_option_daily',
  'get_index_list',
  'get_stock_real_bar1d', 'get_stock_bar1m', 'get_stock_weekly', 'get_stock_monthly',
  'get_stock_status', 'get_index_weights',
  'get_income_sheet', 'get_balance_sheet', 'get_cash_flow_sheet',
  'get_stock_announcement', 'get_stock_rights_issue', 'get_stock_split', 'get_stock_repurchase',
  'get_macro_national_economy', 'get_macro_cpi', 'get_macro_ppi', 'get_macro_pmi',
  'get_hk_stock_daily', 'get_us_stock_daily', 'get_bond_daily',
  'probe_tables', 'probe_instruments',
];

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
    console.error(`Task created: ${taskId}`);
  } catch (e) {
    throw new Error(`创建 task 失败: ${e.message}`);
  }

  let runId;
  try {
    runId = await client.triggerTask(taskId);
    console.error(`TaskRun triggered: ${runId}`);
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

async function runDataCall(functionName, params) {
  const executorCode = fs.readFileSync(EXECUTOR_FILE, 'utf8');
  const paramsStr = JSON.stringify(params);
  const fullCode = `
import json, os
os.environ['BIGQUANT_FUNCTION'] = '${functionName.replace(/'/g, "\\'")}'
os.environ['BIGQUANT_PARAMS'] = ${JSON.stringify(paramsStr)}
${executorCode}
main()
`;

  let session;
  if (fs.existsSync(SESSION_FILE)) {
    const cachedSession = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
    try {
      // 在线验证缓存 session 有效性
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
      console.error(`[Session] 缓存验证失败: ${verifyErr.message}`);
      console.error('尝试自动登录...');
      try {
        const auth = await ensureBigQuantSession();
        session = auth.session || auth;
        console.error('自动登录成功');
      } catch (e) {
        console.error(`自动登录失败: ${e.message}`);
        console.error('请先手动运行: node login.js bigquant');
        process.exit(1);
      }
    }
  } else {
    console.error('Session 文件不存在，尝试自动登录...');
    try {
      const auth = await ensureBigQuantSession();
      session = auth.session || auth;
      console.error('自动登录成功');
    } catch (e) {
      console.error(`自动登录失败: ${e.message}`);
      console.error('请先手动运行: node login.js bigquant');
      process.exit(1);
    }
  }

  const client = new BigQuantClient(session);

  console.error(`执行函数: ${functionName}`);
  console.error(`参数: ${JSON.stringify(params)}`);

  try {
    const output = await executeInNotebook(client, fullCode, functionName);
    return output;
  } catch (e) {
    throw new Error(`执行失败: ${e.message}`);
  }
}

async function main() {
  const args = parseArgsCompat(process.argv.slice(2));

  if (args.help) {
    console.log(`
BigQuant Data CLI (thin CLI pattern, auto-login)

Usage:
  BIGQUANT_SESSION_FILE=/path/to/session.json \\
  node bigquant_data_cli.js --function <name> --params '<json>'

Examples:
  node bigquant_data_cli.js --function get_stock_daily --params '{"symbol":"000001.SZ","count":5}'
  node bigquant_data_cli.js --function get_all_securities --params '{"types":["stock"]}'
  node bigquant_data_cli.js --list
  node bigquant_data_cli.js --test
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
    console.log('测试 BigQuant 连接 (auto-login)...');
    try {
      const result = await runDataCall('get_all_securities', { types: ['stock'], count: 10 });
      const parsed = JSON.parse(result);
      if (parsed.error) {
        console.error('连接失败:', parsed.error);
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
    console.log(result);
  } catch (error) {
    console.error(JSON.stringify({ function: functionName, error: error.message }));
    process.exit(1);
  }
}

main().catch(error => {
  console.error(JSON.stringify({ error: error.message }));
  process.exit(1);
});
