#!/usr/bin/env node
/**
 * BigQuant 数据获取 CLI
 *
 * 用法:
 *   node bigquant_data_cli.js <function> [json_args]
 *
 * 示例:
 *   node bigquant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":30}'
 *   node bigquant_data_cli.js get_valuation '{"symbol":"600000.SH","end_date":"2024-01-02"}'
 *   node bigquant_data_cli.js get_trading_calendar '{"count":10}'
 *   node bigquant_data_cli.js get_limit_up_pool '{"date":"2024-01-02"}'
 *
 * 环境变量:
 *   BIGQUANT_SESSION_FILE - Session 文件路径 (默认: data/session.json)
 *   BIGQUANT_STUDIO_ID    - Studio ID
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { BigQuantClient } from '../../node_api/bigquant_strategy/request/bigquant-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION_FILE = process.env.BIGQUANT_SESSION_FILE || path.join(__dirname, '../../node_api/bigquant_strategy/data/session.json');

// ── 执行器代码生成 ───────────────────────────────────────────────────────────

function generateExecutorCode(functionName, kwargs) {
  const kwargStr = JSON.stringify(kwargs);

  const codeMap = {
    get_stock_daily: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbol = "${kwargs.symbol || '000001.SZ'}"
count = ${kwargs.count || 30}

end_date = datetime.today().strftime('%Y-%m-%d')
start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

q = """
SELECT date, instrument, open, close, high, low, volume, amount
FROM cn_stock_bar1d
WHERE instrument = '{symbol}'
ORDER BY date DESC
LIMIT {count}
""".format(symbol=symbol, count=count)

df = dai.query(q, filters={"date": [start_date, end_date]}).df()

if df is not None and not df.empty:
    df = df.sort_values('date').reset_index(drop=True)
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_valuation: `
import dai

symbol = "${kwargs.symbol || '000001.SZ'}"
end_date = "${kwargs.end_date || '2024-01-02'}"

q = "SELECT * FROM cn_stock_valuation WHERE instrument = '{s}' AND date = '{d}'".format(s=symbol, d=end_date)
df = dai.query(q).df()

if df is not None and not df.empty:
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_index_daily: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbol = "${kwargs.symbol || '000300.SH'}"
count = ${kwargs.count || 30}

end_date = datetime.today().strftime('%Y-%m-%d')
start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

q = """
SELECT date, instrument, open, close, high, low, volume, amount
FROM cn_index_bar1d
WHERE instrument = '{symbol}'
ORDER BY date DESC
LIMIT {count}
""".format(symbol=symbol, count=count)

try:
    df = dai.query(q, filters={"date": [start_date, end_date]}).df()
except Exception:
    # cn_index_bar1d might be paid, fallback to nothing
    df = None

if df is not None and not df.empty:
    df = df.sort_values('date').reset_index(drop=True)
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_trading_calendar: `
import dai
import pandas as pd

start_date = "${kwargs.start_date || ''}"
end_date = "${kwargs.end_date || ''}"
count = ${kwargs.count || 10}

if not start_date:
    end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
    start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d')
else:
    start_dt = start_date
    end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')

q = "SELECT DISTINCT date FROM cn_stock_bar1d WHERE date >= '{s}' AND date <= '{e}' ORDER BY date".format(s=start_dt, e=end_dt)
df = dai.query(q).df()
dates = df['date'].astype(str).tolist()
dates = dates[-count:] if count else dates
result = {"data": dates, "count": len(dates)}
`,

    get_trade_days: `
import dai
import pandas as pd

start_date = "${kwargs.start_date || ''}"
end_date = "${kwargs.end_date || ''}"
count = ${kwargs.count || 10}

if not start_date:
    end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
    start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d')
else:
    start_dt = start_date
    end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')

q = "SELECT DISTINCT date FROM cn_stock_bar1d WHERE date >= '{s}' AND date <= '{e}' ORDER BY date".format(s=start_dt, e=end_dt)
df = dai.query(q).df()
dates = df['date'].astype(str).tolist()
dates = dates[-count:] if count else dates
result = {"data": dates, "count": len(dates)}
`,

    get_index_components: `
import dai

index_symbol = "${kwargs.index_symbol || '000300.SH'}"
date = "${kwargs.date || ''}"

try:
    q = "SELECT instrument FROM index_components WHERE index_code = '{i}'".format(i=index_symbol)
    df = dai.query(q, full_db_scan=True).df()
except Exception:
    try:
        q = "SELECT instrument FROM cn_index_components WHERE index_code = '{i}'".format(i=index_symbol)
        df = dai.query(q, full_db_scan=True).df()
    except Exception:
        # If index components is paid, return all available stocks
        q = "SELECT DISTINCT instrument FROM cn_stock_valuation ORDER BY instrument"
        df = dai.query(q, full_db_scan=True).df()

stocks = df['instrument'].dropna().unique().tolist()
result = {"data": stocks, "count": len(stocks)}
`,

    get_stock_info: `
import dai

symbol = "${kwargs.symbol || '000001.SZ'}"
date = "${kwargs.date || ''}"

q = "SELECT * FROM cn_stock_instruments WHERE instrument = '{s}'".format(s=symbol)

if date:
    df = dai.query(q, filters={"date": [date, date]}).df()
else:
    df = dai.query(q, full_db_scan=True).df()

if df is not None and not df.empty:
    info = df.iloc[0].to_dict()
    result = {"data": info}
else:
    result = {"data": {}}
`,

    get_all_securities: `
import dai

types = ${JSON.stringify(kwargs.types || ['stock'])}
date = "${kwargs.date || ''}"

if 'stock' in types:
    q = "SELECT * FROM cn_stock_instruments WHERE type = 'stock'"
    if date:
        df = dai.query(q, filters={"date": [date, date]}).df()
    else:
        df = dai.query(q, full_db_scan=True).df()
else:
    df = None

if df is not None and not df.empty:
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_industry_list: `
import dai
tables = dai.query("SHOW TABLES").df()
table_names = tables['Table'].dropna().unique().tolist() if 'Table' in tables.columns else []
result = {"data": table_names, "count": len(table_names)}
`,

    get_limit_up_pool: `
import dai

date = "${kwargs.date || '2024-01-02'}"

q = """
SELECT instrument, open, close, upper_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close >= upper_limit * 0.999
""".format(date=date)

df = dai.query(q).df()

if df is not None and not df.empty:
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_limit_down_pool: `
import dai

date = "${kwargs.date || '2024-01-02'}"

q = """
SELECT instrument, open, close, lower_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close <= lower_limit * 1.001
""".format(date=date)

df = dai.query(q).df()

if df is not None and not df.empty:
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_market_spot: `
import dai

date = "${kwargs.date || '2024-01-02'}"

q = """
SELECT instrument, open, high, low, close, volume, amount
FROM cn_stock_bar1d
WHERE date = '{date}'
ORDER BY volume DESC
LIMIT 50
""".format(date=date)

df = dai.query(q).df()

if df is not None and not df.empty:
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_index_valuation: `
import dai

index_symbol = "${kwargs.index_symbol || '000300.SH'}"
end_date = "${kwargs.end_date || '2024-01-02'}"

try:
    q = """
    SELECT date, instrument, pe_ttm, pb
    FROM cn_stock_valuation
    WHERE date = '{date}' AND instrument IN (
        SELECT instrument FROM cn_index_components WHERE index_code = '{index}'
    )
    """.format(date=end_date, index=index_symbol)

    df = dai.query(q).df()
except Exception:
    # If cn_index_components is paid, return nothing
    df = None

if df is not None and not df.empty:
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,
  };

  // 未实现的函数
  if (!codeMap[functionName]) {
    return `result = {"error": "BigQuant 不支持该接口: ${functionName}", "function": "${functionName}"}`;
  }

  return codeMap[functionName];
}

// ── Notebook 执行 ─────────────────────────────────────────────────────────────

async function executeInNotebook(client, code, functionName) {
  // 先激活 Studio
  try {
    await client.activateStudio();
  } catch (e) {
    console.error(`[Warning] Studio 激活失败: ${e.message}`);
  }

  // 构建 notebook JSON - source 使用字符串数组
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

  // 创建 task
  const taskName = `data_query_${Date.now()}`;
  let taskId;
  try {
    taskId = await client.createTask(taskName, notebook);
    console.error(`Task created: ${taskId}`);
  } catch (e) {
    throw new Error(`创建 task 失败: ${e.message}`);
  }

  // 尝试触发执行
  let runId;
  try {
    runId = await client.triggerTask(taskId);
    console.error(`TaskRun triggered: ${runId}`);
  } catch (e) {
    console.error(`触发执行失败 (需要手动运行): ${e.message}`);
  }

  // 轮询状态
  if (runId) {
    const waitResult = await client.waitForCompletion(taskId, 120000);
    if (waitResult.success) {
      // 获取输出 - 先尝试从 notebook outputs 获取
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
      
      // 如果 notebook outputs 为空，尝试从日志获取
      try {
        const logs = await client.getLogs(runId, 200);
        if (logs && logs.length > 0) {
          // 过滤出可能包含 JSON 结果的日志行
          for (const log of logs) {
            const trimmed = log.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
              return trimmed;
            }
          }
          // 如果没有找到 JSON，返回所有日志
          return logs.join('\n');
        }
      } catch (logErr) {
        console.error(`获取日志失败: ${logErr.message}`);
      }
    } else {
      // 任务失败，尝试获取日志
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

  // 如果轮询失败，尝试从 task 的 data 部分读取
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

  // 返回提示
  return JSON.stringify({
    taskId,
    taskUrl: `https://bigquant.com/aistudio/studios/${client.studioId}?task=${taskId}`,
    message: '任务已创建，请在浏览器中打开 URL 运行后查看输出'
  });
}

// ── CLI 主程序 ─────────────────────────────────────────────────────────────────

function parseArgs(argv) {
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
    args[key] = next;
    i++;
  }
  return args;
}

async function main() {
  const argv = process.argv.slice(2);

  if (argv.length === 0) {
    console.error('用法: node bigquant_data_cli.js <function> [json_args]');
    console.error('');
    console.error('示例:');
    console.error('  node bigquant_data_cli.js get_stock_daily \'{"symbol":"000001.XSHE","count":30}\'');
    console.error('  node bigquant_data_cli.js get_trading_calendar \'{"count":10}\'');
    console.error('  node bigquant_data_cli.js get_limit_up_pool \'{"date":"2024-01-02"}\'');
    console.error('');
    console.error('可用函数:');
    const funcs = [
      'get_stock_daily', 'get_valuation', 'get_index_daily',
      'get_trading_calendar', 'get_trade_days', 'get_index_components', 
      'get_stock_info', 'get_all_securities', 'get_industry_list', 
      'get_limit_up_pool', 'get_limit_down_pool', 'get_market_spot', 
      'get_index_valuation',
    ];
    funcs.forEach(f => console.error(`  - ${f}`));
    process.exit(1);
  }

  const functionName = argv[0];
  let kwargs = {};

  if (argv.length > 1) {
    try {
      kwargs = JSON.parse(argv[1]);
    } catch (e) {
      console.error(`JSON 解析错误: ${argv[1]}`);
      process.exit(1);
    }
  }

  // 解析额外参数（--key value）
  const extraArgs = parseArgs(argv.slice(2));
  kwargs = { ...kwargs, ...extraArgs };

  // 加载 session
  if (!existsSync(SESSION_FILE)) {
    console.error(`Session 文件不存在: ${SESSION_FILE}`);
    console.error('请先运行: node login.js bigquant');
    process.exit(1);
  }

  const session = JSON.parse(readFileSync(SESSION_FILE, 'utf8'));
  const client = new BigQuantClient(session);

  // 生成执行代码
  const executorCode = generateExecutorCode(functionName, kwargs);

  console.error(`执行函数: ${functionName}`);
  console.error(`参数: ${JSON.stringify(kwargs)}`);

  // 执行
  try {
    const output = await executeInNotebook(client, executorCode, functionName);
    console.log(output);
  } catch (e) {
    console.error('执行失败:', e.message);
    process.exit(1);
  }
}

main().catch(e => {
  console.error(e.stack || e.message);
  process.exit(1);
});
