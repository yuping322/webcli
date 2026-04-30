#!/usr/bin/env node
/**
 * RiceQuant 数据接口 CLI
 *
 * 通过 CLI 调用 RiceQuant Notebook 执行数据获取操作。
 *
 * 使用方式:
 *   node ricequant_data_cli.js <function> [json_args]
 *
 * 示例:
 *   node ricequant_data_cli.js get_index_components '{"index_symbol":"000300.XSHG"}'
 *   node ricequant_data_cli.js get_trading_calendar '{"count":10}'
 *   node ricequant_data_cli.js get_stock_daily '{"symbol":"000001.XSHE","count":30}'
 *
 * 环境变量:
 *   RICEQUANT_NOTEBOOK_URL - Notebook 服务地址
 *   RICEQUANT_SESSION_FILE - Session 文件路径
 */

import { runNotebookTest } from '../../node_api/ricequant_strategy/request/test-ricequant-notebook.js';
import fs from 'fs';

const codeMap = {
    // 行情数据
    get_stock_daily: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date')
end_date = kwargs.get('end_date')
count = kwargs.get('count')
adjust = kwargs.get('adjust', 'qfq')

if count and not start_date:
    dates = get_trading_dates(
        (pd.Timestamp.today() - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d'),
        pd.Timestamp.today().strftime('%Y-%m-%d')
    )
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]

fq_map = {"qfq": " pre", "hfq": "post", "none": "none"}
fq = fq_map.get(adjust, "pre")

fields = "open,close,high,low,volume,amount"
if adjust == "none":
    fields += ",limit_up,limit_down"

bars = get_price(symbol, start_date, end_date, "1d", fields=fields.split(","))
if bars is None or len(bars) == 0:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    df = pd.DataFrame(bars)
    if 'date' not in df.columns and len(df) > 0:
        df['date'] = df.index
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    get_index_daily: `
symbol = kwargs.get('symbol', '000300.XSHG')
start_date = kwargs.get('start_date')
end_date = kwargs.get('end_date')
count = kwargs.get('count')

if count and not start_date:
    dates = get_trading_dates(
        (pd.Timestamp.today() - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d'),
        pd.Timestamp.today().strftime('%Y-%m-%d')
    )
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]

bars = get_price(symbol, start_date, end_date, "1d", fields=["open", "close", "high", "low", "volume", "amount"])
if bars is None or len(bars) == 0:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    df = pd.DataFrame(bars)
    if 'date' not in df.columns:
        df['date'] = df.index
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    // 估值数据
    get_valuation: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date')
end_date = kwargs.get('end_date')

factors = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap"]
df = get_factor([symbol], factors, start_date=start_date, end_date=end_date or start_date)

if df is None or df.empty:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    // 指数与行业
    get_index_components: `
index_symbol = kwargs.get('index_symbol', '000300.XSHG')
stocks = index_components(index_symbol)
_result = {"data": stocks, "count": len(stocks)}
`,

    get_industry_list: `
industries = get_industry()
_result = {"data": list(industries.keys()), "count": len(industries)}
`,

    get_industry_classification: `
symbols = kwargs.get('symbols', [])
level = kwargs.get('level', 'sw_l1')
result = []
for sym in symbols:
    sym_norm = _normalize_symbol(sym)
    industry = get_industry(sym_norm)
    if industry:
        result.append({
            'symbol': sym,
            'industry': list(industry.values())[0] if industry else None,
            'industry_code': list(industry.keys())[0] if industry else None
        })
_result = {"data": result, "count": len(result)}
`,

    get_stock_industry: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
industry = get_industry(symbol)
_result = {"data": industry}
`,

    // 宏观与情绪
    get_market_spot: `
date = kwargs.get('date')
all_stocks = get_all_securities(["stock"])
stock_list = list(all_stocks.index[:100])

prices = get_price(stock_list, date, date, "1d", fields=["close", "volume", "amount", "turnover_rate"])
if prices is None or prices.empty:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    df = prices.copy()
    if 'code' in df.columns:
        df = df.rename(columns={'code': 'symbol'})
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    // 辅助数据
    get_trading_calendar: `
start_date = kwargs.get('start_date')
end_date = kwargs.get('end_date')
count = kwargs.get('count')

if count and not start_date:
    end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
    dates = get_trading_dates(
        (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d'),
        end_dt
    )
    dates = sorted(list(dates))[-count:]
else:
    dates = get_trading_dates(start_date, end_date)
    dates = sorted(list(dates))

date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
_result = {"data": date_strs, "count": len(date_strs)}
`,

    get_stock_info: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
all_stocks = get_all_securities(["stock"])

if symbol in all_stocks.index:
    info = all_stocks.loc[symbol].to_dict()
    for k, v in info.items():
        if isinstance(v, (datetime, pd.Timestamp)):
            info[k] = v.strftime('%Y-%m-%d')
    _result = {"data": info}
else:
    _result = {"data": {}, "error": f"Stock not found: {symbol}"}
`,

    // 财务数据
    get_financial: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
table = kwargs.get('table', 'income')
period = kwargs.get('period', 'quarterly')

if table == "income":
    from fundamentals import income_statement
    q = query(income_statement)
elif table == "balance":
    from fundamentals import balance_sheet
    q = query(balance_sheet)
elif table == "cashflow":
    from fundamentals import cash_flow_statement
    q = query(cash_flow_statement)
else:
    _result = {"error": f"Unknown table type: {table}"}
    return

df = get_fundamentals(q.filter(fundamentals.stockcode == symbol), period=period)
if df is None or df.empty:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    get_finance_indicators: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date')
end_date = kwargs.get('end_date')

from fundamentals import financial_indicator

q = query(financial_indicator.roe,
          financial_indicator.roa,
          financial_indicator.gross_profit_margin,
          financial_indicator.net_profit_margin,
          financial_indicator.debt_to_asset,
          financial_indicator.current_ratio,
          financial_indicator.quick_ratio,
          financial_indicator.asset_turnover,
          financial_indicator.inventory_turnover,
          financial_indicator.receivables_turnover)

df = get_fundamentals(
    q.filter(financial_indicator.stockcode == symbol),
    end_date or start_date
)
if df is None or df.empty:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    // 交易事件
    get_dragon_tiger_list: `
date = kwargs.get('date')
df = get_billboard_list(start_date=date, end_date=date)
if df is None or df.empty:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    get_limit_up_pool: `
date = kwargs.get('date')
stocks = get_all_securities(['stock'])
stock_list = list(stocks.index[:500])

prices = get_price(stock_list, date, date, "1d", fields=["close", "high_limit"])
if prices is None or prices.empty:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    df = prices[prices["close"] >= prices["high_limit"] * 0.999]
    _result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    // 板块与概念
    get_concept_list: `
concepts = get_security_lists(type='concept')
_result = {"data": list(concepts), "count": len(concepts)}
`,

    get_concept_constituents: `
concept_code = kwargs.get('concept_code')
stocks = get_concept_stocks(concept_code)
if stocks is None:
    _result = {"data": [], "count": 0}
else:
    _result = {"data": list(stocks), "count": len(stocks)}
`,

    get_st_stocks: `
df = get_all_securities(['stock'])
st_stocks = df[df['display_name'].str.contains('ST|星', na=False)].index.tolist()
_result = {"data": st_stocks, "count": len(st_stocks)}
`,

    // 基金与可转债
    get_etf_list: `
df = get_all_securities(['etf'])
_result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    get_convert_bond_list: `
df = get_all_securities(['convertible_bond'])
_result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    // 其他
    get_all_securities: `
types = kwargs.get('types', ['stock'])
date = kwargs.get('date')
df = get_all_securities(types, date)
_result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
`,

    get_trade_days: `
start_date = kwargs.get('start_date')
end_date = kwargs.get('end_date')
count = kwargs.get('count')

dates = get_trading_dates(start_date, end_date)
if count:
    dates = sorted(list(dates))[-count:]
else:
    dates = sorted(list(dates))

date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
_result = {"data": date_strs, "count": len(date_strs)}
`,
};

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
        console.error('用法: node ricequant_data_cli.js <function> [json_args]');
        console.error('');
        console.error('示例:');
        console.error('  node ricequant_data_cli.js get_index_components \'{"index_symbol":"000300.XSHG"}\'');
        console.error('  node ricequant_data_cli.js get_trading_calendar \'{"count":10}\'');
        console.error('  node ricequant_data_cli.js get_stock_daily \'{"symbol":"000001.XSHE","count":30}\'');
        console.error('');
        console.error('可用函数列表:');
        Object.keys(codeMap).forEach(f => console.error(`  - ${f}`));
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

    const functionCode = codeMap[functionName];
    if (!functionCode) {
        console.error(`不支持的函数: ${functionName}`);
        console.error('可用函数:', Object.keys(codeMap).join(', '));
        process.exit(1);
    }

    const fullCode = `import json
import pandas as pd
from datetime import datetime, timedelta

def _normalize_symbol(symbol):
    if not symbol:
        return symbol
    symbol = str(symbol).strip()
    if '.' not in symbol:
        if symbol.startswith('6'):
            symbol = symbol + '.XSHG'
        elif symbol.startswith(('0', '3')):
            symbol = symbol + '.XSHE'
    return symbol

function_name = "${functionName}"
kwargs = ${JSON.stringify(kwargs)}

_result = None
_error = None

try:
${functionCode.split('\n').map(line => line ? '    ' + line : '').join('\n')}
except Exception as e:
    _error = str(e)

if _error:
    print(json.dumps({"error": _error, "function": function_name}))
else:
    print(json.dumps(_result, ensure_ascii=False, default=str))
`;

    const args = parseArgs(argv.slice(2));

    try {
        const result = await runNotebookTest({
            sessionFile: process.env.RICEQUANT_SESSION_FILE,
            notebookUrl: process.env.RICEQUANT_NOTEBOOK_URL,
            cellSource: fullCode,
            timeoutMs: Number(args['timeout-ms'] || 120000),
            createNew: false,
            notebookId: 'Untitled.ipynb',
            autoShutdown: false,
        });

        const textOutput = result.executions?.[0]?.text_output;
        if (textOutput) {
            console.log(textOutput);
        } else {
            console.error('执行无输出:', JSON.stringify(result, null, 2));
            process.exit(1);
        }
    } catch (e) {
        console.error('请求错误:', e.message);
        process.exit(1);
    }
}

main();