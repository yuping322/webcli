#!/usr/bin/env node
/**
 * BigQuant Data Source (Phase 2: thin registry wrapper)
 *
 * Old standalone CLI (~400 lines, bespoke session cache, manual main())
 * shrank to a thin provider module. All session discovery / auto-login flows
 * through `node_api/common/data-source-cli.js`. Per-function executor dispatch
 * keeps the same BigQuant notebook-execution pipeline as before.
 *
 * Calling this file directly still works through the unified CLI:
 *   node node_api/data_source/cli.js --source=bigquant --list
 *   node node_api/data_source/cli.js --source=bigquant get_stock_daily '{"symbol":"000001.SZ"}'
 *   node node_api/data_source/cli.js --source=bigquant --test
 *
 * Programmatic:
 *   import { register, run } from './bigquant_data_cli.js';
 *   register(registerFn);
 *   const result = await run({ site: 'bigquant', envVar, notebookUrl, executor, sessionFile, functionName, kwargs });
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BigQuantClient } from '../../bigquant_strategy/request/bigquant-client.js';
import { ensureBigQuantSession } from '../../bigquant_strategy/request/ensure-session.js';
import {
  resolveSessionFile,
  ensureSession,
} from '../../common/data-source-cli.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SITE = 'bigquant';
const ENV_VAR = 'BIGQUANT_SESSION_FILE';
const NOTEBOOK_URL = 'https://bigquant.com';
const EXECUTOR_FILE = path.join(__dirname, 'bigquant_data_executor.py');

const METHODS = {
  get_stock_daily: { desc: 'Get stock EOD bars', params: { symbol: 'ticker', start_date: 'YYYY-MM-DD (opt)', end_date: 'YYYY-MM-DD (opt)', count: 'rows (opt)' } },
  get_stock_daily_batch: { desc: 'Batch stock EOD bars', params: { symbols: 'ticker list', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_stock_minute: { desc: 'Minute bars', params: { symbol: 'ticker', date: 'YYYY-MM-DD', count: 'opt' } },
  get_valuation: { desc: 'Valuation (PE/PB/PS/...)', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt' } },
  get_index_daily: { desc: 'Index EOD bars', params: { symbol: 'index code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_index_valuation: { desc: 'Index valuation', params: { index_symbol: 'index code', end_date: 'opt' } },
  get_index_components: { desc: 'Index constituents', params: { index_symbol: 'index code' } },
  get_index_list: { desc: 'Index list', params: {} },
  get_trading_calendar: { desc: 'Trading calendar', params: { start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_trade_days: { desc: 'Trade days list', params: { start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_stock_info: { desc: 'Stock basic info', params: { symbol: 'ticker' } },
  get_all_securities: { desc: 'All securities', params: { types: 'type list (opt)', count: 'opt' } },
  get_stock_list: { desc: 'Stock list (paginated)', params: { page: 'opt', page_size: 'opt' } },
  get_industry_list: { desc: 'Industry list', params: {} },
  get_industry_classification: { desc: 'Stock->industry', params: { symbols: 'opt' } },
  get_stock_industry: { desc: 'Stock industry', params: { symbol: 'ticker' } },
  get_financial: { desc: 'Financial statements', params: { symbol: 'ticker', table: 'income/balance/cashflow (opt)', start_date: 'opt', end_date: 'opt' } },
  get_finance_indicators: { desc: 'Financial indicators', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt' } },
  get_dividend: { desc: 'Dividends / splits', params: { symbol: 'ticker' } },
  get_market_spot: { desc: 'Market-wide snapshot', params: { date: 'opt', count: 'opt' } },
  get_money_flow: { desc: 'Money flow', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt' } },
  get_shareholder_data: { desc: 'Shareholders', params: { symbol: 'ticker' } },
  get_suspend_data: { desc: 'Suspended stocks', params: { symbol: 'opt', start_date: 'opt', end_date: 'opt' } },
  get_limit_up_pool: { desc: 'Limit-up pool', params: { date: 'opt' } },
  get_limit_down_pool: { desc: 'Limit-down pool', params: { date: 'opt' } },
  get_limit_up_stats: { desc: 'Limit-up stats', params: { date: 'opt' } },
  get_limit_down_stats: { desc: 'Limit-down stats', params: { date: 'opt' } },
  get_daily_market_summary: { desc: 'Daily market summary', params: { date: 'opt' } },
  get_margin_trading: { desc: 'Margin trading data', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt' } },
  get_concept_list: { desc: 'Concept list', params: {} },
  get_concept_constituents: { desc: 'Concept constituents', params: { concept_code: 'concept code' } },
  get_st_stocks: { desc: 'ST stocks', params: {} },
  get_stock_st_mark: { desc: 'ST flag', params: { symbol: 'ticker' } },
  get_etf_list: { desc: 'ETF list', params: {} },
  get_etf_hist: { desc: 'ETF history', params: { symbol: 'etf code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_convert_bond_list: { desc: 'Convertible bond list', params: {} },
  get_convert_bond_hist: { desc: 'Convertible bond history', params: { symbol: 'cb code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_macro_data: { desc: 'Macro data', params: { indicator: 'opt', count: 'opt' } },
  get_fund_list: { desc: 'Fund list', params: {} },
  get_fund_daily: { desc: 'Fund EOD', params: { symbol: 'fund code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_future_list: { desc: 'Futures list', params: {} },
  get_future_daily: { desc: 'Futures EOD', params: { symbol: 'fut code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_option_daily: { desc: 'Options EOD', params: { symbol: 'opt code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_valuation_batch: { desc: 'Batch valuation', params: { symbols: 'opt', date: 'opt' } },
  get_market_cap_ranking: { desc: 'Market cap ranking', params: { date: 'opt', count: 'opt' } },
  get_pe_ranking: { desc: 'PE ranking', params: { date: 'opt', count: 'opt', min_pe: 'opt', max_pe: 'opt' } },
  get_pb_ranking: { desc: 'PB ranking', params: { date: 'opt', count: 'opt', min_pb: 'opt', max_pb: 'opt' } },
  get_turnover_ranking: { desc: 'Turnover ranking', params: { date: 'opt', count: 'opt' } },
  get_stock_real_bar1d: { desc: 'Unadjusted EOD', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_stock_bar1m: { desc: '1-minute bars', params: { symbol: 'ticker', date: 'YYYY-MM-DD', count: 'opt' } },
  get_stock_weekly: { desc: 'Weekly bars', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_stock_monthly: { desc: 'Monthly bars', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_stock_status: { desc: 'Stock status', params: { symbol: 'ticker', date: 'opt' } },
  get_index_weights: { desc: 'Index weights', params: { index_symbol: 'index code', date: 'opt' } },
  get_income_sheet: { desc: 'Income statement', params: { symbol: 'ticker', start: 'opt', end: 'opt' } },
  get_balance_sheet: { desc: 'Balance sheet', params: { symbol: 'ticker', start: 'opt', end: 'opt' } },
  get_cash_flow_sheet: { desc: 'Cash flow statement', params: { symbol: 'ticker', start: 'opt', end: 'opt' } },
  get_stock_announcement: { desc: 'Stock announcements', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_stock_rights_issue: { desc: 'Rights issue', params: { symbol: 'ticker', count: 'opt' } },
  get_stock_split: { desc: 'Stock split', params: { symbol: 'ticker', count: 'opt' } },
  get_stock_repurchase: { desc: 'Stock repurchase', params: { symbol: 'ticker', count: 'opt' } },
  get_macro_national_economy: { desc: 'National economy', params: { indicator: 'opt', count: 'opt' } },
  get_macro_cpi: { desc: 'CPI', params: { count: 'opt' } },
  get_macro_ppi: { desc: 'PPI', params: { count: 'opt' } },
  get_macro_pmi: { desc: 'PMI', params: { count: 'opt' } },
  get_hk_stock_daily: { desc: 'HK stock EOD', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_us_stock_daily: { desc: 'US stock EOD', params: { symbol: 'ticker', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  get_bond_daily: { desc: 'Bond history', params: { symbol: 'bond code', start_date: 'opt', end_date: 'opt', count: 'opt' } },
  probe_tables: { desc: 'Probe data tables', params: {} },
  probe_instruments: { desc: 'Probe instruments table', params: {} },
};

function parseParams(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const current = argv[i];
    if (!current.startsWith('--')) continue;
    const key = current.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) { args[key] = true; continue; }
    if (next.startsWith('{') || next.startsWith('[')) {
      try { args[key] = JSON.parse(next); } catch { args[key] = next; }
    } else {
      args[key] = next;
    }
    i++;
  }
  return args;
}

/**
 * Build a BigQuant notebook payload (single cell) that runs the executor code
 * inside a fresh task and stores the JSON result. Mirrors the original
 * executeInNotebook pipeline.
 */
