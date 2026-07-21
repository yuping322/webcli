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
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_open_auction_info'):
            df = rqdatac.get_open_auction_info(symbol, start_date=start_date, end_date=end_date)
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
        # Primary: try rqdatac fundamentals if available
        if _HAS_RQDATAC:
            try:
                from rqdatac.fundamentals import eod_derivative_indicator
                q = query(eod_derivative_indicator.pe_ratio,
                          eod_derivative_indicator.pb_ratio)
                df = rqdatac.get_fundamentals(q, end_date or start_date)
                if df is not None and not df.empty:
                    return _to_dict(df)
            except (ImportError, NameError, Exception):
                pass
        # Fallback: use get_factor for common valuation metrics
        factors = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap"]
        df = get_factor([index_symbol], factors, start_date=start_date, end_date=end_date or start_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "No valuation data via get_factor fallback"}
        return _to_dict(df)
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_index_valuation"}


# ============================================================================
# 第三类：财务数据
# ============================================================================

def get_financial(symbol: str, table: str = "income", period: str = "quarterly") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        # Primary: try rqdatac fundamentals if available
        try:
            from rqdatac import fundamentals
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
            if df is not None and not df.empty:
                return _to_dict(df)
        except (ImportError, NameError, Exception):
            pass
        # Fallback: use get_factor with financial factors
        factor_map = {
            'income': ['net_profit', 'total_operating_revenue', 'operating_profit', 'total_profit'],
            'balance': ['total_assets', 'total_liabilities', 'equity'],
            'cashflow': ['net_cash_flow', 'net_operate_cash_flow', 'net_invest_cash_flow']
        }
        factors = factor_map.get(table, ['net_profit', 'total_assets'])
        start_date = (datetime.today() - timedelta(days=365)).strftime('%Y-%m-%d')
        end_date = datetime.today().strftime('%Y-%m-%d')
        df = get_factor([symbol], factors, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0], "note": f"No financial data via get_factor fallback for table={table}"}
        return _to_dict(df)
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_financial"}


