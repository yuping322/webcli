#!/usr/bin/env python
"""
RiceQuant 数据获取执行器

在 RiceQuant Notebook 环境中运行，通过传参执行不同的数据获取函数。
用于被 JS CLI 调用，返回 JSON 格式的原始数据。

使用 RiceQuant Notebook 内置 API + rqdatac SDK 实现尽可能多的数据接口。

Usage:
    python ricequant_data_executor.py '{"function": "get_stock_daily", "symbol": "000001.XSHE", "count": 30}'
"""

import json
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any

# 尝试导入 rqdatac（官方 SDK，在 Notebook 环境中可用）
try:
    import rqdatac
    _HAS_RQDATAC = True
except ImportError:
    _HAS_RQDATAC = False

# ============================================================================
# 辅助函数
# ============================================================================

_RICEQUANT_FIELDS = ["open", "close", "high", "low", "volume", "total_turnover"]


def _to_dict(df: pd.DataFrame) -> Dict:
    if df is None or df.empty:
        return {"data": [], "columns": [], "shape": [0, 0]}
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    elif isinstance(df.index, pd.DatetimeIndex):
        df = df.reset_index().rename(columns={'index': 'date'})
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    elif 'day' in df.columns:
        df = df.rename(columns={'day': 'date'})
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    return {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }


def _to_list(items) -> Dict:
    if items is None:
        return {"data": [], "count": 0}
    items = sorted(list(items))
    date_strs = []
    for d in items:
        if hasattr(d, 'strftime'):
            date_strs.append(d.strftime('%Y-%m-%d'))
        else:
            date_strs.append(str(d)[:10])
    return {"data": date_strs, "count": len(date_strs)}


def _normalize_symbol(symbol: str) -> str:
    if not symbol:
        return symbol
    symbol = str(symbol).strip()
    if '.' not in symbol:
        if symbol.startswith('6'):
            symbol = symbol + '.XSHG'
        elif symbol.startswith(('0', '3')):
            symbol = symbol + '.XSHE'
    return symbol


def _get_default_dates(count: int = 365):
    end = datetime.today().strftime('%Y-%m-%d')
    start = (datetime.today() - timedelta(days=count)).strftime('%Y-%m-%d')
    return start, end


# ============================================================================
# 第一类：行情数据
# ============================================================================

def get_stock_daily(symbol: str, start_date: str = None, end_date: str = None,
                    count: int = None, adjust: str = "qfq") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
        fq = fq_map.get(adjust, "pre")

        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]

        fields = _RICEQUANT_FIELDS.copy()
        if adjust == "none":
            fields += ["limit_up", "limit_down"]

        df = get_price(symbol, start_date, end_date, "1d", fields=fields, fq=fq)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_stock_daily"}


def get_stock_daily_batch(symbols: List[str], start_date: str = None,
                          end_date: str = None, count: int = None,
                          adjust: str = "qfq") -> Dict:
    results = {}
    for symbol in symbols:
        results[symbol] = get_stock_daily(symbol, start_date, end_date, count, adjust)
    return results