async function executeInNotebook(client, code, functionName) {
  try { await client.activateStudio(); } catch (e) {
    console.error(`[Warning] Studio activation failed: ${e.message}`);
  }

  const notebook = {
    metadata: {
      kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
      language_info: { name: 'python', version: '3.8.0' },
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
        ...code.split('\n').map((l) => (l.trim() === '' ? '\n' : '    ' + l + '\n')),
        'except Exception as e:\n',
        `    result = {"error": str(e), "function": "${functionName}"}\n`,
        '\n',
        'print(json.dumps(result, ensure_ascii=False, default=str))\n',
      ],
    }],
  };

  const taskName = `data_query_${Date.now()}`;
  const taskId = await client.createTask(taskName, notebook);
  console.error(`Task created: ${taskId}`);

  let runId;
  try {
    runId = await client.triggerTask(taskId);
    console.error(`TaskRun triggered: ${runId}`);
  } catch (e) {
    console.error(`Trigger failed (manual run needed): ${e.message}`);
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
        for (const log of logs || []) {
          const trimmed = (log || '').trim();
          if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;
        }
        if (logs && logs.length > 0) return logs.join('\n');
      } catch (logErr) {
        console.error(`Get logs failed: ${logErr.message}`);
      }
    } else {
      console.error(`Task failed (state=${waitResult.state})`);
    }
  }

  return JSON.stringify({
    taskId,
    taskUrl: `https://bigquant.com/aistudio/studios/${client.studioId}?task=${taskId}`,
    message: 'Task created; open URL in browser to run and inspect output',
  });
}

