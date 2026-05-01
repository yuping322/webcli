#!/usr/bin/env node

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';
import { BigQuantClient } from '../../node_api/bigquant_strategy/request/bigquant-client.js';
import { ensureBigQuantSession } from '../../node_api/bigquant_strategy/request/ensure-session.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION_FILE = process.env.BIGQUANT_SESSION_FILE || path.join(__dirname, '../../node_api/bigquant_strategy/data/session.json');

function esc(val) {
  if (typeof val === 'string') return val.replace(/'/g, "\\'");
  return String(val);
}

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
];

function generateExecutorCode(functionName, kwargs) {
  const s = (key, def) => esc(kwargs[key] !== undefined ? String(kwargs[key]) : (def !== undefined ? def : ''));
  const n = (key, def) => kwargs[key] !== undefined ? kwargs[key] : (def !== undefined ? def : 30);
  const b = (key, def) => JSON.stringify(kwargs[key] !== undefined ? kwargs[key] : (def !== undefined ? def : null));
  const arr = (key, def) => JSON.stringify(kwargs[key] !== undefined ? kwargs[key] : (def !== undefined ? def : ['000001.SZ', '000002.SZ']));

  const codeMap = {
    get_stock_daily: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbol = '${s('symbol', '000001.SZ')}'
count = ${n('count', 30)}
end_date = '${s('end_date', '')}' or datetime.today().strftime('%Y-%m-%d')
start_date = '${s('start_date', '')}' or (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

q = """
SELECT date, instrument, open, high, low, close, volume, amount, pre_close, change_ratio, turn, upper_limit, lower_limit, deal_number
FROM cn_stock_bar1d
WHERE instrument = '{symbol}' AND date >= '{sd}' AND date <= '{ed}'
ORDER BY date DESC
LIMIT {cnt}
""".format(symbol=symbol, sd=start_date, ed=end_date, cnt=count)

df = dai.query(q).df()
if df is not None and not df.empty:
    df = df.sort_values('date').reset_index(drop=True)
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_stock_daily_batch: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbols = ${arr('symbols', ['000001.SZ', '000002.SZ'])}
count = ${n('count', 5)}
end_date = '${s('end_date', '')}' or datetime.today().strftime('%Y-%m-%d')
start_date = '${s('start_date', '')}' or (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

inst_str = "','".join(symbols)
q = """
SELECT date, instrument, open, high, low, close, volume, amount
FROM cn_stock_bar1d
WHERE instrument IN ('{insts}') AND date >= '{sd}' AND date <= '{ed}'
ORDER BY date, instrument
LIMIT {cnt}
""".format(insts=inst_str, sd=start_date, ed=end_date, cnt=count * len(symbols))

df = dai.query(q).df()
if df is not None and not df.empty:
    df = df.sort_values(['instrument', 'date']).reset_index(drop=True)
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_stock_minute: `
import dai
import pandas as pd
from datetime import datetime

symbol = '${s('symbol', '000001.SZ')}'
date = '${s('date', '')}' or datetime.today().strftime('%Y-%m-%d')
count = ${n('count', 100)}

try:
    q = """
    SELECT date, time, instrument, open, high, low, close, volume, amount
    FROM cn_stock_bar1m
    WHERE instrument = '{symbol}' AND date = '{dt}'
    ORDER BY time
    LIMIT {cnt}
    """.format(symbol=symbol, dt=date, cnt=count)
    df = dai.query(q).df()
except Exception:
    try:
        q = """
        SELECT date, time, instrument, open, high, low, close, volume, amount
        FROM cn_stock_bar5m
        WHERE instrument = '{symbol}' AND date = '{dt}'
        ORDER BY time
        LIMIT {cnt}
        """.format(symbol=symbol, dt=date, cnt=count)
        df = dai.query(q).df()
    except Exception:
        df = None

if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_valuation: `
import dai

symbol = '${s('symbol', '000001.SZ')}'
start_date = '${s('start_date', '')}'
end_date = '${s('end_date', '2024-01-02')}'

if start_date:
    q = "SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio FROM cn_stock_valuation WHERE instrument = '{s}' AND date >= '{sd}' AND date <= '{ed}' ORDER BY date".format(s=symbol, sd=start_date, ed=end_date)
else:
    q = "SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio FROM cn_stock_valuation WHERE instrument = '{s}' AND date = '{d}'".format(s=symbol, d=end_date)
df = dai.query(q).df()
if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_index_daily: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbol = '${s('symbol', '000300.SH')}'
count = ${n('count', 30)}
end_date = '${s('end_date', '')}' or datetime.today().strftime('%Y-%m-%d')
start_date = '${s('start_date', '')}' or (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

try:
    q = """
    SELECT date, instrument, open, high, low, close, volume, amount
    FROM cn_index_bar1d
    WHERE instrument = '{symbol}' AND date >= '{sd}' AND date <= '{ed}'
    ORDER BY date DESC
    LIMIT {cnt}
    """.format(symbol=symbol, sd=start_date, ed=end_date, cnt=count)
    df = dai.query(q).df()
except Exception:
    df = None

if df is not None and not df.empty:
    df = df.sort_values('date').reset_index(drop=True)
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_trading_calendar: `
import dai
import pandas as pd

start_date = '${s('start_date', '')}'
end_date = '${s('end_date', '')}'
count = ${n('count', 10)}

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

start_date = '${s('start_date', '')}'
end_date = '${s('end_date', '')}'
count = ${n('count', 10)}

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

index_symbol = '${s('index_symbol', '000300.SH')}'

try:
    q = "SELECT instrument FROM cn_index_components WHERE index_code = '{i}'".format(i=index_symbol)
    df = dai.query(q, full_db_scan=True).df()
except Exception:
    try:
        q = "SELECT instrument FROM index_components WHERE index_code = '{i}'".format(i=index_symbol)
        df = dai.query(q, full_db_scan=True).df()
    except Exception:
        q = "SELECT DISTINCT instrument FROM cn_stock_valuation ORDER BY instrument"
        df = dai.query(q, full_db_scan=True).df()

stocks = df['instrument'].dropna().unique().tolist()
result = {"data": stocks, "count": len(stocks)}
`,

    get_stock_info: `
import dai

symbol = '${s('symbol', '000001.SZ')}'

df = dai.query("SELECT date, instrument, name, type FROM cn_stock_instruments WHERE instrument = '{s}'".format(s=symbol), filters={"date": ["2024-01-02"]}).df()
if df is not None and not df.empty:
    info = df.iloc[0].to_dict()
    result = {"data": info}
else:
    df2 = dai.query("SELECT * FROM cn_stock_instruments WHERE instrument = '{s}'".format(s=symbol), full_db_scan=True).df()
    if df2 is not None and not df2.empty:
        info = df2.iloc[0].to_dict()
        result = {"data": info}
    else:
        result = {"data": {}}
`,

    get_all_securities: `
import dai

types = ${b('types', ['stock'])}
type_filter = "','".join(types)
q = "SELECT * FROM cn_stock_instruments WHERE type IN ('{t}')".format(t=type_filter)
df = dai.query(q, full_db_scan=True).df()

if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape), "count": len(df)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0], "count": 0}
`,

    get_industry_list: `
import dai

try:
    df = dai.query("SELECT DISTINCT industry FROM cn_stock_industry ORDER BY industry", full_db_scan=True).df()
    industries = df['industry'].dropna().unique().tolist()
    result = {"data": industries, "count": len(industries)}
except Exception:
    result = {"data": ["hs2023", "sw2021", "sw2014", "cs"], "count": 4, "note": "行业分类系统列表"}
`,

    get_industry_classification: `
import dai

symbols = ${arr('symbols', ['000001.SZ', '000002.SZ', '600519.SH'])}
inst_str = "','".join(symbols)

try:
    df = dai.query("SELECT * FROM cn_stock_industry LIMIT 3", full_db_scan=True).df()
    cols = list(df.columns)
    result = {"data": [], "count": 0, "columns": cols, "note": "cn_stock_industry无instrument字段，仅包含行业分类体系"}
except Exception as e:
    result = {"error": str(e), "function": "get_industry_classification"}
`,

    get_stock_industry: `
import dai

symbol = '${s('symbol', '000001.SZ')}'

try:
    df = dai.query("SELECT * FROM cn_stock_industry LIMIT 1", full_db_scan=True).df()
    cols = list(df.columns)
    result = {"data": {}, "note": "cn_stock_industry无instrument字段，无法按股票查询行业", "columns": cols}
except Exception as e:
    result = {"error": str(e), "function": "get_stock_industry"}
`,

    get_limit_up_pool: `
import dai

date = '${s('date', s('end_date', '2024-01-02'))}'

q = """
SELECT instrument, open, high, low, close, volume, amount, pre_close, change_ratio, upper_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close >= upper_limit * 0.999
ORDER BY volume DESC
""".format(date=date)

df = dai.query(q).df()
if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_limit_down_pool: `
import dai

date = '${s('date', s('end_date', '2024-01-02'))}'

q = """
SELECT instrument, open, high, low, close, volume, amount, pre_close, change_ratio, lower_limit
FROM cn_stock_bar1d
WHERE date = '{date}' AND close <= lower_limit * 1.001
ORDER BY volume DESC
""".format(date=date)

df = dai.query(q).df()
if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_market_spot: `
import dai
import pandas as pd

date = '${s('date', s('end_date', ''))}' or pd.Timestamp.today().strftime('%Y-%m-%d')
count = ${n('count', 50)}

q = """
SELECT instrument, open, high, low, close, volume, amount, change_ratio, turn
FROM cn_stock_bar1d
WHERE date = '{date}'
ORDER BY volume DESC
LIMIT {cnt}
""".format(date=date, cnt=count)

df = dai.query(q).df()
if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_index_valuation: `
import dai

index_symbol = '${s('index_symbol', '000300.SH')}'
end_date = '${s('end_date', '2024-01-02')}'

try:
    q = """
    SELECT date, instrument, pe_ttm, pb, total_market_cap, float_market_cap
    FROM cn_stock_valuation
    WHERE date = '{date}' AND instrument IN (
        SELECT instrument FROM cn_index_components WHERE index_code = '{index}'
    )
    """.format(date=end_date, index=index_symbol)
    df = dai.query(q).df()
except Exception:
    df = None

if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_financial: `
import dai

symbol = '${s('symbol', '000001.SZ')}'
table = '${s('table', 'balance_sheet')}'
start_date = '${s('start_date', '2020-01-01')}'
end_date = '${s('end_date', '2024-12-31')}'

table_map = {"balance_sheet": "cn_stock_balance_sheet", "income": "cn_stock_income_statement", "income_statement": "cn_stock_income_statement", "cash_flow": "cn_stock_cash_flow", "cashflow": "cn_stock_cash_flow"}
tbl = table_map.get(table, "cn_stock_balance_sheet")

try:
    q = "SELECT * FROM {tbl} WHERE instrument = '{sym}'".format(tbl=tbl, sym=symbol)
    df = dai.query(q, filters={"date": [start_date, end_date]}).df()
    if df is not None and not df.empty:
        df = df.sort_values('date', ascending=False).reset_index(drop=True)
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_financial"}
`,

    get_finance_indicators: `
import dai

symbol = '${s('symbol', '000001.SZ')}'
start_date = '${s('start_date', '2020-01-01')}'
end_date = '${s('end_date', '2024-12-31')}'

try:
    q = "SELECT date, instrument FROM cn_stock_financial_indicator WHERE instrument = '{sym}'".format(sym=symbol)
    df = dai.query(q, filters={"date": [start_date, end_date]}).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0], "note": "cn_stock_financial_indicator表不存在或需付费"}
except Exception as e:
    result = {"error": str(e), "function": "get_finance_indicators"}
`,

    get_dividend: `
import dai

symbol = '${s('symbol', '000001.SZ')}'

try:
    q = "SELECT * FROM cn_stock_dividend WHERE instrument = '{sym}' ORDER BY date DESC".format(sym=symbol)
    df = dai.query(q, full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_dividend"}
`,

    get_money_flow: `
import dai
import pandas as pd

symbol = '${s('symbol', '000001.SZ')}'
start_date = '${s('start_date', '')}'
end_date = '${s('end_date', '')}'

if not start_date:
    end_date = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
    start_date = (pd.Timestamp(end_date) - pd.Timedelta(days=30)).strftime('%Y-%m-%d')

try:
    q = "SELECT * FROM cn_stock_moneyflow WHERE instrument = '{sym}' AND date >= '{sd}' AND date <= '{ed}' ORDER BY date".format(sym=symbol, sd=start_date, ed=end_date)
    df = dai.query(q).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_money_flow"}
`,

    get_shareholder_data: `
import dai

symbol = '${s('symbol', '000001.SZ')}'

try:
    q = "SELECT * FROM cn_stock_holder WHERE instrument = '{sym}' ORDER BY date DESC".format(sym=symbol)
    df = dai.query(q, full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_shareholder_data"}
`,

    get_concept_list: `
import dai

try:
    df = dai.query("SELECT DISTINCT concept_name, concept_code FROM cn_stock_concept ORDER BY concept_name", full_db_scan=True).df()
    if df is not None and not df.empty:
        records = df.to_dict('records')
        result = {"data": records, "count": len(records)}
    else:
        result = {"data": [], "count": 0}
except Exception:
    result = {"data": [], "count": 0}
`,

    get_concept_constituents: `
import dai

concept_code = '${s('concept_code', s('concept', ''))}'

try:
    q = "SELECT instrument, concept_name, concept_code FROM cn_stock_concept WHERE concept_code = '{cc}'".format(cc=concept_code)
    df = dai.query(q, full_db_scan=True).df()
    if df is not None and not df.empty:
        stocks = df['instrument'].unique().tolist()
        result = {"data": stocks, "count": len(stocks), "concept": concept_code}
    else:
        result = {"data": [], "count": 0}
except Exception as e:
    result = {"error": str(e), "function": "get_concept_constituents"}
`,

    get_st_stocks: `
import dai

try:
    df = dai.query("SELECT instrument, name FROM cn_stock_instruments WHERE name LIKE '%ST%' OR name LIKE '%*%' OR name LIKE '退%'", full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape), "count": len(df)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0], "count": 0}
except Exception as e:
    result = {"error": str(e), "function": "get_st_stocks"}
`,

    get_suspend_data: `
import dai

symbol = '${s('symbol', '')}'
start_date = '${s('start_date', '')}'
end_date = '${s('end_date', '')}'

where_clauses = []
if symbol:
    where_clauses.append("instrument = '{sym}'".format(sym=symbol))
if start_date:
    where_clauses.append("date >= '{sd}'".format(sd=start_date))
if end_date:
    where_clauses.append("date <= '{ed}'".format(ed=end_date))

where = ""
if where_clauses:
    where = "WHERE " + " AND ".join(where_clauses)

try:
    q = "SELECT * FROM cn_stock_suspend {w} ORDER BY date DESC".format(w=where)
    df = dai.query(q, full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_suspend_data"}
`,

    get_margin_trading: `
import dai
import pandas as pd

symbol = '${s('symbol', '000001.SZ')}'
start_date = '${s('start_date', '')}'
end_date = '${s('end_date', '')}'

if not start_date:
    end_date = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
    start_date = (pd.Timestamp(end_date) - pd.Timedelta(days=60)).strftime('%Y-%m-%d')

try:
    q = "SELECT * FROM cn_stock_margin WHERE instrument = '{sym}' AND date >= '{sd}' AND date <= '{ed}' ORDER BY date".format(sym=symbol, sd=start_date, ed=end_date)
    df = dai.query(q).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_margin_trading"}
`,

get_etf_list: `
import dai

try:
    df = dai.query("SELECT type, COUNT(*) as cnt FROM cn_stock_instruments GROUP BY type", full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "count": len(df), "note": "ETF类型需查看cn_stock_instruments的type字段"}
    else:
        result = {"data": [], "count": 0}
except Exception as e:
    result = {"error": str(e), "function": "get_etf_list"}
`,

    get_convert_bond_list: `
import dai

try:
    df = dai.query("SELECT type, COUNT(*) as cnt FROM cn_stock_instruments GROUP BY type", full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "count": len(df), "note": "可转债类型需查看cn_stock_instruments的type字段"}
    else:
        result = {"data": [], "count": 0}
except Exception as e:
    result = {"error": str(e), "function": "get_convert_bond_list"}
`,

    get_etf_hist: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbol = '${s('symbol', '510050.SH')}'
count = ${n('count', 30)}
end_date = '${s('end_date', '')}' or datetime.today().strftime('%Y-%m-%d')
start_date = '${s('start_date', '')}' or (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

try:
    q = """
    SELECT date, instrument, open, high, low, close, volume, amount
    FROM cn_stock_bar1d
    WHERE instrument = '{symbol}' AND date >= '{sd}' AND date <= '{ed}'
    ORDER BY date
    LIMIT {cnt}
    """.format(symbol=symbol, sd=start_date, ed=end_date, cnt=count)
    df = dai.query(q).df()
except Exception:
    df = None

if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_convert_bond_list: `
import dai

try:
    df = dai.query("SELECT instrument, name, type FROM cn_stock_instruments WHERE type = 'conbond'", full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape), "count": len(df)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0], "count": 0}
except Exception as e:
    result = {"error": str(e), "function": "get_convert_bond_list"}
`,

    get_convert_bond_hist: `
import dai
import pandas as pd
from datetime import datetime, timedelta

symbol = '${s('symbol', '110044.SH')}'
count = ${n('count', 30)}
end_date = '${s('end_date', '')}' or datetime.today().strftime('%Y-%m-%d')
start_date = '${s('start_date', '')}' or (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')

try:
    q = """
    SELECT date, instrument, open, high, low, close, volume, amount
    FROM cn_stock_bar1d
    WHERE instrument = '{symbol}' AND date >= '{sd}' AND date <= '{ed}'
    ORDER BY date
    LIMIT {cnt}
    """.format(symbol=symbol, sd=start_date, ed=end_date, cnt=count)
    df = dai.query(q).df()
except Exception:
    df = None

if df is not None and not df.empty:
    result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
else:
    result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_macro_data: `
import dai

indicator = '${s('indicator', 'GDP')}'
count = ${n('count', 20)}

indicator_map = {"GDP": "cn_macro_gdp", "CPI": "cn_macro_cpi", "PPI": "cn_macro_ppi", "PMI": "cn_macro_pmi", "MONEY_SUPPLY": "cn_macro_money_supply", "M2": "cn_macro_money_supply"}
tbl = indicator_map.get(indicator.upper(), "cn_macro_gdp")

try:
    df = dai.query("SELECT * FROM {tbl} LIMIT {cnt}".format(tbl=tbl, cnt=count), full_db_scan=True).df()
    if df is not None and not df.empty:
        result = {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}
    else:
        result = {"data": [], "columns": [], "shape": [0, 0]}
except Exception as e:
    result = {"error": str(e), "function": "get_macro_data"}
`,
  };

  if (!codeMap[functionName]) {
    return `result = {"error": "BigQuant暂不支持该接口: ${functionName}", "function": "${functionName}"}`;
  }

  return codeMap[functionName];
}

async function executeInNotebook(client, code, functionName, kwargs) {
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
    console.error(`可用函数 (${ALL_FUNCTIONS.length} 个):`);
    ALL_FUNCTIONS.forEach(f => console.error(`  - ${f}`));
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

  let session;
  if (existsSync(SESSION_FILE)) {
    session = JSON.parse(readFileSync(SESSION_FILE, 'utf8'));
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

  const executorCode = generateExecutorCode(functionName, kwargs);

  console.error(`执行函数: ${functionName}`);
  console.error(`参数: ${JSON.stringify(kwargs)}`);

  try {
    const output = await executeInNotebook(client, executorCode, functionName, kwargs);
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