def get_finance_indicators(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        # Try rqdatac.fundamentals first, fallback to get_factor
        try:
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
            if df is not None and not df.empty:
                return _to_dict(df)
        except (ImportError, NameError, Exception):
            pass
        # Fallback: use get_factor with common financial factors
        factors = [
            'roe', 'roa', 'gross_profit_margin', 'net_profit_margin',
            'debt_to_asset', 'current_ratio', 'quick_ratio',
            'asset_turnover', 'inventory_turnover', 'receivables_turnover'
        ]
        df = get_factor([symbol], factors, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "No financial indicator data via get_factor fallback"}
        return _to_dict(df)
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_finance_indicators"}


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


def get_money_flow(symbol: str, start_date: str = None, end_date: str = None, frequency: str = "1d") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_capital_flow'):
            df = rqdatac.get_capital_flow(symbol, start_date=start_date, end_date=end_date, frequency=frequency)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持资金流向", "function": "get_money_flow"}
    except Exception as e:
        return {"error": str(e), "function": "get_money_flow"}


def get_north_money(symbols = None, start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_stock_connect'):
            if symbols is None:
                symbols = 'shanghai_connect'
            if isinstance(symbols, str):
                symbols = [symbols]
            df = rqdatac.get_stock_connect(symbols, start_date=start_date, end_date=end_date, expect_df=True)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持北向资金", "function": "get_north_money"}
    except Exception as e:
        return {"error": str(e), "function": "get_north_money"}


def get_north_money_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_stock_connect'):
            df = rqdatac.get_stock_connect(symbol, start_date=start_date, end_date=end_date, expect_df=True)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}
    except Exception as e:
        return {"error": str(e), "function": "get_north_money_holdings"}


def get_margin_trading(symbol: str = None, start_date: str = None, end_date: str = None, fields: List[str] = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_securities_margin'):
            df = rqdatac.get_securities_margin(symbol, start_date=start_date, end_date=end_date, fields=fields, expect_df=True)
            if df is not None and not df.empty:
                return _to_dict(df)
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
        errors = []
        # Try with parameters first
        try:
            result = func(start_date=start_date, end_date=end_date)
            if result is not None:
                if isinstance(result, pd.DataFrame):
                    return _to_dict(result)
                if isinstance(result, str) and result.lower() in ['failed', 'error']:
                    errors.append(f"With params returned: {result}")
                else:
                    return {"data": result}
        except Exception as e:
            errors.append(f"With params: {str(e)}")
        # Try without parameters as fallback
        try:
            result = func()
            if result is not None:
                if isinstance(result, pd.DataFrame):
                    return _to_dict(result)
                if isinstance(result, str) and result.lower() in ['failed', 'error']:
                    errors.append(f"Without params returned: {result}")
                else:
                    return {"data": result}
        except Exception as e:
            errors.append(f"Without params: {str(e)}")
        return {"error": "RiceQuant 宏观指标查询失败", "details": "; ".join(errors), "function": "get_macro_indicator"}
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
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_holder_number'):
            df = rqdatac.get_holder_number(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持股东人数数据", "function": "get_shareholder_data"}
    except Exception as e:
        return {"error": str(e), "function": "get_shareholder_data"}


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

def get_dragon_tiger_list(date: str, types: List[str] = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_abnormal_stocks'):
            df = rqdatac.get_abnormal_stocks(date, date, types=types)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_list"}
    except Exception as e:
        return {"error": str(e), "function": "get_dragon_tiger_list"}


def get_dragon_tiger_summary(symbol: str, start_date: str = None, end_date: str = None, sides: List[str] = None, types: List[str] = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_abnormal_stocks_detail'):
            df = rqdatac.get_abnormal_stocks_detail(symbol, start_date=start_date, end_date=end_date, sides=sides, types=types)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_summary"}
    except Exception as e:
        return {"error": str(e), "function": "get_dragon_tiger_summary"}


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
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_block_trade'):
            df = rqdatac.get_block_trade(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持大宗交易", "function": "get_block_deal"}
    except Exception as e:
        return {"error": str(e), "function": "get_block_deal"}


def get_block_deal_summary(date: str = None, start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_block_trade'):
            df = rqdatac.get_block_trade(start_date=start_date or date, end_date=end_date or date)
            if df is not None and not df.empty:
                summary = df.groupby('symbol').agg({
                    'volume': 'sum',
                    'total_turnover': 'sum',
                    'price': 'mean'
                }).reset_index()
                return _to_dict(summary)
        return {"error": "RiceQuant 不支持大宗交易汇总", "function": "get_block_deal_summary"}
    except Exception as e:
        return {"error": str(e), "function": "get_block_deal_summary"}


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
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_pledge'):
            df = rqdatac.get_pledge(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持股权质押", "function": "get_equity_pledge"}
    except Exception as e:
        return {"error": str(e), "function": "get_equity_pledge"}


def get_restricted_release(symbol: str = None, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol) if symbol else None
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_restricted_shares'):
            df = rqdatac.get_restricted_shares(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持限售解禁", "function": "get_restricted_release"}
    except Exception as e:
        return {"error": str(e), "function": "get_restricted_release"}


def get_goodwill_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_goodwill'):
            df = rqdatac.get_goodwill(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持商誉数据", "function": "get_goodwill_data"}
    except Exception as e:
        return {"error": str(e), "function": "get_goodwill_data"}


def get_repurchase_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_buy_back'):
            df = rqdatac.get_buy_back(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持回购数据", "function": "get_repurchase_data"}
    except Exception as e:
        return {"error": str(e), "function": "get_repurchase_data"}


def get_institutional_research(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_investor_ra'):
            df = rqdatac.get_investor_ra(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持机构调研", "function": "get_institutional_research"}
    except Exception as e:
        return {"error": str(e), "function": "get_institutional_research"}


# ============================================================================
# 第九类：板块与概念
# ============================================================================

def get_concept_list() -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_concept_list'):
            concepts = rqdatac.get_concept_list()
            if concepts:
                return {"data": concepts, "count": len(concepts)}
        return {"error": "RiceQuant 不支持概念板块列表", "function": "get_concept_list"}
    except Exception as e:
        return {"error": str(e), "function": "get_concept_list"}


def get_concept_constituents(concept_code: str) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_concept'):
            stocks = rqdatac.get_concept(concept_code)
            if stocks:
                return {"data": stocks, "count": len(stocks)}
        return {"error": "RiceQuant 不支持概念板块成分股", "function": "get_concept_constituents"}
    except Exception as e:
        return {"error": str(e), "function": "get_concept_constituents"}


def get_st_stocks() -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'is_st_stock'):
            stocks = all_instruments(type='Stock')
            stock_ids = stocks['order_book_id'].tolist()
            st_flags = rqdatac.is_st_stock(stock_ids)
            # Handle st_flags as list, Series, or dict
            if hasattr(st_flags, 'tolist'):
                st_flags = st_flags.tolist()
            elif isinstance(st_flags, dict):
                st_flags = list(st_flags.values())
            if isinstance(st_flags, list) and len(st_flags) == len(stock_ids):
                st_list = [sid for sid, flag in zip(stock_ids, st_flags) if flag]
                return {"data": st_list, "count": len(st_list)}
        # Fallback: name-based matching
        all_stocks = all_instruments(type='Stock')
        st_stocks = all_stocks[all_stocks['symbol'].str.contains(r'ST|\*ST', na=False, regex=True)]
        result = st_stocks['order_book_id'].tolist()
        return {"data": result, "count": len(result)}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_st_stocks"}


def get_name_history(symbol: str) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_name_change'):
            df = rqdatac.get_name_change(symbol)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持股票更名历史", "function": "get_name_history"}
    except Exception as e:
        return {"error": str(e), "function": "get_name_history"}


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
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_institutional_holding'):
            df = rqdatac.get_institutional_holding(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持机构持仓", "function": "get_institution_holdings"}
    except Exception as e:
        return {"error": str(e), "function": "get_institution_holdings"}


def get_shareholder_changes(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_leader_shares_change'):
            df = rqdatac.get_leader_shares_change(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持股东增减持", "function": "get_shareholder_changes"}
    except Exception as e:
        return {"error": str(e), "function": "get_shareholder_changes"}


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
# 新增函数：Tick与快照
# ============================================================================

def get_tick_data(symbol: str, start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_tick_price'):
            if count and not start_date:
                dates = get_trading_dates(
                    (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                    datetime.today().strftime('%Y-%m-%d')
                )
                dates = sorted(list(dates))[-count:]
                start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
            df = rqdatac.get_tick_price(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持Tick数据", "function": "get_tick_data"}
    except Exception as e:
        return {"error": str(e), "function": "get_tick_data"}


def get_current_snapshot(symbols: List[str]) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'current_snapshot'):
            norm_symbols = [_normalize_symbol(s) for s in symbols]
            df = rqdatac.current_snapshot(norm_symbols)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持实时快照", "function": "get_current_snapshot"}
    except Exception as e:
        return {"error": str(e), "function": "get_current_snapshot"}


# ============================================================================
# 新增函数：换手率与停牌
# ============================================================================

def get_turnover_rate(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_turnover_rate'):
            df = rqdatac.get_turnover_rate(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持换手率数据", "function": "get_turnover_rate"}
    except Exception as e:
        return {"error": str(e), "function": "get_turnover_rate"}


def is_suspended(symbols: List[str], date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'is_suspended'):
            norm_symbols = [_normalize_symbol(s) for s in symbols]
            result = rqdatac.is_suspended(norm_symbols, date)
            if result is not None:
                return {"data": result}
        return {"error": "RiceQuant 不支持停牌查询", "function": "is_suspended"}
    except Exception as e:
        return {"error": str(e), "function": "is_suspended"}


# ============================================================================
# 新增函数：股本与除权除息
# ============================================================================

def get_shares(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_shares'):
            df = rqdatac.get_shares(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持股本数据", "function": "get_shares"}
    except Exception as e:
        return {"error": str(e), "function": "get_shares"}


def get_share_transformation(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_share_transformation'):
            df = rqdatac.get_share_transformation(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持股本变动", "function": "get_share_transformation"}
    except Exception as e:
        return {"error": str(e), "function": "get_share_transformation"}


def get_ex_factor(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_ex_factor'):
            df = rqdatac.get_ex_factor(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持复权因子", "function": "get_ex_factor"}
    except Exception as e:
        return {"error": str(e), "function": "get_ex_factor"}


# ============================================================================
# 新增函数：ST信息与板块概念
# ============================================================================

def get_st_info(symbols: List[str] = None, date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'is_st_stock'):
            if symbols:
                norm_symbols = [_normalize_symbol(s) for s in symbols]
                result = rqdatac.is_st_stock(norm_symbols, date)
            else:
                stocks = all_instruments(type='Stock')
                stock_ids = stocks['order_book_id'].tolist()
                result = rqdatac.is_st_stock(stock_ids, date)
            if result is not None:
                return {"data": result}
        return {"error": "RiceQuant 不支持ST信息查询", "function": "get_st_info"}
    except Exception as e:
        return {"error": str(e), "function": "get_st_info"}


def get_stock_concept(symbol: str) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_instrument_industry'):
            concepts = rqdatac.get_instrument_industry(symbol)
            if concepts:
                return {"data": concepts}
        return {"error": "RiceQuant 不支持个股概念", "function": "get_stock_concept"}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_concept"}


def get_sector_stocks(sector: str, date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_industry'):
            industries = rqdatac.get_industry()
            if sector in industries:
                index_code = industries[sector]
                stocks = index_components(index_code, date)
                return {"data": stocks, "count": len(stocks)}
        return {"error": "RiceQuant 不支持板块成分股", "function": "get_sector_stocks"}
    except Exception as e:
        return {"error": str(e), "function": "get_sector_stocks"}


# ============================================================================
# 新增函数：融资标的与保证金
# ============================================================================

def get_margin_stocks_list(date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_margin_stocks'):
            stocks = rqdatac.get_margin_stocks(date=date)
            if stocks:
                return {"data": stocks, "count": len(stocks)}
        return {"error": "RiceQuant 不支持融资标的", "function": "get_margin_stocks_list"}
    except Exception as e:
        return {"error": str(e), "function": "get_margin_stocks_list"}


# ============================================================================
# 新增函数：宏观数据补充
# ============================================================================

def get_reserve_ratio(start_date: str = None, end_date: str = None) -> Dict:
    try:
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_reserve_rate'):
            # Try with parameters first
            try:
                df = rqdatac.get_reserve_rate(start_date=start_date, end_date=end_date)
                if df is not None and not df.empty:
                    return _to_dict(df)
            except Exception as e1:
                pass
            # Fallback: try without parameters
            try:
                df = rqdatac.get_reserve_rate()
                if df is not None and not df.empty:
                    return _to_dict(df)
            except Exception as e2:
                pass
        return {"error": "RiceQuant 不支持存款准备金率", "function": "get_reserve_ratio"}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_reserve_ratio"}


def get_macro_factors(indicators: List[str], start_date: str = None, end_date: str = None) -> Dict:
    try:
        results = {}
        for ind in indicators:
            results[ind] = get_macro_indicator(ind, start_date, end_date)
        return results
    except Exception as e:
        return {"error": str(e), "function": "get_macro_factors"}


# ============================================================================
# 新增函数：公司事件补充
# ============================================================================

def get_private_placement(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_private_placement'):
            df = rqdatac.get_private_placement(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持定向增发", "function": "get_private_placement"}
    except Exception as e:
        return {"error": str(e), "function": "get_private_placement"}


def get_allotment(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_allotment'):
            df = rqdatac.get_allotment(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持配股数据", "function": "get_allotment"}
    except Exception as e:
        return {"error": str(e), "function": "get_allotment"}


def get_split(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if _HAS_RQDATAC and hasattr(rqdatac, 'get_split'):
            df = rqdatac.get_split(symbol, start_date=start_date, end_date=end_date)
            if df is not None and not df.empty:
                return _to_dict(df)
        return {"error": "RiceQuant 不支持拆股数据", "function": "get_split"}
    except Exception as e:
        return {"error": str(e), "function": "get_split"}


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
# 新增函数：技术指标
# ============================================================================

def get_ma(symbol: str, start_date: str = None, end_date: str = None,
           count: int = None, window: int = 20, field: str = "close") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
            end_date = datetime.today().strftime('%Y-%m-%d')
        df = get_price(symbol, start_date, end_date, "1d", fields=[field])
        if df is not None and not df.empty:
            df[f'MA{window}'] = df[field].rolling(window=window).mean()
            df = df.dropna()
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_ma"}


def get_macd(symbol: str, start_date: str = None, end_date: str = None,
             count: int = None, fast: int = 12, slow: int = 26, signal: int = 9) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
            end_date = datetime.today().strftime('%Y-%m-%d')
        df = get_price(symbol, start_date, end_date, "1d", fields=["close"])
        if df is not None and not df.empty:
            exp1 = df['close'].ewm(span=fast, adjust=False).mean()
            exp2 = df['close'].ewm(span=slow, adjust=False).mean()
            df['MACD'] = exp1 - exp2
            df['Signal'] = df['MACD'].ewm(span=signal, adjust=False).mean()
            df['Histogram'] = df['MACD'] - df['Signal']
            df = df.dropna()
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_macd"}


def get_rsi(symbol: str, start_date: str = None, end_date: str = None,
            count: int = None, window: int = 14) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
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
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_rsi"}


def get_bollinger(symbol: str, start_date: str = None, end_date: str = None,
                  count: int = None, window: int = 20, num_std: int = 2) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
            end_date = datetime.today().strftime('%Y-%m-%d')
        df = get_price(symbol, start_date, end_date, "1d", fields=["close"])
        if df is not None and not df.empty:
            df[f'MA{window}'] = df['close'].rolling(window=window).mean()
            df[f'STD{window}'] = df['close'].rolling(window=window).std()
            df['Upper'] = df[f'MA{window}'] + (df[f'STD{window}'] * num_std)
            df['Lower'] = df[f'MA{window}'] - (df[f'STD{window}'] * num_std)
            df = df.dropna()
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_bollinger"}


def get_kdj(symbol: str, start_date: str = None, end_date: str = None,
            count: int = None, n: int = 9, m1: int = 3, m2: int = 3) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
            end_date = datetime.today().strftime('%Y-%m-%d')
        df = get_price(symbol, start_date, end_date, "1d", fields=["high", "low", "close"])
        if df is not None and not df.empty:
            low_list = df['low'].rolling(window=n, min_periods=n).min()
            high_list = df['high'].rolling(window=n, min_periods=n).max()
            rsv = (df['close'] - low_list) / (high_list - low_list) * 100
            df['K'] = rsv.ewm(com=m1 - 1, adjust=False).mean()
            df['D'] = df['K'].ewm(com=m2 - 1, adjust=False).mean()
            df['J'] = 3 * df['K'] - 2 * df['D']
            df = df.dropna()
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_kdj"}


# ============================================================================
# 新增函数：基本面筛选
# ============================================================================

def get_stock_screener(filters: Dict = None, date: str = None, limit: int = 100) -> Dict:
    try:
        filters = filters or {}
        date = date or datetime.today().strftime('%Y-%m-%d')
        all_stocks = all_instruments(type='Stock')
        stock_list = all_stocks['order_book_id'].tolist()[:500]
        factors = ['market_cap', 'pe_ratio', 'pb_ratio']
        df_factors = get_factor(stock_list, factors, start_date=date, end_date=date)
        if df_factors is None or df_factors.empty:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "No factor data"}
        filtered = df_factors.copy()
        if 'min_market_cap' in filters:
            filtered = filtered[filtered['market_cap'] >= filters['min_market_cap']]
        if 'max_pe' in filters:
            filtered = filtered[filtered['pe_ratio'] <= filters['max_pe']]
        if 'min_pb' in filters:
            filtered = filtered[filtered['pb_ratio'] >= filters['min_pb']]
        filtered = filtered.head(limit)
        return _to_dict(filtered)
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_stock_screener"}


def get_factor_exposure(symbols: List[str] = None, factors: List[str] = None,
                        date: str = None) -> Dict:
    try:
        symbols = symbols or ['000001.XSHE']
        factors = factors or ['market_cap', 'pe_ratio', 'pb_ratio', 'roe']
        date = date or datetime.today().strftime('%Y-%m-%d')
        norm_symbols = [_normalize_symbol(s) for s in symbols]
        df = get_factor(norm_symbols, factors, start_date=date, end_date=date)
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0], "note": "No factor exposure data"}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_factor_exposure"}


# ============================================================================
# 新增函数：期货与期权增强
# ============================================================================

def get_futures_continuation(underlying: str = "IF", start_date: str = None,
                             end_date: str = None, count: int = None) -> Dict:
    try:
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
            end_date = datetime.today().strftime('%Y-%m-%d')
        symbol = f'{underlying}88'
        fields = _RICEQUANT_FIELDS + ["open_interest"]
        df = get_price(symbol, start_date, end_date, "1d", fields=fields)
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "note": "No price data for continuation contract", "symbol": symbol}
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_futures_continuation"}


def get_options_chain(underlying: str = "510050", option_type: str = "all",
                      date: str = None) -> Dict:
    try:
        date = date or datetime.today().strftime('%Y-%m-%d')
        all_options = all_instruments(type='Option')
        filtered = all_options[all_options['underlying_symbol'] == str(underlying)]
        if option_type != 'all':
            type_code = 'C' if option_type == 'call' else 'P'
            filtered = filtered[filtered['option_type'] == type_code]
        return _to_dict(filtered)
    except Exception as e:
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": "get_options_chain"}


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
    # Tick与快照 (2)
    "get_tick_data": get_tick_data,
    "get_current_snapshot": get_current_snapshot,
    # 换手率与停牌 (2)
    "get_turnover_rate": get_turnover_rate,
    "is_suspended": is_suspended,
    # 股本与除权除息 (3)
    "get_shares": get_shares,
    "get_share_transformation": get_share_transformation,
    "get_ex_factor": get_ex_factor,
    # ST信息与板块概念 (3)
    "get_st_info": get_st_info,
    "get_stock_concept": get_stock_concept,
    "get_sector_stocks": get_sector_stocks,
    # 融资标的 (1)
    "get_margin_stocks_list": get_margin_stocks_list,
    # 宏观数据补充 (2)
    "get_reserve_ratio": get_reserve_ratio,
    "get_macro_factors": get_macro_factors,
    # 公司事件补充 (3)
    "get_private_placement": get_private_placement,
    "get_allotment": get_allotment,
    "get_split": get_split,
    # 技术指标 (5)
    "get_ma": get_ma,
    "get_macd": get_macd,
    "get_rsi": get_rsi,
    "get_bollinger": get_bollinger,
    "get_kdj": get_kdj,
    # 基本面筛选 (2)
    "get_stock_screener": get_stock_screener,
    "get_factor_exposure": get_factor_exposure,
    # 期货增强 (1)
    "get_futures_continuation": get_futures_continuation,
    # 期权增强 (1)
    "get_options_chain": get_options_chain,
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
    import sys, os
    # Support both CLI args and env vars (thin CLI pattern)
    func = os.environ.get('RICEQUANT_FUNCTION')
    params = os.environ.get('RICEQUANT_PARAMS')
    if func and params:
        try:
            args = json.loads(params)
            args['function'] = func
        except json.JSONDecodeError:
            args = {"function": func, "raw_params": params}
    elif len(sys.argv) > 1:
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

    try:
        result = main(**args)
        print(json.dumps(result, ensure_ascii=False, default=str))
    except Exception as e:
        import traceback
        print(json.dumps({"error": str(e), "traceback": traceback.format_exc()}, ensure_ascii=False, default=str))