/**
 * BigQuant-specific session: online verify + auto-login fallback.
 * Kept exactly as the original file (and unit-tested implicitly through BigQuant
 * notebook runs); falls through to the generic ensureSession when the local
 * helpers cannot produce a session.
 */
async function getBigQuantSession(sessionFile) {
  if (fs.existsSync(sessionFile)) {
    try {
      const cachedSession = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
      const { verifySession } = await import('../../common_auth/sites/bigquant.js');
      const relevantCookies = (cachedSession.cookies || []).filter(
        (c) => c.domain && c.domain.includes('bigquant.com'),
      );
      const verifyResult = await verifySession(relevantCookies);
      if (verifyResult.success) {
        console.error(`[Session] cache valid (user=${verifyResult.user})`);
        return cachedSession;
      }
      throw new Error(`cache invalid: ${verifyResult.message}`);
    } catch (verifyErr) {
      console.error(`[Session] cache verify failed: ${verifyErr.message}`);
      try {
        const auth = await ensureBigQuantSession();
        return auth.session || auth;
      } catch (e) {
        throw new Error(`auto-login failed: ${e.message}`);
      }
    }
  }
  try {
    const auth = await ensureBigQuantSession();
    return auth.session || auth;
  } catch (e) {
    throw new Error(`auto-login failed: ${e.message}`);
  }
}

/**
 * Registry hook. Called by `node_api/data_source/registry.js#autoRegister`.
 */
