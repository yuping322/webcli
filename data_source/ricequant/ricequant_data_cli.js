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
import { fileURLToPath } from 'url';
import { parseArgs, outputJSON, exitError } from '../../node_api/common/skill-cli.js';
import { runNotebookTest } from '../../node_api/ricequant_strategy/request/test-ricequant-notebook.js';
import { SESSION_FILE } from '../../node_api/ricequant_strategy/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXECUTOR_FILE = path.join(__dirname, 'ricequant_data_executor.py');

const codeMap = {
    // ===== 行情数据 =====
    get_stock_daily: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
count = kwargs.get('count')
adjust = kwargs.get('adjust', 'qfq')
fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
fq = fq_map.get(adjust, "pre")
if count and not start_date:
    dates = get_trading_dates((datetime.today() - timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
fields = list(_RQFIELDS)
if adjust == "none":
    fields += ["high_limit", "low_limit"]
df = get_price(symbol, start_date, end_date, "1d", fields=fields, fq=fq)
_result = _to_dict(df)
`,

    get_stock_daily_batch: `
symbols = kwargs.get('symbols', ['000001.XSHE', '000002.XSHE'])
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
count = kwargs.get('count')
adjust = kwargs.get('adjust', 'qfq')
fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
fq = fq_map.get(adjust, "pre")
results = {}
for sym in symbols:
    try:
        s = _normalize_symbol(sym)
        if count:
            dts = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
            dts = sorted(list(dts))[-count:]
            sd = dts[0].strftime('%Y-%m-%d') if hasattr(dts[0],'strftime') else str(dts[0])[:10]
        else:
            sd = start_date
        fields = list(_RQFIELDS)
        if adjust == "none":
            fields += ["high_limit", "low_limit"]
        df = get_price(s, sd, end_date, "1d", fields=fields, fq=fq)
        results[sym] = _to_dict(df)
    except Exception as e:
        results[sym] = {"error": str(e)}
_result = results
`,

    get_stock_minute: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
count = kwargs.get('count'); freq = kwargs.get('freq', '5min')
unit_map = {"1min":"1m","5min":"5m","15min":"15m","30min":"30m","60min":"60m"}
unit = unit_map.get(freq, "5m")
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=7)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))
    start_date = dates[-1].strftime('%Y-%m-%d') if dates else datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, unit, fields=["open","close","high","low","volume","total_turnover"])
if count and df is not None and len(df) > count: df = df.tail(count)
_result = _to_dict(df)
`,

    get_call_auction: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_open_auction_info(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持集合竞价数据", "function": "get_call_auction"}
`,

    // ===== 估值数据 =====
    get_valuation: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
factors = ["pe_ratio","pb_ratio","ps_ratio","pcf_ratio","market_cap","circulating_market_cap"]
df = get_factor([symbol], factors, start_date=start_date, end_date=end_date or start_date)
_result = _to_dict(df)
`,

    get_valuation_batch: `
symbols = kwargs.get('symbols', ['000001.XSHE', '000002.XSHE'])
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
results = {}
for sym in symbols:
    try:
        s = _normalize_symbol(sym)
        df = get_factor([s], ["pe_ratio","pb_ratio","ps_ratio","pcf_ratio","market_cap","circulating_market_cap"],
                        start_date=start_date, end_date=end_date or start_date)
        results[sym] = _to_dict(df)
    except Exception as e:
        results[sym] = {"error": str(e)}
_result = results
`,

    get_index_valuation: `
index_symbol = kwargs.get('index_symbol', '000300.XSHG')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    from rqdatac.fundamentals import eod_derivative_indicator
    q = query(eod_derivative_indicator.pe_ratio, eod_derivative_indicator.pb_ratio)
    df = get_fundamentals(q, end_date or start_date)
    _result = _to_dict(df)
except:
    _result = {"error": "RiceQuant 不支持指数估值", "function": "get_index_valuation"}
`,

    // ===== 财务数据 =====
    get_financial: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
table = kwargs.get('table', 'income'); period = kwargs.get('period', 'quarterly')
# RiceQuant 使用 get_factor 获取财务指标，而非 rqdatac.fundamentals
try:
    # 财务指标映射
    factor_map = {
        'income': ['net_profit', 'total_operating_revenue', 'operating_profit', 'total_profit'],
        'balance': ['total_assets', 'total_liabilities', 'equity'],
        'cashflow': ['net_cash_flow', 'net_operate_cash_flow', 'net_invest_cash_flow']
    }
    factors = factor_map.get(table, ['net_profit', 'total_assets'])
    start_date = kwargs.get('start_date', (datetime.today()-timedelta(days=365)).strftime('%Y-%m-%d'))
    end_date = kwargs.get('end_date', datetime.today().strftime('%Y-%m-%d'))
    df = get_factor([symbol], factors, start_date=start_date, end_date=end_date)
    if df is not None and not df.empty:
        _result = _to_dict(df)
    else:
        _result = {"data": [], "columns": [], "shape": [0, 0], "note": "No financial data available"}
except Exception as e:
    _result = {"error": str(e), "function": "get_financial", "note": "RiceQuant fundamentals via get_factor"}
`,

    get_finance_indicators: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date', (datetime.today()-timedelta(days=365)).strftime('%Y-%m-%d'))
end_date = kwargs.get('end_date', datetime.today().strftime('%Y-%m-%d'))
# RiceQuant 使用 get_factor 获取财务指标
try:
    # 常用财务指标
    financial_factors = [
        'roe', 'roa', 'gross_profit_margin', 'net_profit_margin',
        'debt_to_asset', 'current_ratio', 'quick_ratio',
        'asset_turnover', 'inventory_turnover'
    ]
    df = get_factor([symbol], financial_factors, start_date=start_date, end_date=end_date)
    if df is not None and not df.empty:
        _result = _to_dict(df)
    else:
        _result = {"data": [], "columns": [], "shape": [0, 0], "note": "No financial indicator data"}
except Exception as e:
    _result = {"error": str(e), "function": "get_finance_indicators", "note": "RiceQuant via get_factor"}
`,

    get_dividend: `
_result = {"error": "RiceQuant 不支持分红送转数据", "function": "get_dividend"}
`,

    // ===== 指数与行业 =====
    get_index_daily: `
symbol = kwargs.get('symbol', '000300.XSHG')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
count = kwargs.get('count')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS)
_result = _to_dict(df)
`,

    get_index_components: `
index_symbol = kwargs.get('index_symbol', '000300.XSHG')
date = kwargs.get('date')
stocks = index_components(index_symbol, date)
_result = {"data": stocks, "count": len(stocks)}
`,

    get_index_weights: `
index_symbol = kwargs.get('index_symbol', '000300.XSHG')
date = kwargs.get('date')
try:
    import rqdatac
    df = rqdatac.index_weights(index_symbol, date)
    _result = _to_dict(df)
except:
    _result = {"error": "RiceQuant 不支持指数权重", "function": "get_index_weights"}
`,

    get_industry_list: `
level = kwargs.get('level', 'sw_l1')
try:
    import rqdatac
    industries = rqdatac.get_industry()
    _result = {"data": list(industries.keys()), "count": len(industries)}
except:
    _result = {"error": "RiceQuant 不支持行业列表", "function": "get_industry_list"}
`,

    get_industry_classification: `
symbols = kwargs.get('symbols', []); level = kwargs.get('level', 'sw_l1')
try:
    import rqdatac
    result = []
    for sym in symbols:
        sn = _normalize_symbol(sym)
        ind = rqdatac.get_instrument_industry(sn)
        if ind:
            vals = list(ind.values()) if isinstance(ind, dict) else [str(ind)]
            keys = list(ind.keys()) if isinstance(ind, dict) else []
            result.append({'symbol': sym, 'industry': vals[0] if vals else None, 'industry_code': keys[0] if keys else None})
    _result = {"data": result, "count": len(result)}
except:
    _result = {"error": "RiceQuant 不支持行业分类", "function": "get_industry_classification"}
`,

    get_stock_industry: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
try:
    import rqdatac
    ind = rqdatac.get_instrument_industry(symbol)
    _result = {"data": ind}
except:
    _result = {"error": "RiceQuant 不支持个股行业信息", "function": "get_stock_industry"}
`,

    get_industry_daily: `
_result = {"error": "RiceQuant 不支持行业指数日线", "function": "get_industry_daily"}
`,

    // ===== 宏观与情绪 =====
    get_bond_yield: `
date = kwargs.get('date')
try:
    df = get_yield_curve(start_date=date, end_date=date)
    _result = _to_dict(df) if df is not None and not df.empty else {"error": "RiceQuant 不支持国债收益率", "function": "get_bond_yield"}
except Exception as e:
    _result = {"error": str(e), "function": "get_bond_yield"}
`,

    get_market_spot: `
date = kwargs.get('date')
try:
    all_stocks = all_instruments(type='Stock')
    stock_list = all_stocks['order_book_id'].head(100).tolist()
    prices = get_price(stock_list, date, date, "1d", fields=["close","volume","total_turnover"])
    if prices is None or prices.empty: _result = {"data": [], "columns": [], "shape": [0, 0]}
    else:
        df = prices.copy()
        if 'order_book_id' in df.columns: df = df.rename(columns={'order_book_id': 'symbol'})
        elif 'code' in df.columns: df = df.rename(columns={'code': 'symbol'})
        _result = _to_dict(df)
except Exception as e:
    _result = {"error": str(e), "function": "get_market_spot"}
`,

    get_money_flow: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
frequency = kwargs.get('frequency', '1d')
try:
    import rqdatac
    df = rqdatac.get_capital_flow(symbol, start_date=start_date, end_date=end_date, frequency=frequency)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持资金流向", "function": "get_money_flow"}
`,
    get_north_money: `
symbols = kwargs.get('symbols', None)
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
if symbols is None: symbols = 'shanghai_connect'
if isinstance(symbols, str): symbols = [symbols]
try:
    import rqdatac
    df = rqdatac.get_stock_connect(symbols, start_date=start_date, end_date=end_date, expect_df=True)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持北向资金", "function": "get_north_money"}
`,
    get_north_money_holdings: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_stock_connect(symbol, start_date=start_date, end_date=end_date, expect_df=True)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}
`,
    get_analyst_forecast: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    factors = ["profit_fcst", "target_price"]
    df = rqdatac.get_factor([symbol], factors, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持分析师预测", "function": "get_analyst_forecast"}
`,
    get_shareholder_data: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_holder_number(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持股东数据", "function": "get_shareholder_data"}
`,

    get_macro_indicator: `
indicator_type = kwargs.get('indicator_type', 'cpi')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
fm = {'cpi':'get_cpi','ppi':'get_ppi','gdp':'get_gdp','pmi':'get_pmi','m2':'get_money_supply','shibor':'get_interest_rate','reserve':'get_reserve_rate'}
fn = fm.get(indicator_type)
if fn:
    try:
        import rqdatac
        func = getattr(rqdatac, fn)
        result = func(start_date=start_date, end_date=end_date)
        if isinstance(result, pd.DataFrame): _result = _to_dict(result)
        else: _result = {"data": result}
    except: _result = {"error": "RiceQuant 不支持该宏观指标", "function": "get_macro_indicator"}
else: _result = {"error": f"Unknown indicator: {indicator_type}", "function": "get_macro_indicator"}
`,

    get_margin_trading: `
symbol = kwargs.get('symbol')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
fields = kwargs.get('fields')
try:
    import rqdatac
    df = rqdatac.get_securities_margin(symbol, start_date=start_date, end_date=end_date, fields=fields, expect_df=True)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持融资融券", "function": "get_margin_trading"}
`,

    // ===== 辅助数据 =====
    get_trading_calendar: `
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date'); count = kwargs.get('count')
if count and not start_date:
    end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
    dates = get_trading_dates((pd.Timestamp(end_dt)-pd.Timedelta(days=count*2)).strftime('%Y-%m-%d'), end_dt)
    dates = sorted(list(dates))[-count:]
else:
    _s = start_date or (datetime.today()-timedelta(days=365)).strftime('%Y-%m-%d')
    _e = end_date or datetime.today().strftime('%Y-%m-%d')
    dates = get_trading_dates(_s, _e)
    dates = sorted(list(dates))
date_strs = [d.strftime('%Y-%m-%d') if hasattr(d,'strftime') else str(d)[:10] for d in dates]
_result = {"data": date_strs, "count": len(date_strs)}
`,

    get_trade_days: `
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date'); count = kwargs.get('count')
if not start_date and not end_date:
    end_dt = datetime.today().strftime('%Y-%m-%d')
    start_dt = (datetime.today()-timedelta(days=365)).strftime('%Y-%m-%d')
elif not start_date:
    end_dt = end_date; start_dt = (pd.Timestamp(end_dt)-pd.Timedelta(days=365)).strftime('%Y-%m-%d')
elif not end_date:
    start_dt = start_date; end_dt = datetime.today().strftime('%Y-%m-%d')
else:
    start_dt, end_dt = start_date, end_date
dates = get_trading_dates(start_dt, end_dt)
dates = sorted(list(dates))
if count: dates = dates[-count:]
date_strs = [d.strftime('%Y-%m-%d') if hasattr(d,'strftime') else str(d)[:10] for d in dates]
_result = {"data": date_strs, "count": len(date_strs)}
`,

    get_stock_info: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
try:
    df = instruments([symbol])
    if df is not None and not df.empty:
        info = df.iloc[0].to_dict()
        for k,v in info.items():
            if isinstance(v, (datetime, pd.Timestamp)): info[k] = v.strftime('%Y-%m-%d')
        _result = {"data": info}
    else: raise Exception("not found")
except:
    all_stocks = all_instruments(type='Stock')
    match = all_stocks[all_stocks['order_book_id'] == symbol]
    if not match.empty:
        info = match.iloc[0].to_dict()
        for k,v in info.items():
            if isinstance(v, (datetime, pd.Timestamp)): info[k] = v.strftime('%Y-%m-%d')
        _result = {"data": info}
    else: _result = {"error": f"Stock not found: {symbol}", "function": "get_stock_info"}
`,

    get_all_securities: `
types = kwargs.get('types', None); date = kwargs.get('date')
tm = {'stock':'Stock','etf':'ETF','index':'Index','convertible_bond':'ConvertibleBond','fund':'Fund','future':'Future','option':'Option'}
if types and len(types) == 1:
    rq_type = tm.get(types[0], types[0])
    df = all_instruments(type=rq_type)
else: df = all_instruments()
_result = _to_dict(df)
`,

    get_previous_trading_date: `
try:
    import rqdatac
    result = rqdatac.get_previous_trading_date(kwargs.get('date'))
    _result = {"data": str(result)[:10]}
except: _result = {"error": "RiceQuant 不支持前一交易日查询", "function": "get_previous_trading_date"}
`,

    get_next_trading_date: `
try:
    import rqdatac
    result = rqdatac.get_next_trading_date(kwargs.get('date'))
    _result = {"data": str(result)[:10]}
except: _result = {"error": "RiceQuant 不支持下一交易日查询", "function": "get_next_trading_date"}
`,

    get_ah_premium: `_result = {"error": "RiceQuant 不支持AH股溢价", "function": "get_ah_premium"}`,

    // ===== 交易事件 =====
    get_dragon_tiger_list: `
date = kwargs.get('date')
types = kwargs.get('types')
try:
    import rqdatac
    df = rqdatac.get_abnormal_stocks(date, date, types=types)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_list"}
`,
    get_dragon_tiger_summary: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
sides = kwargs.get('sides'); types = kwargs.get('types')
try:
    import rqdatac
    df = rqdatac.get_abnormal_stocks_detail(symbol, start_date=start_date, end_date=end_date, sides=sides, types=types)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_summary"}
`,

    get_limit_up_pool: `
date = kwargs.get('date')
stocks = all_instruments(type='Stock'); stock_list = stocks['order_book_id'].head(500).tolist()
prices = get_price(stock_list, date, date, "1d", fields=["close","high_limit","low_limit"])
if prices is None or prices.empty: _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    limit_stocks = prices[prices["close"] >= prices["high_limit"] * 0.999]
    _result = _to_dict(limit_stocks)
`,

    get_limit_down_pool: `
date = kwargs.get('date')
stocks = all_instruments(type='Stock'); stock_list = stocks['order_book_id'].head(500).tolist()
prices = get_price(stock_list, date, date, "1d", fields=["close","high_limit","low_limit"])
if prices is None or prices.empty: _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    limit_stocks = prices[prices["close"] <= prices["low_limit"] * 1.001]
    _result = _to_dict(limit_stocks)
`,

    get_limit_stats: `_result = {"error": "RiceQuant 不支持涨跌停统计", "function": "get_limit_stats"}`,

    get_limit_list: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
if not start_date: start_date = (datetime.today()-timedelta(days=365)).strftime('%Y-%m-%d')
if not end_date: end_date = datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, "1d", fields=["close","high_limit","low_limit"])
if df is None or df.empty: _result = {"data": [], "columns": [], "shape": [0, 0]}
else:
    df_up = df[df["close"] >= df["high_limit"] * 0.999].copy(); df_up["limit_type"] = "涨停"
    df_down = df[df["close"] <= df["low_limit"] * 1.001].copy(); df_down["limit_type"] = "跌停"
    result = pd.concat([df_up, df_down]).sort_index()
    _result = _to_dict(result) if not result.empty else {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_block_deal: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_block_trade(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持大宗交易", "function": "get_block_deal"}
`,
    get_block_deal_summary: `
date = kwargs.get('date'); start_date = kwargs.get('start_date', date); end_date = kwargs.get('end_date', date)
try:
    import rqdatac
    df = rqdatac.get_block_trade(start_date=start_date, end_date=end_date)
    if df is not None and not df.empty:
        summary = df.groupby('symbol').agg({'volume':'sum','total_turnover':'sum','price':'mean'}).reset_index()
        _result = _to_dict(summary)
    else: _result = {"data": [], "columns": [], "shape": [0, 0]}
except: _result = {"error": "RiceQuant 不支持大宗交易汇总", "function": "get_block_deal_summary"}
`,

    // ===== 公司事件 =====
    get_equity_pledge: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_pledge(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持股权质押", "function": "get_equity_pledge"}
`,
    get_restricted_release: `
symbol = kwargs.get('symbol')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_restricted_shares(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持限售解禁", "function": "get_restricted_release"}
`,
    get_goodwill_data: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_goodwill(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持商誉数据", "function": "get_goodwill_data"}
`,
    get_repurchase_data: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_buy_back(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持回购数据", "function": "get_repurchase_data"}
`,
    get_performance_forecast: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.performance_forecast(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持业绩预告", "function": "get_performance_forecast"}
`,
    get_performance_express: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.current_performance(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持业绩快报", "function": "get_performance_express"}
`,
    get_institutional_research: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_investor_ra(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持机构调研", "function": "get_institutional_research"}
`,

    // ===== 板块与概念 =====
    get_concept_list: `
try:
    import rqdatac
    concepts = rqdatac.get_concept_list()
    _result = {"data": concepts, "count": len(concepts)}
except: _result = {"error": "RiceQuant 不支持概念板块", "function": "get_concept_list"}
`,
    get_concept_constituents: `
concept_code = kwargs.get('concept_code', kwargs.get('concept', ''))
try:
    import rqdatac
    stocks = rqdatac.get_concept(concept_code)
    _result = {"data": stocks, "count": len(stocks)}
except: _result = {"error": "RiceQuant 不支持概念板块成分股", "function": "get_concept_constituents"}
`,

    get_st_stocks: `
try:
    import rqdatac
    stocks = all_instruments(type='Stock')
    stock_ids = stocks['order_book_id'].tolist()
    st_flags = rqdatac.is_st_stock(stock_ids)
    st_list = [sid for sid, flag in zip(stock_ids, st_flags) if flag]
    _result = {"data": st_list, "count": len(st_list)}
except:
    all_stocks = all_instruments(type='Stock')
    st_stocks = all_stocks[all_stocks['symbol'].str.contains('ST|\\\\*ST', na=False)]
    _result = {"data": st_stocks['order_book_id'].tolist(), "count": len(st_stocks)}
`,

    get_name_history: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
try:
    import rqdatac
    df = rqdatac.get_name_change(symbol)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持股票更名历史", "function": "get_name_history"}
`,

    // ===== 基金与可转债 =====
    get_etf_list: `
df = all_instruments(type='ETF')
_result = _to_dict(df)
`,

    get_etf_hist: `
symbol = kwargs.get('symbol', '510300.XSHG')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date'); count = kwargs.get('count')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS)
_result = _to_dict(df)
`,

    get_fund_nav: `
symbol = kwargs.get('symbol', '510300.XSHG')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
df = get_price(symbol, start_date, end_date, "1d", fields=["close", "total_turnover"])
_result = _to_dict(df)
`,

    get_convert_bond_list: `
df = all_instruments(type='ConvertibleBond')
_result = _to_dict(df)
`,

    get_convert_bond_hist: `
symbol = kwargs.get('symbol', '113009.XSHG')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date'); count = kwargs.get('count')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS)
_result = _to_dict(df)
`,

    get_fund_portfolio: `_result = {"error": "RiceQuant 不支持基金持仓", "function": "get_fund_portfolio"}`,
    get_lof_list: `
try:
    df = all_instruments(type='Fund')
    if df is not None and not df.empty:
        if 'symbol' in df.columns:
            lof = df[df['symbol'].str.contains('LOF', na=False)]
        else:
            lof = df[df.index.str.contains('LOF|lof', na=False)]
        if not lof.empty:
            _result = _to_dict(lof)
        else:
            _result = {"data": [], "columns": [], "shape": [0, 0], "note": "No LOF funds found"}
    else:
        _result = {"error": "RiceQuant 不支持LOF列表", "function": "get_lof_list"}
except Exception as e:
    _result = {"error": str(e), "function": "get_lof_list"}
`,

    // ===== 宏观扩展 =====
    get_cpi_data: `
try:
    import rqdatac
    r = rqdatac.get_cpi(start_date=kwargs.get('start_date'), end_date=kwargs.get('end_date'))
    _result = _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
except: _result = {"error": "RiceQuant 不支持CPI数据", "function": "get_cpi_data"}
`,
    get_ppi_data: `
try:
    import rqdatac
    r = rqdatac.get_ppi(start_date=kwargs.get('start_date'), end_date=kwargs.get('end_date'))
    _result = _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
except: _result = {"error": "RiceQuant 不支持PPI数据", "function": "get_ppi_data"}
`,
    get_pmi_index: `
try:
    import rqdatac
    r = rqdatac.get_pmi(start_date=kwargs.get('start_date'), end_date=kwargs.get('end_date'))
    _result = _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
except: _result = {"error": "RiceQuant 不支持PMI数据", "function": "get_pmi_index"}
`,
    get_m2_supply: `
try:
    import rqdatac
    r = rqdatac.get_money_supply(start_date=kwargs.get('start_date'), end_date=kwargs.get('end_date'))
    _result = _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
except: _result = {"error": "RiceQuant 不支持M2数据", "function": "get_m2_supply"}
`,
    get_gdp: `
try:
    import rqdatac
    r = rqdatac.get_gdp(start_date=kwargs.get('start_date'), end_date=kwargs.get('end_date'))
    _result = _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
except: _result = {"error": "RiceQuant 不支持GDP数据", "function": "get_gdp"}
`,
    get_gold_price: `_result = {"error": "RiceQuant 不支持黄金价格", "function": "get_gold_price"}`,
    get_crude_oil: `_result = {"error": "RiceQuant 不支持原油价格", "function": "get_crude_oil"}`,
    get_shibor_rate: `
try:
    import rqdatac
    r = rqdatac.get_interest_rate(start_date=kwargs.get('start_date'), end_date=kwargs.get('end_date'))
    _result = _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
except: _result = {"error": "RiceQuant 不支持Shibor利率", "function": "get_shibor_rate"}
`,
    get_social_financing: `_result = {"error": "RiceQuant 不支持社会融资规模", "function": "get_social_financing"}`,
    get_foreign_trade: `_result = {"error": "RiceQuant 不支持外贸数据", "function": "get_foreign_trade"}`,
    get_currency_exchange_rate: `_result = {"error": "RiceQuant 不支持汇率数据", "function": "get_currency_exchange_rate"}`,
    get_macro_series: `_result = {"error": "RiceQuant 不支持宏观指标", "function": "get_macro_series"}`,

    // ===== 股东深度 =====
    get_top_shareholders: `_result = {"error": "RiceQuant 不支持前十大股东", "function": "get_top_shareholders"}`,
    get_top10_float_shareholders: `_result = {"error": "RiceQuant 不支持前十大流通股东", "function": "get_top10_float_shareholders"}`,
    get_institution_holdings: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_institutional_holding(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持机构持仓", "function": "get_institution_holdings"}
`,
    get_shareholder_changes: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_leader_shares_change(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持股东增减持", "function": "get_shareholder_changes"}
`,

    // ===== 期货 =====
    get_futures_list: `
df = all_instruments(type='Future')
_result = _to_dict(df)
`,

    get_futures_daily: `
symbol = kwargs.get('symbol')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date'); count = kwargs.get('count')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
fields = _RQFIELDS + ["open_interest", "settlement", "prev_settlement"]
df = get_price(symbol, start_date, end_date, "1d", fields=fields)
_result = _to_dict(df)
`,

    get_dominant_futures: `
underlying = kwargs.get('underlying', 'IF')
try:
    import rqdatac
    r = rqdatac.dominant_futures(underlying)
    _result = {"data": r}
except: _result = {"error": "RiceQuant 不支持主力合约查询", "function": "get_dominant_futures"}
`,

    // ===== 期权 =====
    get_options_list: `
df = all_instruments(type='Option')
_result = _to_dict(df)
`,

    get_options_daily: `
symbol = kwargs.get('symbol')
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
fields = _RQFIELDS + ["open_interest", "settlement", "prev_settlement"]
df = get_price(symbol, start_date, end_date, "1d", fields=fields)
_result = _to_dict(df)
`,

    // ===== 技术指标 =====
    get_ma: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
window = kwargs.get('window', 20)
field = kwargs.get('field', 'close')
count = kwargs.get('count', 60)
start_date = kwargs.get('start_date')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
    end_date = datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, "1d", fields=[field])
if df is not None and not df.empty:
    df[f'MA{window}'] = df[field].rolling(window=window).mean()
    df = df.dropna()
    _result = _to_dict(df)
else:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_macd: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
fast = kwargs.get('fast', 12)
slow = kwargs.get('slow', 26)
signal = kwargs.get('signal', 9)
count = kwargs.get('count', 100)
start_date = kwargs.get('start_date')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
    end_date = datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, "1d", fields=["close"])
if df is not None and not df.empty:
    exp1 = df['close'].ewm(span=fast, adjust=False).mean()
    exp2 = df['close'].ewm(span=slow, adjust=False).mean()
    df['MACD'] = exp1 - exp2
    df['Signal'] = df['MACD'].ewm(span=signal, adjust=False).mean()
    df['Histogram'] = df['MACD'] - df['Signal']
    df = df.dropna()
    _result = _to_dict(df)
else:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_rsi: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
window = kwargs.get('window', 14)
count = kwargs.get('count', 100)
start_date = kwargs.get('start_date')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
    end_date = datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, "1d", fields=["close"])
if df is not None and not df.empty:
    delta = df['close'].diff()
    gain = delta.where(delta > 0, 0)
    loss = -delta.where(delta < 0, 0)
    avg_gain = gain.rolling(window=window).mean()
    avg_loss = loss.rolling(window=window).mean()
    rs = avg_gain / avg_loss
    df[f'RSI{window}'] = 100 - (100 / (1 + rs))
    df = df.dropna()
    _result = _to_dict(df)
else:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_bollinger: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
window = kwargs.get('window', 20)
num_std = kwargs.get('num_std', 2)
count = kwargs.get('count', 60)
start_date = kwargs.get('start_date')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
    end_date = datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, "1d", fields=["close"])
if df is not None and not df.empty:
    df[f'MA{window}'] = df['close'].rolling(window=window).mean()
    df[f'STD{window}'] = df['close'].rolling(window=window).std()
    df[f'Upper'] = df[f'MA{window}'] + (df[f'STD{window}'] * num_std)
    df[f'Lower'] = df[f'MA{window}'] - (df[f'STD{window}'] * num_std)
    df = df.dropna()
    _result = _to_dict(df)
else:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    get_kdj: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
n = kwargs.get('n', 9)
m1 = kwargs.get('m1', 3)
m2 = kwargs.get('m2', 3)
count = kwargs.get('count', 100)
start_date = kwargs.get('start_date')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
    end_date = datetime.today().strftime('%Y-%m-%d')
df = get_price(symbol, start_date, end_date, "1d", fields=["high", "low", "close"])
if df is not None and not df.empty:
    low_list = df['low'].rolling(window=n, min_periods=n).min()
    high_list = df['high'].rolling(window=n, min_periods=n).max()
    rsv = (df['close'] - low_list) / (high_list - low_list) * 100
    df['K'] = rsv.ewm(com=m1-1, adjust=False).mean()
    df['D'] = df['K'].ewm(com=m2-1, adjust=False).mean()
    df['J'] = 3 * df['K'] - 2 * df['D']
    df = df.dropna()
    _result = _to_dict(df)
else:
    _result = {"data": [], "columns": [], "shape": [0, 0]}
`,

    // ===== 基本面筛选 =====
    get_stock_screener: `
# 股票筛选器 - 基于因子数据过滤
try:
    filters = kwargs.get('filters', {})
    date = kwargs.get('date', datetime.today().strftime('%Y-%m-%d'))
    limit = kwargs.get('limit', 100)
    
    # 获取全市场股票
    all_stocks = all_instruments(type='Stock')
    stock_list = all_stocks['order_book_id'].tolist()[:500]  # 限制数量
    
    # 获取基础因子
    factors = ['market_cap', 'pe_ratio', 'pb_ratio']
    df_factors = get_factor(stock_list, factors, start_date=date, end_date=date)
    
    if df_factors is None or df_factors.empty:
        _result = {"data": [], "columns": [], "shape": [0, 0], "note": "No factor data"}
    else:
        # 应用筛选条件
        filtered = df_factors.copy()
        if 'min_market_cap' in filters:
            filtered = filtered[filtered['market_cap'] >= filters['min_market_cap']]
        if 'max_pe' in filters:
            filtered = filtered[filtered['pe_ratio'] <= filters['max_pe']]
        if 'min_pb' in filters:
            filtered = filtered[filtered['pb_ratio'] >= filters['min_pb']]
        
        filtered = filtered.head(limit)
        _result = _to_dict(filtered)
except Exception as e:
    _result = {"error": str(e), "function": "get_stock_screener"}
`,

    get_factor_exposure: `
# 因子暴露分析
try:
    symbols = kwargs.get('symbols', ['000001.XSHE'])
    factors = kwargs.get('factors', ['market_cap', 'pe_ratio', 'pb_ratio', 'roe'])
    date = kwargs.get('date', datetime.today().strftime('%Y-%m-%d'))
    
    # 标准化 symbol
    norm_symbols = [_normalize_symbol(s) for s in symbols]
    
    df = get_factor(norm_symbols, factors, start_date=date, end_date=date)
    if df is not None and not df.empty:
        _result = _to_dict(df)
    else:
        _result = {"data": [], "columns": [], "shape": [0, 0], "note": "No factor exposure data"}
except Exception as e:
    _result = {"error": str(e), "function": "get_factor_exposure"}
`,

    // ===== 期货增强 =====
    get_futures_continuation: `
# 期货连续合约 - 使用连续合约代码直接查询
try:
    underlying = kwargs.get('underlying', 'IF')  # 如 IF, IC, IH
    count = kwargs.get('count', 30)
    start_date = kwargs.get('start_date')
    
    if count and not start_date:
        dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
        dates = sorted(list(dates))[-count:]
        start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
        end_date = datetime.today().strftime('%Y-%m-%d')
    else:
        end_date = kwargs.get('end_date', datetime.today().strftime('%Y-%m-%d'))
    
    # RiceQuant 连续合约代码格式: IF88, IC88, IH88
    symbol = f'{underlying}88'
    
    df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS + ["open_interest"])
    if df is not None and not df.empty:
        _result = _to_dict(df)
    else:
        _result = {"data": [], "note": "No price data for continuation contract", "symbol": symbol}
except Exception as e:
    _result = {"error": str(e), "function": "get_futures_continuation"}
`,

    // ===== 期权增强 =====
    get_options_chain: `
# 期权链 - 获取某标的的所有期权合约
try:
    underlying = kwargs.get('underlying', '510050')  # 如 510050 (50ETF)
    option_type = kwargs.get('option_type', 'all')  # 'call', 'put', 'all'
    date = kwargs.get('date', datetime.today().strftime('%Y-%m-%d'))
    
    # 获取所有期权
    all_options = all_instruments(type='Option')
    
    # 筛选指定标的的期权
    underlying_pattern = str(underlying)
    filtered = all_options[all_options['underlying_symbol'] == underlying_pattern]
    
    if option_type != 'all':
        type_code = 'C' if option_type == 'call' else 'P'
        filtered = filtered[filtered['option_type'] == type_code]
    
    _result = _to_dict(filtered)
except Exception as e:
    _result = {"error": str(e), "function": "get_options_chain"}
`,

    // ===== Tick与快照 =====
    get_tick_data: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
count = kwargs.get('count')
if count and not start_date:
    dates = get_trading_dates((datetime.today()-timedelta(days=count*2)).strftime('%Y-%m-%d'), datetime.today().strftime('%Y-%m-%d'))
    dates = sorted(list(dates))[-count:]
    start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0],'strftime') else str(dates[0])[:10]
try:
    import rqdatac
    df = rqdatac.get_tick_price(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持Tick数据", "function": "get_tick_data"}
`,

    get_current_snapshot: `
symbols = kwargs.get('symbols', ['000001.XSHE'])
try:
    import rqdatac
    norm_symbols = [_normalize_symbol(s) for s in symbols]
    df = rqdatac.current_snapshot(norm_symbols)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持实时快照", "function": "get_current_snapshot"}
`,

    // ===== 换手率与停牌 =====
    get_turnover_rate: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_turnover_rate(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持换手率数据", "function": "get_turnover_rate"}
`,

    is_suspended: `
symbols = kwargs.get('symbols', ['000001.XSHE'])
date = kwargs.get('date')
try:
    import rqdatac
    norm_symbols = [_normalize_symbol(s) for s in symbols]
    result = rqdatac.is_suspended(norm_symbols, date)
    _result = {"data": result}
except: _result = {"error": "RiceQuant 不支持停牌查询", "function": "is_suspended"}
`,

    // ===== 股本与除权除息 =====
    get_shares: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_shares(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持股本数据", "function": "get_shares"}
`,

    get_share_transformation: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_share_transformation(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持股本变动", "function": "get_share_transformation"}
`,

    get_ex_factor: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_ex_factor(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持复权因子", "function": "get_ex_factor"}
`,

    // ===== ST信息与板块概念 =====
    get_st_info: `
symbols = kwargs.get('symbols')
date = kwargs.get('date')
try:
    import rqdatac
    if symbols:
        norm_symbols = [_normalize_symbol(s) for s in symbols]
        result = rqdatac.is_st_stock(norm_symbols, date)
    else:
        stocks = all_instruments(type='Stock')
        stock_ids = stocks['order_book_id'].tolist()
        result = rqdatac.is_st_stock(stock_ids, date)
    _result = {"data": result}
except: _result = {"error": "RiceQuant 不支持ST信息查询", "function": "get_st_info"}
`,

    get_stock_concept: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
try:
    import rqdatac
    concepts = rqdatac.get_instrument_industry(symbol)
    _result = {"data": concepts}
except: _result = {"error": "RiceQuant 不支持个股概念", "function": "get_stock_concept"}
`,

    get_sector_stocks: `
sector = kwargs.get('sector', kwargs.get('industry', ''))
date = kwargs.get('date')
try:
    import rqdatac
    industries = rqdatac.get_industry()
    if sector in industries:
        index_code = industries[sector]
        stocks = index_components(index_code, date)
        _result = {"data": stocks, "count": len(stocks)}
    else: _result = {"error": "Unknown sector", "function": "get_sector_stocks"}
except: _result = {"error": "RiceQuant 不支持板块成分股", "function": "get_sector_stocks"}
`,

    // ===== 融资标的 =====
    get_margin_stocks_list: `
date = kwargs.get('date')
try:
    import rqdatac
    stocks = rqdatac.get_margin_stocks(date=date)
    _result = {"data": stocks, "count": len(stocks)}
except: _result = {"error": "RiceQuant 不支持融资标的", "function": "get_margin_stocks_list"}
`,

    // ===== 宏观数据补充 =====
    get_reserve_ratio: `
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_reserve_rate(start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持存款准备金率", "function": "get_reserve_ratio"}
`,

    get_macro_factors: `
indicators = kwargs.get('indicators', ['cpi', 'ppi', 'gdp'])
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
results = {}
fm = {'cpi':'get_cpi','ppi':'get_ppi','gdp':'get_gdp','pmi':'get_pmi','m2':'get_money_supply','shibor':'get_interest_rate','reserve':'get_reserve_rate'}
for ind in indicators:
    fn = fm.get(ind)
    if fn:
        try:
            import rqdatac
            func = getattr(rqdatac, fn)
            result = func(start_date=start_date, end_date=end_date)
            results[ind] = _to_dict(result) if isinstance(result, pd.DataFrame) else {"data": result}
        except: results[ind] = {"error": "Failed"}
_result = results
`,

    // ===== 公司事件补充 =====
    get_private_placement: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_private_placement(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持定向增发", "function": "get_private_placement"}
`,

    get_allotment: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_allotment(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持配股数据", "function": "get_allotment"}
`,

    get_split: `
symbol = _normalize_symbol(kwargs.get('symbol', '000001.XSHE'))
start_date = kwargs.get('start_date'); end_date = kwargs.get('end_date')
try:
    import rqdatac
    df = rqdatac.get_split(symbol, start_date=start_date, end_date=end_date)
    _result = _to_dict(df)
except: _result = {"error": "RiceQuant 不支持拆股数据", "function": "get_split"}
`,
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

function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i++) {
        const current = argv[i];
        if (!current.startsWith('--')) continue;
        const key = current.slice(2);
        const next = argv[i + 1];
        if (!next || next.startsWith('--')) { args[key] = true; continue; }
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
        console.error('可用函数列表 (' + Object.keys(codeMap).length + ' 个):');
        const categories = {
            '行情': ['get_stock_daily','get_stock_daily_batch','get_stock_minute','get_call_auction','get_tick_data','get_current_snapshot'],
            '估值': ['get_valuation','get_valuation_batch','get_index_valuation'],
            '财务': ['get_financial','get_finance_indicators','get_dividend'],
            '指数与行业': ['get_index_daily','get_index_components','get_index_weights','get_industry_daily','get_industry_list','get_industry_classification','get_stock_industry','get_sector_stocks'],
            '宏观与情绪': ['get_bond_yield','get_market_spot','get_money_flow','get_north_money','get_north_money_holdings','get_analyst_forecast','get_shareholder_data','get_macro_indicator','get_margin_trading','get_reserve_ratio','get_macro_factors'],
            '辅助数据': ['get_trading_calendar','get_trade_days','get_all_securities','get_stock_info','get_ah_premium','get_previous_trading_date','get_next_trading_date'],
            '交易事件': ['get_dragon_tiger_list','get_dragon_tiger_summary','get_limit_up_pool','get_limit_down_pool','get_limit_stats','get_limit_list','get_block_deal','get_block_deal_summary'],
            '公司事件': ['get_equity_pledge','get_restricted_release','get_goodwill_data','get_repurchase_data','get_performance_forecast','get_performance_express','get_institutional_research','get_private_placement','get_allotment','get_split'],
            '板块与概念': ['get_concept_list','get_concept_constituents','get_st_stocks','get_name_history','get_stock_concept'],
            '基金与可转债': ['get_etf_list','get_etf_hist','get_fund_nav','get_convert_bond_list','get_convert_bond_hist','get_fund_portfolio','get_lof_list'],
            '宏观扩展': ['get_cpi_data','get_ppi_data','get_pmi_index','get_m2_supply','get_gdp','get_gold_price','get_crude_oil','get_shibor_rate','get_social_financing','get_foreign_trade','get_currency_exchange_rate','get_macro_series'],
            '股东深度': ['get_top_shareholders','get_top10_float_shareholders','get_institution_holdings','get_shareholder_changes'],
            '期货': ['get_futures_list','get_futures_daily','get_dominant_futures'],
            '期权': ['get_options_list','get_options_daily'],
            '技术指标': ['get_ma','get_macd','get_rsi','get_bollinger','get_kdj'],
            '基本面筛选': ['get_stock_screener','get_factor_exposure'],
            '期货增强': ['get_futures_continuation'],
            '期权增强': ['get_options_chain'],
            '股本与除权除息': ['get_shares','get_share_transformation','get_ex_factor'],
            '换手率与停牌': ['get_turnover_rate','is_suspended'],
            '融资标的': ['get_margin_stocks_list'],
        };
        for (const [cat, funcs] of Object.entries(categories)) {
            console.error(`  ${cat}:`);
            funcs.forEach(f => console.error(`    - ${f}`));
        }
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

    const args = parseArgs(argv.slice(2));

    // Determine notebook reuse options
    const notebookId = args['notebook-id'] || null;
    const createNew = notebookId ? false : true;
    const autoShutdown = args['no-shutdown'] ? false : true;

    const notebookUrl = process.env.RICEQUANT_NOTEBOOK_URL || getNotebookUrlFromSession(process.env.RICEQUANT_SESSION_FILE);

    try {
        const result = await runNotebookTest({
            sessionFile: process.env.RICEQUANT_SESSION_FILE,
            notebookUrl,
            cellSource: fullCode,
            timeoutMs: Number(args['timeout-ms'] || 120000),
            createNew,
            autoShutdown,
            notebookId,
        });

        if (createNew && result.notebookPath) {
            // Print notebook path for reuse in batch mode (use stdout so parent can capture)
            console.log(`NOTEBOOK_PATH:${result.notebookPath}`);
        }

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
