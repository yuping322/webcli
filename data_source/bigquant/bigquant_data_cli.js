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
const SESSION_FILE = process.env.BIGQUANT_SESSION_FILE || path.join(__dirname, '../data/session.json');

// ── 执行器代码生成 ───────────────────────────────────────────────────────────

function generateExecutorCode(functionName, kwargs) {
  const kwargStr = JSON.stringify(kwargs);

  const codeMap = {
    get_stock_daily: `
symbol = "${kwargs.symbol || '000001.XSHE'}"
count = ${kwargs.count || 30}
adjust = "${kwargs.adjust || 'qfq'}"

bars = history_bars(symbol, count, "1d",
    "open,close,high,low,volume,amount", include_now=True)

if bars is not None and len(bars) > 0:
    import pandas as pd
    df = pd.DataFrame(bars)
    if 'date' not in df.columns:
        df['date'] = [b[0] for b in bars]
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_valuation: `
symbol = "${kwargs.symbol || '000001.XSHE'}"
end_date = "${kwargs.end_date || '2024-01-02'}"

q = query(cn_stock_valuation).filter(
    cn_stock_valuation.instrument == symbol,
    cn_stock_valuation.date == end_date
)

import dai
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
symbol = "${kwargs.symbol || '000300.SH'}"
count = ${kwargs.count || 30}

bars = history_bars(symbol, count, "1d",
    "open,close,high,low,volume,amount", include_now=True)

if bars is not None and len(bars) > 0:
    import pandas as pd
    df = pd.DataFrame(bars)
    if 'date' not in df.columns:
        df['date'] = [b[0] for b in bars]
    result = {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_trading_calendar: `
import pandas as pd

start_date = "${kwargs.start_date || ''}"
end_date = "${kwargs.end_date || ''}"
count = ${kwargs.count || 10}

if count and not start_date:
    end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
    start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d')
    dates = get_trade_days(start_dt, end_dt)[-count:]
else:
    dates = get_trade_days(start_date, end_date)

date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
result = {"data": date_strs, "count": len(date_strs)}
`,

    get_index_components: `
index_symbol = "${kwargs.index_symbol || '000300.SH'}"
date = "${kwargs.date || ''}"

stocks = index_components(index_symbol)
result = {"data": stocks, "count": len(stocks)}
`,

    get_stock_info: `
symbol = "${kwargs.symbol || '000001.XSHE'}"

df = get_fundamentals(
    query(cn_stock_instruments).filter(cn_stock_instruments.instrument == symbol),
    end_date="${kwargs.date || '2024-01-02'}"
)

if df is not None and not df.empty:
    info = df.iloc[0].to_dict()
    result = {"data": info}
else:
    result = {"data": {}}
`,

    get_industry_list: `
import dai
tables = dai.query("SHOW TABLES").df()
table_names = tables['Table'].dropna().unique().tolist() if 'Table' in tables.columns else []
result = {"data": table_names, "count": len(table_names)}
`,

    get_limit_up_pool: `
date = "${kwargs.date || '2024-01-02'}"

import dai
q = """
SELECT instrument, open, close, high_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close >= high_limit * 0.999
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
date = "${kwargs.date || '2024-01-02'}"

import dai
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
index_symbol = "${kwargs.index_symbol || '000300.SH'}"
end_date = "${kwargs.end_date || '2024-01-02'}"

import dai
q = """
SELECT date, instrument, pe_ttm, pb
FROM cn_stock_valuation
WHERE date = '{date}' AND instrument IN (
    SELECT instrument FROM cn_index_components WHERE index_code = '{index}'
)
""".format(date=end_date, index=index_symbol)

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
  };

  // 未实现的函数
  if (!codeMap[functionName]) {
    return `result = {"error": "BigQuant 不支持该接口: ${functionName}", "function": "${functionName}"}`;
  }

  return codeMap[functionName];
}

// ── Notebook 执行 ─────────────────────────────────────────────────────────────

async function executeInNotebook(client, code) {
  // 构建 notebook JSON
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
        ...code.split('\n').map(l => l + '\n'),
        'except Exception as e:\n',
        '    result = {"error": str(e), "function": "${functionName}"}\n',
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
      // 获取输出
      const outputs = await client.getNotebookOutputs(taskId);
      for (const output of outputs) {
        if (output.output_type === 'stream' && output.text) {
          return output.text.join('');
        }
        if (output.output_type === 'execute_result' && output.data?.['text/plain']) {
          return Array.isArray(output.data['text/plain'])
            ? output.data['text/plain'].join('')
            : output.data['text/plain'];
        }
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
      'get_trading_calendar', 'get_index_components', 'get_stock_info',
      'get_industry_list', 'get_limit_up_pool', 'get_limit_down_pool',
      'get_market_spot', 'get_index_valuation',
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
    const output = await executeInNotebook(client, executorCode);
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