export function register(registerFn) {
  registerFn({
    site: SITE,
    envVar: ENV_VAR,
    notebookUrl: NOTEBOOK_URL,
    executor: EXECUTOR_FILE,
    METHODS,
  });
}

/**
 * Programmatic entry. Returns:
 *   { status: 'ok',    data: <parsed JSON or string> }
 *   { status: 'error', message: '...' }
 */
export async function run({ sessionFile: sessionFileArg, functionName, kwargs = {} } = {}) {
  if (!functionName) return { status: 'error', message: 'missing functionName' };
  if (!METHODS[functionName]) {
    return { status: 'error', message: `${SITE} does not expose function: ${functionName}` };
  }

  // 1. Resolve session (env var / canonical / requested override)
  const sessionFile = sessionFileArg
    || resolveSessionFile(SITE, ENV_VAR)
    || process.env[ENV_VAR]
    || '';

  // 2. Make sure session is valid (verifies then auto-logins if needed)
  let activeSessionFile;
  try {
    activeSessionFile = await ensureSession(SITE, sessionFile, NOTEBOOK_URL);
  } catch (autoErr) {
    // Fall back to BigQuant-native session flow when generic ensureSession cannot find one
    try {
      const s = await getBigQuantSession(sessionFile || path.join(__dirname, '../bigquant_strategy/data/session.json'));
      activeSessionFile = sessionFile;
      void s;
    } catch (e) {
      return { status: 'error', message: `session error: ${e.message || autoErr.message}` };
    }
  }

  // 3. Build executor payload
  let executorCode;
  try {
    executorCode = fs.readFileSync(EXECUTOR_FILE, 'utf8');
  } catch (e) {
    return { status: 'error', message: `cannot read executor: ${e.message}` };
  }

  const paramsStr = JSON.stringify(kwargs);
  const escapedFnName = functionName.replace(/'/g, "\\'");
  const fullCode = `
import json, os
os.environ['BIGQUANT_FUNCTION'] = '${escapedFnName}'
os.environ['BIGQUANT_PARAMS'] = ${JSON.stringify(paramsStr)}
${executorCode}
main()
`;

  // 4. Run inside notebook
  let session;
  try {
    if (activeSessionFile && fs.existsSync(activeSessionFile)) {
      session = JSON.parse(fs.readFileSync(activeSessionFile, 'utf8'));
    } else {
      session = await getBigQuantSession(sessionFile || path.join(__dirname, '../bigquant_strategy/data/session.json'));
    }
  } catch (e) {
    return { status: 'error', message: `session parse failed: ${e.message}` };
  }

  const client = new BigQuantClient(session);
  try {
    const output = await executeInNotebook(client, fullCode, functionName);
    try {
      return { status: 'ok', data: JSON.parse(output) };
    } catch {
      return { status: 'ok', data: output };
    }
  } catch (e) {
    return { status: 'error', message: `execute failed: ${e.message}` };
  }
}

/**
 * Direct CLI invocation shim. Routes through `node_api/data_source/cli.js`
 * so behavior matches the unified entry point.
 */
const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (invokedDirectly) {
  const args = parseParams(process.argv.slice(2));
  if (args.help || args.list || args.test) {
    import('../cli.js').then(({ run }) =>
      run([
        ...(args.help ? ['--help'] : []),
        ...(args.list ? ['--source=bigquant', '--list'] : []),
        ...(args.test ? ['--source=bigquant', '--test'] : []),
      ]),
    );
  } else if (args.function) {
    import('../cli.js').then(({ run }) =>
      run([
        '--source=bigquant',
        `--function=${args.function}`,
        `--params=${typeof args.params === 'string' ? args.params : JSON.stringify(args.params || {})}`,
      ]),
    );
  } else {
    console.error('Use: node bigquant_data_cli.js --function <name> --params <json>');
    console.error('     node bigquant_data_cli.js --list | --test | --help');
    process.exit(1);
  }
}