def get_stock_minute(symbol: str, start_date: str = None, end_date: str = None,
                     count: int = None, freq: str = "5min") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        unit_map = {"1min": "1m", "5min": "5m", "15min": "15m", "30min": "30m", "60min": "60m"}
        unit = unit_map.get(freq, "5m")

        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=7)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))
            start_date = dates[-1].strftime('%Y-%m-%d') if dates else datetime.today().strftime('%Y-%m-%d')

        df = get_price(symbol, start_date, end_date, unit,
                       fields=["open", "close", "high", "low", "volume", "total_turnover"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        if count and len(df) > count:
            df = df.tail(count)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_stock_minute"}


def get_call_auction(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC:
            df = rqdatac.get_price(symbol, start_date, end_date, "1m",
                                   fields=["open", "close", "high", "low", "volume", "total_turnover"])
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持集合竞价数据", "function": "get_call_auction"}
    except Exception as e:
        return {"error": str(e), "function": "get_call_auction"}


# ============================================================================
# 第二类：估值数据
# ============================================================================

def get_valuation(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        factors = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap"]
        df = get_factor([symbol], factors, start_date=start_date, end_date=end_date or start_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_valuation"}


def get_valuation_batch(symbols: List[str], start_date: str = None, end_date: str = None) -> Dict:
    results = {}
    for symbol in symbols:
        results[symbol] = get_valuation(symbol, start_date, end_date)
    return results


def get_index_valuation(index_symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_fundamentals') and hasattr(rqdatac, 'fundamentals'):
            from rqdatac.fundamentals import eod_derivative_indicator
            q = query(eod_derivative_indicator.pe_ratio,
                      eod_derivative_indicator.pb_ratio)
            df = rqdatac.get_fundamentals(q, end_date or start_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        try:
            from rqdatac.fundamentals import eod_derivative_indicator
            q = rqdatac.query(eod_derivative_indicator.pe_ratio,
                              eod_derivative_indicator.pb_ratio)
            df = rqdatac.get_fundamentals(q, end_date or start_date)
        except ImportError:
            from fundamentals import eod_derivative_indicator
            q = query(eod_derivative_indicator.pe_ratio,
                      eod_derivative_indicator.pb_ratio)
            df = get_fundamentals(q, end_date or start_date)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_valuation"}


# ============================================================================
# 第三类：财务数据
# ============================================================================

def get_financial(symbol: str, table: str = "income", period: str = "quarterly") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        try:
            from rqdatac import fundamentals
        except ImportError:
            import fundamentals

        if table == "income":
            from rqdatac.fundamentals import income_statement
            q = query(income_statement)
        elif table == "balance":
            from rqdatac.fundamentals import balance_sheet
            q = query(balance_sheet)
        elif table == "cashflow":
            from rqdatac.fundamentals import cash_flow_statement
            q = query(cash_flow_statement)
        else:
            return {"error": f"Unknown table type: {table}", "function": "get_financial"}

        df = get_fundamentals(q.filter(fundamentals.stockcode == symbol), period=period)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_financial"}


def get_finance_indicators(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        try:
            from rqdatac.fundamentals import financial_indicator
        except ImportError:
            from rqdatac.fundamentals import financial_indicator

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
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_finance_indicators"}


def get_dividend(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_dividend'):
            df = rqdatac.get_dividend(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持分红送转数据", "function": "get_dividend"}
    except Exception as e:
        return {"error": str(e), "function": "get_dividend"}


# ============================================================================
# 第四类：指数与行业
# ============================================================================

def get_index_daily(symbol: str, start_date: str = None, end_date: str = None,
                    count: int = None) -> Dict:
    try:
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]

        df = get_price(symbol, start_date, end_date, "1d",
                       fields=_RICEQUANT_FIELDS)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_daily"}


def get_index_components(index_symbol: str, date: str = None) -> Dict:
    try:
        stocks = index_components(index_symbol, date)
        return {"data": stocks, "count": len(stocks)}
    except Exception as e:
        return {"error": str(e), "function": "get_index_components"}


def get_index_weights(index_symbol: str, date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'index_weights'):
            df = rqdatac.index_weights(index_symbol, date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持指数权重", "function": "get_index_weights"}
    except Exception as e:
        return {"error": str(e), "function": "get_index_weights"}


def get_industry_list(level: str = "sw_l1") -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_industry'):
            industries = rqdatac.get_industry()
            if industries:
                return {"data": list(industries.keys()), "count": len(industries)}
        return {"error": "RiceQuant 不支持行业列表", "function": "get_industry_list"}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_list"}


def get_industry_classification(symbols: List[str], level: str = "sw_l1") -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_instrument_industry'):
            results = []
            for sym in symbols:
                sym_norm = _normalize_symbol(sym)
                industry = rqdatac.get_instrument_industry(sym_norm)
                if industry:
                    results.append({
                        'symbol': sym,
                        'industry': list(industry.values())[0] if isinstance(industry, dict) else str(industry),
                        'industry_code': list(industry.keys())[0] if isinstance(industry, dict) else None
                    })
            return {"data": results, "count": len(results)}
        return {"error": "RiceQuant 不支持行业分类", "function": "get_industry_classification"}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_classification"}


def get_stock_industry(symbol: str) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_instrument_industry'):
            industry = rqdatac.get_instrument_industry(symbol)
            return {"data": industry}
        return {"error": "RiceQuant 不支持个股行业信息", "function": "get_stock_industry"}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_industry"}


def get_industry_daily(industry_name: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_industry'):
            industries = rqdatac.get_industry()
            if industry_name in industries:
                index_code = industries[industry_name]
                return get_index_daily(symbol=index_code, start_date=start_date, end_date=end_date)
        return {"error": "RiceQuant 不支持行业指数日线", "function": "get_industry_daily"}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_daily"}


# ============================================================================
# 第五类：宏观与情绪
# ============================================================================

def get_market_spot(date: str = None) -> Dict:
    try:
        df = all_instruments(type='Stock')
        stock_list = df['order_book_id'].head(100).tolist()
        prices = get_price(stock_list, date, date, "1d",
                          fields=["close", "volume", "total_turnover", "turnover_rate"])
        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df_out = prices.copy()
        if 'order_book_id' in df_out.columns:
            df_out = df_out.rename(columns={'order_book_id': 'symbol'})
        elif 'code' in df_out.columns:
            df_out = df_out.rename(columns={'code': 'symbol'})
        return _to_dict(df_out)
    except Exception as e:
        return {"error": str(e), "function": "get_market_spot"}


def get_bond_yield(date: str = None) -> Dict:
    try:
        df = get_yield_curve(date)
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"error": "RiceQuant 不支持国债收益率", "function": "get_bond_yield"}
    except Exception as e:
        return {"error": str(e), "function": "get_bond_yield"}


def get_money_flow(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持资金流向", "function": "get_money_flow"}


def get_north_money(start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_stock_connect'):
            df = rqdatac.get_stock_connect(start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持北向资金", "function": "get_north_money"}
    except Exception as e:
        return {"error": str(e), "function": "get_north_money"}


def get_north_money_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_stock_connect'):
            df = rqdatac.get_stock_connect(order_book_ids=symbol,
                                           start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}
    except Exception as e:
        return {"error": str(e), "function": "get_north_money_holdings"}


def get_margin_trading(start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_margin_stocks'):
            stocks = rqdatac.get_margin_stocks(date=start_date or end_date)
            if stocks:
                return {"data": stocks, "count": len(stocks)}
        return {"error": "RiceQuant 不支持融资融券", "function": "get_margin_trading"}
    except Exception as e:
        return {"error": str(e), "function": "get_margin_trading"}


def get_macro_indicator(indicator_type: str, start_date: str = None, end_date: str = None) -> Dict:
    func_map = {
        'cpi': 'get_cpi', 'ppi': 'get_ppi', 'gdp': 'get_gdp',
        'pmi': 'get_pmi', 'm2': 'get_money_supply',
        'shibor': 'get_interest_rate', 'reserve': 'get_reserve_rate',
    }
    rq_func_name = func_map.get(indicator_type)
    if _HAS_RQDATAC and rq_func_name and hasattr(rqdatac, rq_func_name):
        func = getattr(rqdatac, rq_func_name)
        try:
            result = func(start_date=start_date, end_date=end_date)
            if result is not None:
                if isinstance(result, pd.DataFrame):
                    return _to_dict(result)
                return {"data": result}
        except Exception:
            pass
    return {"error": "RiceQuant 不支持该宏观指标", "function": "get_macro_indicator"}


def get_analyst_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC:
            factors = ["profit_fcst", "target_price"]
            df = rqdatac.get_factor([symbol], factors, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持分析师预测", "function": "get_analyst_forecast"}
    except Exception as e:
        return {"error": str(e), "function": "get_analyst_forecast"}


def get_shareholder_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持股东人数数据", "function": "get_shareholder_data"}


# ============================================================================
# 第六类：辅助数据
# ============================================================================

def get_trading_calendar(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
        if count and not start_date:
            end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
            start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d')
            dates = get_trading_dates(start_dt, end_dt)
            dates = sorted(list(dates))[-count:]
        else:
            start_dt = start_date or (datetime.today() - timedelta(days=365)).strftime('%Y-%m-%d')
            end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
            dates = get_trading_dates(start_dt, end_dt)
            dates = sorted(list(dates))
        return _to_list(dates)
    except Exception as e:
        return {"error": str(e), "function": "get_trading_calendar"}


def get_trade_days(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
        if not start_date and not end_date:
            end_dt = datetime.today().strftime('%Y-%m-%d')
            start_dt = (datetime.today() - timedelta(days=365)).strftime('%Y-%m-%d')
        elif not start_date:
            end_dt = end_date
            start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=365)).strftime('%Y-%m-%d')
        elif not end_date:
            start_dt = start_date
            end_dt = datetime.today().strftime('%Y-%m-%d')
        else:
            start_dt, end_dt = start_date, end_date

        dates = get_trading_dates(start_dt, end_dt)
        dates = sorted(list(dates))
        if count:
            dates = dates[-count:]
        return _to_list(dates)
    except Exception as e:
        return {"error": str(e), "function": "get_trade_days"}


def get_stock_info(symbol: str) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        try:
            df = instruments([symbol])
            if df is not None and not df.empty:
                info = df.iloc[0].to_dict()
                for k, v in info.items():
                    if isinstance(v, (datetime, pd.Timestamp)):
                        info[k] = v.strftime('%Y-%m-%d')
                return {"data": info}
        except Exception:
            pass
        all_stocks = all_instruments(type='Stock')
        match = all_stocks[all_stocks['order_book_id'] == symbol]
        if not match.empty:
            info = match.iloc[0].to_dict()
            for k, v in info.items():
                if isinstance(v, (datetime, pd.Timestamp)):
                    info[k] = v.strftime('%Y-%m-%d')
            return {"data": info}
        return {"error": f"Stock not found: {symbol}", "function": "get_stock_info"}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_info"}


def get_all_securities(types: List[str] = None, date: str = None) -> Dict:
    try:
        type_map = {
            'stock': 'Stock', 'etf': 'ETF', 'index': 'Index',
            'convertible_bond': 'ConvertibleBond', 'fund': 'Fund',
            'future': 'Future', 'option': 'Option'
        }
        if types and len(types) == 1:
            rq_type = type_map.get(types[0], types[0])
            df = all_instruments(type=rq_type)
        else:
            df = all_instruments()
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_all_securities"}


def get_ah_premium(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持AH股溢价", "function": "get_ah_premium"}


# ============================================================================
# 第七类：交易事件
# ============================================================================

def get_dragon_tiger_list(date: str) -> Dict:
    return {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_list"}


def get_dragon_tiger_summary(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_summary"}


def _calc_limit_pool(date: str, direction: str = "up") -> Dict:
    try:
        from rqdatac import all_instruments
        stocks = all_instruments(type='Stock')
        stock_list = stocks['order_book_id'].head(500).tolist()
        prices = get_price(stock_list, date, date, "1d",
                          fields=["close", "high_limit", "low_limit"])
        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        if direction == "up":
            limit_stocks = prices[prices["close"] >= prices["high_limit"] * 0.999]
        else:
            limit_stocks = prices[prices["close"] <= prices["low_limit"] * 1.001]
        return _to_dict(limit_stocks)
    except Exception as e:
        return {"error": str(e), "function": f"get_limit_{direction}_pool"}


def get_limit_up_pool(date: str) -> Dict:
    return _calc_limit_pool(date, "up")


def get_limit_down_pool(date: str) -> Dict:
    return _calc_limit_pool(date, "down")


def get_limit_stats(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持涨跌停统计", "function": "get_limit_stats"}


def get_limit_list(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        start_dt = start_date or (datetime.today() - timedelta(days=365)).strftime('%Y-%m-%d')
        end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
        df = get_price(symbol, start_dt, end_dt, "1d",
                      fields=["close", "high_limit", "low_limit"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df_up = df[df["close"] >= df["high_limit"] * 0.999].copy()
        df_up["limit_type"] = "涨停"
        df_down = df[df["close"] <= df["low_limit"] * 1.001].copy()
        df_down["limit_type"] = "跌停"
        result = pd.concat([df_up, df_down]).sort_index()
        if result.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(result)
    except Exception as e:
        return {"error": str(e), "function": "get_limit_list"}


def get_block_deal(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持大宗交易", "function": "get_block_deal"}


def get_block_deal_summary(date: str) -> Dict:
    return {"error": "RiceQuant 不支持大宗交易汇总", "function": "get_block_deal_summary"}


# ============================================================================
# 第八类：公司事件
# ============================================================================

def get_performance_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'performance_forecast'):
            df = rqdatac.performance_forecast(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持业绩预告", "function": "get_performance_forecast"}
    except Exception as e:
        return {"error": str(e), "function": "get_performance_forecast"}


def get_performance_express(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'current_performance'):
            df = rqdatac.current_performance(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持业绩快报", "function": "get_performance_express"}
    except Exception as e:
        return {"error": str(e), "function": "get_performance_express"}


def get_equity_pledge(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持股权质押", "function": "get_equity_pledge"}


def get_restricted_release(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持限售解禁", "function": "get_restricted_release"}


def get_goodwill_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持商誉数据", "function": "get_goodwill_data"}


def get_repurchase_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持回购数据", "function": "get_repurchase_data"}


def get_institutional_research(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持机构调研", "function": "get_institutional_research"}


# ============================================================================
# 第九类：板块与概念
# ============================================================================

def get_concept_list() -> Dict:
    return {"error": "RiceQuant 不支持概念板块列表", "function": "get_concept_list"}


def get_concept_constituents(concept_code: str) -> Dict:
    return {"error": "RiceQuant 不支持概念板块成分股", "function": "get_concept_constituents"}


def get_st_stocks() -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'is_st_stock'):
            stocks = all_instruments(type='Stock')
            stock_ids = stocks['order_book_id'].tolist()
            st_flags = rqdatac.is_st_stock(stock_ids)
            st_list = [sid for sid, flag in zip(stock_ids, st_flags) if flag]
            return {"data": st_list, "count": len(st_list)}
        all_stocks = all_instruments(type='Stock')
        st_stocks = all_stocks[all_stocks['symbol'].str.contains('ST|\\*ST', na=False)]
        result = st_stocks['order_book_id'].tolist()
        return {"data": result, "count": len(result)}
    except Exception as e:
        return {"error": str(e), "function": "get_st_stocks"}


def get_name_history(symbol: str) -> Dict:
    return {"error": "RiceQuant 不支持股票更名历史", "function": "get_name_history"}


# ============================================================================
# 第十类：基金与可转债
# ============================================================================

def get_etf_list() -> Dict:
    try:
        df = all_instruments(type='ETF')
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_etf_list"}


def get_etf_hist(symbol: str, start_date: str = None, end_date: str = None,
                 count: int = None) -> Dict:
    try:
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d')

        df = get_price(symbol, start_date, end_date, "1d",
                      fields=_RICEQUANT_FIELDS)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_etf_hist"}


def get_fund_nav(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        df = get_price(symbol, start_date, end_date, "1d",
                      fields=["close", "total_turnover"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_fund_nav"}


def get_convert_bond_list() -> Dict:
    try:
        df = all_instruments(type='ConvertibleBond')
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_convert_bond_list"}


def get_convert_bond_hist(symbol: str, start_date: str = None, end_date: str = None,
                          count: int = None) -> Dict:
    try:
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d')

        df = get_price(symbol, start_date, end_date, "1d",
                      fields=_RICEQUANT_FIELDS)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_convert_bond_hist"}


def get_fund_portfolio(fund_code: str) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_holdings'):
            df = rqdatac.get_holdings(fund_code)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持基金持仓", "function": "get_fund_portfolio"}
    except Exception as e:
        return {"error": str(e), "function": "get_fund_portfolio"}


def get_lof_list() -> Dict:
    try:
        df = all_instruments(type='Fund')
        if df is not None and not df.empty:
            if 'symbol' in df.columns:
                lof = df[df['symbol'].str.contains('LOF', na=False)]
            else:
                lof = df[df.index.str.contains('LOF|lof', na=False)]
            if not lof.empty:
                return _to_dict(lof)
        return {"error": "RiceQuant 不支持LOF列表", "function": "get_lof_list"}
    except Exception as e:
        return {"error": str(e), "function": "get_lof_list"}


# ============================================================================
# 第十一类：宏观扩展
# ============================================================================

def _rqdatac_macro(func_name: str, label: str, start_date: str = None, end_date: str = None) -> Dict:
    if _HAS_RQDATAC and hasattr(rqdatac, func_name):
        try:
            func = getattr(rqdatac, func_name)
            result = func(start_date=start_date, end_date=end_date)
            if isinstance(result, pd.DataFrame):
                return _to_dict(result)
            return {"data": result}
        except Exception as e:
            pass
    return {"error": f"RiceQuant 不支持{label}", "function": func_name}


def get_cpi_data(start_date: str = None, end_date: str = None) -> Dict:
    return _rqdatac_macro('get_cpi', 'CPI数据', start_date, end_date)


def get_ppi_data(start_date: str = None, end_date: str = None) -> Dict:
    return _rqdatac_macro('get_ppi', 'PPI数据', start_date, end_date)


def get_pmi_index(start_date: str = None, end_date: str = None) -> Dict:
    return _rqdatac_macro('get_pmi', 'PMI指数', start_date, end_date)


def get_m2_supply(start_date: str = None, end_date: str = None) -> Dict:
    return _rqdatac_macro('get_money_supply', 'M2货币供应量', start_date, end_date)


def get_gdp(start_date: str = None, end_date: str = None) -> Dict:
    return _rqdatac_macro('get_gdp', 'GDP数据', start_date, end_date)


def get_gold_price(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持黄金价格", "function": "get_gold_price"}


def get_crude_oil(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持原油价格", "function": "get_crude_oil"}


def get_shibor_rate(start_date: str = None, end_date: str = None) -> Dict:
    return _rqdatac_macro('get_interest_rate', 'Shibor利率', start_date, end_date)


def get_social_financing(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持社会融资规模", "function": "get_social_financing"}


def get_foreign_trade(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持外贸数据", "function": "get_foreign_trade"}


def get_currency_exchange_rate(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持汇率数据", "function": "get_currency_exchange_rate"}


def get_macro_series(indicators: List[str], start_date: str = None, end_date: str = None) -> Dict:
    results = {}
    for ind in indicators:
        results[ind] = get_macro_indicator(ind, start_date, end_date)
    return results


# ============================================================================
# 第十二类：股东深度
# ============================================================================

def get_top_shareholders(symbol: str, top: int = 10) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_main_shareholder'):
            df = rqdatac.get_main_shareholder(symbol, top=top)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持前十大股东", "function": "get_top_shareholders"}
    except Exception as e:
        return {"error": str(e), "function": "get_top_shareholders"}


def get_top10_float_shareholders(symbol: str, top: int = 10) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_main_shareholder'):
            df = rqdatac.get_main_shareholder(symbol, top=top)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持前十大流通股东", "function": "get_top10_float_shareholders"}
    except Exception as e:
        return {"error": str(e), "function": "get_top10_float_shareholders"}


def get_institution_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持机构持仓", "function": "get_institution_holdings"}


def get_shareholder_changes(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持股东增减持", "function": "get_shareholder_changes"}


# ============================================================================
# 期货数据（扩展）
# ============================================================================

def get_futures_list() -> Dict:
    try:
        df = all_instruments(type='Future')
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_futures_list"}


def get_futures_daily(symbol: str, start_date: str = None, end_date: str = None,
                      count: int = None) -> Dict:
    try:
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d')

        fields = _RICEQUANT_FIELDS + ["open_interest", "settlement", "prev_settlement"]
        df = get_price(symbol, start_date, end_date, "1d", fields=fields)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_futures_daily"}


def get_dominant_futures(underlying: str) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'dominant_futures'):
            result = rqdatac.dominant_futures(underlying)
            return {"data": result}
        return {"error": "RiceQuant 不支持主力合约查询", "function": "get_dominant_futures"}
    except Exception as e:
        return {"error": str(e), "function": "get_dominant_futures"}


# ============================================================================
# 期权数据（扩展）
# ============================================================================

def get_options_list() -> Dict:
    try:
        df = all_instruments(type='Option')
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_options_list"}


def get_options_daily(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        fields = _RICEQUANT_FIELDS + ["open_interest", "settlement", "prev_settlement"]
        df = get_price(symbol, start_date, end_date, "1d", fields=fields)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_options_daily"}


# ============================================================================
# 通用工具函数
# ============================================================================

def get_previous_trading_date(date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_previous_trading_date'):
            result = rqdatac.get_previous_trading_date(date)
            return {"data": str(result)[:10]}
        return {"error": "RiceQuant 不支持前一交易日查询", "function": "get_previous_trading_date"}
    except Exception as e:
        return {"error": str(e), "function": "get_previous_trading_date"}


def get_next_trading_date(date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_next_trading_date'):
            result = rqdatac.get_next_trading_date(date)
            return {"data": str(result)[:10]}
        return {"error": "RiceQuant 不支持下一交易日查询", "function": "get_next_trading_date"}
    except Exception as e:
        return {"error": str(e), "function": "get_next_trading_date"}


# ============================================================================
# 主入口
# ============================================================================

FUNCTION_MAP = {
    # 行情数据 (8)
    "get_stock_daily": get_stock_daily,
    "get_stock_daily_batch": get_stock_daily_batch,
    "get_stock_minute": get_stock_minute,
    "get_call_auction": get_call_auction,
    # 估值数据 (3)
    "get_valuation": get_valuation,
    "get_valuation_batch": get_valuation_batch,
    "get_index_valuation": get_index_valuation,
    # 财务数据 (4)
    "get_financial": get_financial,
    "get_finance_indicators": get_finance_indicators,
    "get_dividend": get_dividend,
    # 指数与行业 (8)
    "get_index_daily": get_index_daily,
    "get_index_components": get_index_components,
    "get_index_weights": get_index_weights,
    "get_industry_daily": get_industry_daily,
    "get_industry_list": get_industry_list,
    "get_industry_classification": get_industry_classification,
    "get_stock_industry": get_stock_industry,
    # 宏观与情绪 (9)
    "get_bond_yield": get_bond_yield,
    "get_market_spot": get_market_spot,
    "get_money_flow": get_money_flow,
    "get_north_money": get_north_money,
    "get_north_money_holdings": get_north_money_holdings,
    "get_analyst_forecast": get_analyst_forecast,
    "get_shareholder_data": get_shareholder_data,
    "get_macro_indicator": get_macro_indicator,
    "get_margin_trading": get_margin_trading,
    # 辅助数据 (7)
    "get_trading_calendar": get_trading_calendar,
    "get_trade_days": get_trade_days,
    "get_all_securities": get_all_securities,
    "get_stock_info": get_stock_info,
    "get_ah_premium": get_ah_premium,
    "get_previous_trading_date": get_previous_trading_date,
    "get_next_trading_date": get_next_trading_date,
    # 交易事件 (8)
    "get_dragon_tiger_list": get_dragon_tiger_list,
    "get_dragon_tiger_summary": get_dragon_tiger_summary,
    "get_limit_up_pool": get_limit_up_pool,
    "get_limit_down_pool": get_limit_down_pool,
    "get_limit_stats": get_limit_stats,
    "get_limit_list": get_limit_list,
    "get_block_deal": get_block_deal,
    "get_block_deal_summary": get_block_deal_summary,
    # 公司事件 (7)
    "get_equity_pledge": get_equity_pledge,
    "get_restricted_release": get_restricted_release,
    "get_goodwill_data": get_goodwill_data,
    "get_repurchase_data": get_repurchase_data,
    "get_performance_forecast": get_performance_forecast,
    "get_performance_express": get_performance_express,
    "get_institutional_research": get_institutional_research,
    # 板块与概念 (4)
    "get_concept_list": get_concept_list,
    "get_concept_constituents": get_concept_constituents,
    "get_st_stocks": get_st_stocks,
    "get_name_history": get_name_history,
    # 基金与可转债 (7)
    "get_etf_list": get_etf_list,
    "get_etf_hist": get_etf_hist,
    "get_fund_nav": get_fund_nav,
    "get_convert_bond_list": get_convert_bond_list,
    "get_convert_bond_hist": get_convert_bond_hist,
    "get_fund_portfolio": get_fund_portfolio,
    "get_lof_list": get_lof_list,
    # 宏观扩展 (11)
    "get_cpi_data": get_cpi_data,
    "get_ppi_data": get_ppi_data,
    "get_pmi_index": get_pmi_index,
    "get_m2_supply": get_m2_supply,
    "get_gdp": get_gdp,
    "get_gold_price": get_gold_price,
    "get_crude_oil": get_crude_oil,
    "get_shibor_rate": get_shibor_rate,
    "get_social_financing": get_social_financing,
    "get_foreign_trade": get_foreign_trade,
    "get_currency_exchange_rate": get_currency_exchange_rate,
    "get_macro_series": get_macro_series,
    # 股东深度 (4)
    "get_top_shareholders": get_top_shareholders,
    "get_top10_float_shareholders": get_top10_float_shareholders,
    "get_institution_holdings": get_institution_holdings,
    "get_shareholder_changes": get_shareholder_changes,
    # 期货 (3)
    "get_futures_list": get_futures_list,
    "get_futures_daily": get_futures_daily,
    "get_dominant_futures": get_dominant_futures,
    # 期权 (2)
    "get_options_list": get_options_list,
    "get_options_daily": get_options_daily,
}


def main(**kwargs):
    function_name = kwargs.pop('function', None)
    if not function_name:
        return {"error": "function name is required"}

    func = FUNCTION_MAP.get(function_name)
    if not func:
        return {"error": f"Unknown function: {function_name}", "available_functions": list(FUNCTION_MAP.keys())}

    try:
        result = func(**kwargs)
        return result
    except Exception as e:
        return {"error": str(e), "function": function_name}


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        try:
            args = json.loads(sys.argv[1])
        except json.JSONDecodeError:
            args = {"function": sys.argv[1]}
            for arg in sys.argv[2:]:
                if '=' in arg:
                    k, v = arg.split('=', 1)
                    args[k] = v
    else:
        args = {}

    result = main(**args)
    print(json.dumps(result, ensure_ascii=False, default=str))
