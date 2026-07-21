#!/usr/bin/env python
"""
RiceQuant 数据接口测试脚本

测试所有可用的数据接口，验证返回数据结构。
运行方式:
    node run-strategy.js --strategy data_source/test_ricequant_data.py --create-new

注意: 此脚本需要在 RiceQuant Notebook 环境中运行，函数定义已内联。
"""

import json
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Optional


def _to_dict(df: pd.DataFrame) -> Dict:
    if df is None or df.empty:
        return {"data": [], "columns": []}
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    elif isinstance(df.index, pd.DatetimeIndex):
        df = df.reset_index().rename(columns={'index': 'date'})
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    return {"data": df.to_dict('records'), "columns": list(df.columns), "shape": list(df.shape)}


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


_RQFIELDS = ["open", "close", "high", "low", "volume", "total_turnover"]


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
        fields = list(_RQFIELDS)
        if adjust == "none":
            fields += ["limit_up", "limit_down"]
        df = get_price(symbol, start_date, end_date, "1d", fields=fields, fq=fq)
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
        if count and df is not None and len(df) > count:
            df = df.tail(count)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_stock_minute"}


def get_call_auction(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持集合竞价数据", "function": "get_call_auction"}


# ============================================================================
# 第二类：估值数据
# ============================================================================

def get_valuation(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        factors = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap"]
        df = get_factor([symbol], factors, start_date=start_date, end_date=end_date or start_date)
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
        from rqdatac.fundamentals import eod_derivative_indicator
        q = query(eod_derivative_indicator.pe_ratio, eod_derivative_indicator.pb_ratio)
        df = get_fundamentals(q, end_date or start_date)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_valuation"}


# ============================================================================
# 第三类：财务数据
# ============================================================================

def get_financial(symbol: str, table: str = "income", period: str = "quarterly") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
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
        from rqdatac import fundamentals
        df = get_fundamentals(q.filter(fundamentals.stockcode == symbol), period=period)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_financial"}


def get_finance_indicators(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        from rqdatac.fundamentals import financial_indicator
        q = query(financial_indicator.roe, financial_indicator.roa,
                  financial_indicator.gross_profit_margin, financial_indicator.net_profit_margin,
                  financial_indicator.debt_to_asset, financial_indicator.current_ratio,
                  financial_indicator.quick_ratio, financial_indicator.asset_turnover,
                  financial_indicator.inventory_turnover, financial_indicator.receivables_turnover)
        df = get_fundamentals(q.filter(financial_indicator.stockcode == symbol), end_date or start_date)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_finance_indicators"}


def get_dividend(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持分红送转数据", "function": "get_dividend"}


# ============================================================================
# 第四类：指数与行业
# ============================================================================

def get_index_daily(symbol: str, start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
        if count and not start_date:
            dates = get_trading_dates(
                (datetime.today() - timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                datetime.today().strftime('%Y-%m-%d')
            )
            dates = sorted(list(dates))[-count:]
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
        df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS)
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
        import rqdatac
        df = rqdatac.index_weights(index_symbol, date)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_weights"}


def get_industry_list(level: str = "sw_l1") -> Dict:
    try:
        import rqdatac
        industries = rqdatac.get_industry()
        return {"data": list(industries.keys()), "count": len(industries)}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_list"}


def get_industry_classification(symbols: List[str], level: str = "sw_l1") -> Dict:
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
        return {"data": result, "count": len(result)}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_classification"}


def get_stock_industry(symbol: str) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        import rqdatac
        ind = rqdatac.get_instrument_industry(symbol)
        return {"data": ind}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_industry"}


def get_industry_daily(industry_name: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持行业指数日线", "function": "get_industry_daily"}


# ============================================================================
# 第五类：宏观与情绪
# ============================================================================

def get_bond_yield(date: str = None) -> Dict:
    try:
        df = get_yield_curve(date)
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"error": "RiceQuant 不支持国债收益率", "function": "get_bond_yield"}
    except Exception as e:
        return {"error": str(e), "function": "get_bond_yield"}


def get_market_spot(date: str = None) -> Dict:
    try:
        all_stocks = all_instruments(type='Stock')
        stock_list = all_stocks['order_book_id'].head(100).tolist()
        prices = get_price(stock_list, date, date, "1d",
                          fields=["close", "volume", "total_turnover", "turnover_rate"])
        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = prices.copy()
        if 'order_book_id' in df.columns:
            df = df.rename(columns={'order_book_id': 'symbol'})
        elif 'code' in df.columns:
            df = df.rename(columns={'code': 'symbol'})
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_market_spot"}


def get_money_flow(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持资金流向", "function": "get_money_flow"}


def get_north_money(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持北向资金", "function": "get_north_money"}


def get_north_money_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}


def get_analyst_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持分析师预测", "function": "get_analyst_forecast"}


def get_shareholder_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持股东数据", "function": "get_shareholder_data"}


def get_macro_indicator(indicator_type: str, start_date: str = None, end_date: str = None) -> Dict:
    fm = {'cpi': 'get_cpi', 'ppi': 'get_ppi', 'gdp': 'get_gdp', 'pmi': 'get_pmi',
          'm2': 'get_money_supply', 'shibor': 'get_interest_rate', 'reserve': 'get_reserve_rate'}
    fn = fm.get(indicator_type)
    if fn:
        try:
            import rqdatac
            func = getattr(rqdatac, fn)
            result = func(start_date=start_date, end_date=end_date)
            if isinstance(result, pd.DataFrame):
                return _to_dict(result)
            return {"data": result}
        except Exception as e:
            return {"error": str(e), "function": "get_macro_indicator"}
    return {"error": f"Unknown indicator: {indicator_type}", "function": "get_macro_indicator"}


def get_margin_trading(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持融资融券", "function": "get_margin_trading"}


# ============================================================================
# 第六类：辅助数据
# ============================================================================

def get_trading_calendar(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
        if count and not start_date:
            end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
            dates = get_trading_dates(
                (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d'), end_dt
            )
            dates = sorted(list(dates))[-count:]
        else:
            _s = start_date or (datetime.today() - timedelta(days=365)).strftime('%Y-%m-%d')
            _e = end_date or datetime.today().strftime('%Y-%m-%d')
            dates = get_trading_dates(_s, _e)
            dates = sorted(list(dates))
        date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
        return {"data": date_strs, "count": len(date_strs)}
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
        date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
        return {"data": date_strs, "count": len(date_strs)}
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
        tm = {'stock': 'Stock', 'etf': 'ETF', 'index': 'Index',
              'convertible_bond': 'ConvertibleBond', 'fund': 'Fund',
              'future': 'Future', 'option': 'Option'}
        if types and len(types) == 1:
            rq_type = tm.get(types[0], types[0])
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


def get_limit_up_pool(date: str) -> Dict:
    try:
        stocks = all_instruments(type='Stock')
        stock_list = stocks['order_book_id'].head(500).tolist()
        prices = get_price(stock_list, date, date, "1d", fields=["close", "high_limit", "low_limit"])
        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        limit_stocks = prices[prices["close"] >= prices["high_limit"] * 0.999]
        return _to_dict(limit_stocks)
    except Exception as e:
        return {"error": str(e), "function": "get_limit_up_pool"}


def get_limit_down_pool(date: str) -> Dict:
    try:
        stocks = all_instruments(type='Stock')
        stock_list = stocks['order_book_id'].head(500).tolist()
        prices = get_price(stock_list, date, date, "1d", fields=["close", "high_limit", "low_limit"])
        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        limit_stocks = prices[prices["close"] <= prices["low_limit"] * 1.001]
        return _to_dict(limit_stocks)
    except Exception as e:
        return {"error": str(e), "function": "get_limit_down_pool"}


def get_limit_stats(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持涨跌停统计", "function": "get_limit_stats"}


def get_limit_list(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if not start_date:
            start_date = (datetime.today() - timedelta(days=365)).strftime('%Y-%m-%d')
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        df = get_price(symbol, start_date, end_date, "1d", fields=["close", "high_limit", "low_limit"])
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

def get_equity_pledge(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持股权质押", "function": "get_equity_pledge"}


def get_restricted_release(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持限售解禁", "function": "get_restricted_release"}


def get_goodwill_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持商誉数据", "function": "get_goodwill_data"}


def get_repurchase_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持回购数据", "function": "get_repurchase_data"}


def get_performance_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持业绩预告", "function": "get_performance_forecast"}


def get_performance_express(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持业绩快报", "function": "get_performance_express"}


def get_institutional_research(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持机构调研", "function": "get_institutional_research"}


# ============================================================================
# 第九类：板块与概念
# ============================================================================

def get_concept_list() -> Dict:
    return {"error": "RiceQuant 不支持概念板块", "function": "get_concept_list"}


def get_concept_constituents(concept_code: str) -> Dict:
    return {"error": "RiceQuant 不支持概念板块成分股", "function": "get_concept_constituents"}


def get_st_stocks() -> Dict:
    try:
        import rqdatac
        stocks = all_instruments(type='Stock')
        stock_ids = stocks['order_book_id'].tolist()
        st_flags = rqdatac.is_st_stock(stock_ids)
        st_list = [sid for sid, flag in zip(stock_ids, st_flags) if flag]
        return {"data": st_list, "count": len(st_list)}
    except Exception as e:
        try:
            all_stocks = all_instruments(type='Stock')
            st_stocks = all_stocks[all_stocks['symbol'].str.contains('ST|\\*ST', na=False)]
            result = st_stocks['order_book_id'].tolist()
            return {"data": result, "count": len(result)}
        except Exception as e2:
            return {"error": str(e2), "function": "get_st_stocks"}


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
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
        df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_etf_hist"}


def get_fund_nav(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        df = get_price(symbol, start_date, end_date, "1d", fields=["close", "total_turnover"])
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
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
        df = get_price(symbol, start_date, end_date, "1d", fields=_RQFIELDS)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_convert_bond_hist"}


def get_fund_portfolio(fund_code: str) -> Dict:
    return {"error": "RiceQuant 不支持基金持仓", "function": "get_fund_portfolio"}


def get_lof_list() -> Dict:
    return {"error": "RiceQuant 不支持LOF列表", "function": "get_lof_list"}


# ============================================================================
# 第十一类：宏观扩展
# ============================================================================

def get_cpi_data(start_date: str = None, end_date: str = None) -> Dict:
    try:
        import rqdatac
        r = rqdatac.get_cpi(start_date=start_date, end_date=end_date)
        return _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_cpi_data"}


def get_ppi_data(start_date: str = None, end_date: str = None) -> Dict:
    try:
        import rqdatac
        r = rqdatac.get_ppi(start_date=start_date, end_date=end_date)
        return _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_ppi_data"}


def get_pmi_index(start_date: str = None, end_date: str = None) -> Dict:
    try:
        import rqdatac
        r = rqdatac.get_pmi(start_date=start_date, end_date=end_date)
        return _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_pmi_index"}


def get_m2_supply(start_date: str = None, end_date: str = None) -> Dict:
    try:
        import rqdatac
        r = rqdatac.get_money_supply(start_date=start_date, end_date=end_date)
        return _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_m2_supply"}


def get_gdp(start_date: str = None, end_date: str = None) -> Dict:
    try:
        import rqdatac
        r = rqdatac.get_gdp(start_date=start_date, end_date=end_date)
        return _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_gdp"}


def get_gold_price(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持黄金价格", "function": "get_gold_price"}


def get_crude_oil(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持原油价格", "function": "get_crude_oil"}


def get_shibor_rate(start_date: str = None, end_date: str = None) -> Dict:
    try:
        import rqdatac
        r = rqdatac.get_interest_rate(start_date=start_date, end_date=end_date)
        return _to_dict(r) if isinstance(r, pd.DataFrame) else {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_shibor_rate"}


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

def get_top_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持前十大股东", "function": "get_top_shareholders"}


def get_top10_float_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持前十大流通股东", "function": "get_top10_float_shareholders"}


def get_institution_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持机构持仓", "function": "get_institution_holdings"}


def get_shareholder_changes(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持股东增减持", "function": "get_shareholder_changes"}


# ============================================================================
# 期货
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
            start_date = dates[0].strftime('%Y-%m-%d') if hasattr(dates[0], 'strftime') else str(dates[0])[:10]
        fields = _RQFIELDS + ["open_interest", "settlement", "prev_settlement"]
        df = get_price(symbol, start_date, end_date, "1d", fields=fields)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_futures_daily"}


def get_dominant_futures(underlying: str) -> Dict:
    try:
        import rqdatac
        r = rqdatac.dominant_futures(underlying)
        return {"data": r}
    except Exception as e:
        return {"error": str(e), "function": "get_dominant_futures"}


# ============================================================================
# 期权
# ============================================================================

def get_options_list() -> Dict:
    try:
        df = all_instruments(type='Option')
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_options_list"}


def get_options_daily(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        fields = _RQFIELDS + ["open_interest", "settlement", "prev_settlement"]
        df = get_price(symbol, start_date, end_date, "1d", fields=fields)
        return _to_dict(df)
    except Exception as e:
        return {"error": str(e), "function": "get_options_daily"}


# ============================================================================
# 测试框架
# ============================================================================

def test_function(func_name: str, func, **kwargs) -> Dict:
    print(f"  测试 {func_name}...", end=" ")
    try:
        result = func(**kwargs) if kwargs else func()
        if "error" in result:
            err = result.get("error", "")
            if "不支持" in err:
                print(f"不支持")
                return {"status": "unsupported", "result": result}
            print(f"错误: {err}")
            return {"status": "error", "result": result}
        else:
            data_len = len(result.get("data", [])) if isinstance(result.get("data"), list) else 0
            print(f"OK ({data_len} 条)")
            return {"status": "success", "result": result}
    except Exception as e:
        print(f"异常: {str(e)}")
        return {"status": "exception", "error": str(e)}


def run_tests():
    print("=" * 70)
    print("RiceQuant 数据接口测试")
    print(f"运行时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 70)

    results = {}

    # 第一类：行情数据
    print("\n【第一类：行情数据】")
    results["get_stock_daily"] = test_function("get_stock_daily", get_stock_daily, symbol="000001.XSHE", count=30)
    results["get_stock_daily_batch"] = test_function("get_stock_daily_batch", get_stock_daily_batch,
        symbols=["000001.XSHE", "000002.XSHE"], count=10)
    results["get_stock_minute"] = test_function("get_stock_minute", get_stock_minute,
        symbol="000001.XSHE", count=10)
    results["get_call_auction"] = test_function("get_call_auction", get_call_auction, symbol="000001.XSHE")

    # 第二类：估值数据
    print("\n【第二类：估值数据】")
    results["get_valuation"] = test_function("get_valuation", get_valuation, symbol="000001.XSHE", end_date="2024-12-31")
    results["get_valuation_batch"] = test_function("get_valuation_batch", get_valuation_batch,
        symbols=["000001.XSHE", "000002.XSHE"], end_date="2024-12-31")
    results["get_index_valuation"] = test_function("get_index_valuation", get_index_valuation,
        index_symbol="000300.XSHG", end_date="2024-12-31")

    # 第三类：财务数据
    print("\n【第三类：财务数据】")
    results["get_financial"] = test_function("get_financial", get_financial, symbol="000001.XSHE", table="income")
    results["get_finance_indicators"] = test_function("get_finance_indicators", get_finance_indicators,
        symbol="000001.XSHE", end_date="2024-12-31")
    results["get_dividend"] = test_function("get_dividend", get_dividend, symbol="000001.XSHE")

    # 第四类：指数与行业
    print("\n【第四类：指数与行业】")
    results["get_index_daily"] = test_function("get_index_daily", get_index_daily, symbol="000300.XSHG", count=30)
    results["get_index_components"] = test_function("get_index_components", get_index_components, index_symbol="000300.XSHG")
    results["get_index_weights"] = test_function("get_index_weights", get_index_weights, index_symbol="000300.XSHG")
    results["get_industry_list"] = test_function("get_industry_list", get_industry_list)
    results["get_industry_classification"] = test_function("get_industry_classification", get_industry_classification,
        symbols=["000001.XSHE", "600000.XSHG"])
    results["get_stock_industry"] = test_function("get_stock_industry", get_stock_industry, symbol="000001.XSHE")
    results["get_industry_daily"] = test_function("get_industry_daily", get_industry_daily, industry_name="银行")

    # 第五类：宏观与情绪
    print("\n【第五类：宏观与情绪】")
    results["get_bond_yield"] = test_function("get_bond_yield", get_bond_yield)
    results["get_market_spot"] = test_function("get_market_spot", get_market_spot, date="2024-12-31")
    results["get_money_flow"] = test_function("get_money_flow", get_money_flow, symbol="000001.XSHE")
    results["get_north_money"] = test_function("get_north_money", get_north_money)
    results["get_north_money_holdings"] = test_function("get_north_money_holdings", get_north_money_holdings, symbol="000001.XSHE")
    results["get_analyst_forecast"] = test_function("get_analyst_forecast", get_analyst_forecast, symbol="000001.XSHE")
    results["get_shareholder_data"] = test_function("get_shareholder_data", get_shareholder_data, symbol="000001.XSHE")
    results["get_macro_indicator"] = test_function("get_macro_indicator", get_macro_indicator, indicator_type="cpi")
    results["get_margin_trading"] = test_function("get_margin_trading", get_margin_trading)

    # 第六类：辅助数据
    print("\n【第六类：辅助数据】")
    results["get_trading_calendar"] = test_function("get_trading_calendar", get_trading_calendar, count=30)
    results["get_trade_days"] = test_function("get_trade_days", get_trade_days, count=30)
    results["get_all_securities"] = test_function("get_all_securities", get_all_securities, types=["stock"])
    results["get_stock_info"] = test_function("get_stock_info", get_stock_info, symbol="000001.XSHE")
    results["get_ah_premium"] = test_function("get_ah_premium", get_ah_premium, symbol="000001.XSHE")

    # 第七类：交易事件
    print("\n【第七类：交易事件】")
    results["get_dragon_tiger_list"] = test_function("get_dragon_tiger_list", get_dragon_tiger_list, date="2024-01-01")
    results["get_dragon_tiger_summary"] = test_function("get_dragon_tiger_summary", get_dragon_tiger_summary, symbol="000001.XSHE")
    results["get_limit_up_pool"] = test_function("get_limit_up_pool", get_limit_up_pool, date="2024-01-01")
    results["get_limit_down_pool"] = test_function("get_limit_down_pool", get_limit_down_pool, date="2024-01-01")
    results["get_limit_stats"] = test_function("get_limit_stats", get_limit_stats)
    results["get_limit_list"] = test_function("get_limit_list", get_limit_list, symbol="000001.XSHE")
    results["get_block_deal"] = test_function("get_block_deal", get_block_deal, symbol="000001.XSHE")
    results["get_block_deal_summary"] = test_function("get_block_deal_summary", get_block_deal_summary, date="2024-01-01")

    # 第八类：公司事件
    print("\n【第八类：公司事件】")
    results["get_equity_pledge"] = test_function("get_equity_pledge", get_equity_pledge, symbol="000001.XSHE")
    results["get_restricted_release"] = test_function("get_restricted_release", get_restricted_release)
    results["get_goodwill_data"] = test_function("get_goodwill_data", get_goodwill_data, symbol="000001.XSHE")
    results["get_repurchase_data"] = test_function("get_repurchase_data", get_repurchase_data, symbol="000001.XSHE")
    results["get_performance_forecast"] = test_function("get_performance_forecast", get_performance_forecast, symbol="000001.XSHE")
    results["get_performance_express"] = test_function("get_performance_express", get_performance_express, symbol="000001.XSHE")
    results["get_institutional_research"] = test_function("get_institutional_research", get_institutional_research, symbol="000001.XSHE")

    # 第九类：板块与概念
    print("\n【第九类：板块与概念】")
    results["get_concept_list"] = test_function("get_concept_list", get_concept_list)
    results["get_concept_constituents"] = test_function("get_concept_constituents", get_concept_constituents, concept_code="AI")
    results["get_st_stocks"] = test_function("get_st_stocks", get_st_stocks)
    results["get_name_history"] = test_function("get_name_history", get_name_history, symbol="000001.XSHE")

    # 第十类：基金与可转债
    print("\n【第十类：基金与可转债】")
    results["get_etf_list"] = test_function("get_etf_list", get_etf_list)
    results["get_etf_hist"] = test_function("get_etf_hist", get_etf_hist, symbol="510300.XSHG", count=30)
    results["get_fund_nav"] = test_function("get_fund_nav", get_fund_nav, symbol="510300.XSHG", count=30)
    results["get_convert_bond_list"] = test_function("get_convert_bond_list", get_convert_bond_list)
    results["get_convert_bond_hist"] = test_function("get_convert_bond_hist", get_convert_bond_hist, symbol="113009.XSHG", count=30)
    results["get_fund_portfolio"] = test_function("get_fund_portfolio", get_fund_portfolio, fund_code="000001")
    results["get_lof_list"] = test_function("get_lof_list", get_lof_list)

    # 第十一类：宏观扩展
    print("\n【第十一类：宏观扩展】")
    results["get_cpi_data"] = test_function("get_cpi_data", get_cpi_data)
    results["get_ppi_data"] = test_function("get_ppi_data", get_ppi_data)
    results["get_pmi_index"] = test_function("get_pmi_index", get_pmi_index)
    results["get_m2_supply"] = test_function("get_m2_supply", get_m2_supply)
    results["get_gdp"] = test_function("get_gdp", get_gdp)
    results["get_gold_price"] = test_function("get_gold_price", get_gold_price)
    results["get_crude_oil"] = test_function("get_crude_oil", get_crude_oil)
    results["get_shibor_rate"] = test_function("get_shibor_rate", get_shibor_rate)
    results["get_social_financing"] = test_function("get_social_financing", get_social_financing)
    results["get_foreign_trade"] = test_function("get_foreign_trade", get_foreign_trade)
    results["get_currency_exchange_rate"] = test_function("get_currency_exchange_rate", get_currency_exchange_rate)
    results["get_macro_series"] = test_function("get_macro_series", get_macro_series, indicators=["gdp", "cpi"])

    # 第十二类：股东深度
    print("\n【第十二类：股东深度】")
    results["get_top_shareholders"] = test_function("get_top_shareholders", get_top_shareholders, symbol="000001.XSHE")
    results["get_top10_float_shareholders"] = test_function("get_top10_float_shareholders", get_top10_float_shareholders, symbol="000001.XSHE")
    results["get_institution_holdings"] = test_function("get_institution_holdings", get_institution_holdings, symbol="000001.XSHE")
    results["get_shareholder_changes"] = test_function("get_shareholder_changes", get_shareholder_changes, symbol="000001.XSHE")

    # 期货
    print("\n【期货】")
    results["get_futures_list"] = test_function("get_futures_list", get_futures_list)
    results["get_dominant_futures"] = test_function("get_dominant_futures", get_dominant_futures, underlying="IF")

    # 期权
    print("\n【期权】")
    results["get_options_list"] = test_function("get_options_list", get_options_list)

    # 汇总统计
    print("\n" + "=" * 70)
    print("【测试汇总】")
    print("=" * 70)

    total = len(results)
    success = sum(1 for r in results.values() if r["status"] == "success")
    unsupported = sum(1 for r in results.values() if r["status"] == "unsupported")
    error = sum(1 for r in results.values() if r["status"] in ("error", "exception"))

    print(f"总计: {total}")
    print(f"成功: {success} ({success/total*100:.1f}%)")
    print(f"不支持: {unsupported} ({unsupported/total*100:.1f}%)")
    print(f"错误: {error} ({error/total*100:.1f}%)")

    print("\n【成功的接口】")
    for name, r in results.items():
        if r["status"] == "success":
            data_len = len(r["result"].get("data", [])) if isinstance(r["result"].get("data"), list) else 0
            print(f"  ✓ {name} ({data_len} 条)")

    print("\n【不支持的接口】")
    for name, r in results.items():
        if r["status"] == "unsupported":
            print(f"  - {name}")

    if error > 0:
        print("\n【出错的接口】")
        for name, r in results.items():
            if r["status"] in ("error", "exception"):
                err = r.get("result", {}).get("error") or r.get("error", "未知")
                print(f"  ✗ {name}: {err}")

    return results


if __name__ == "__main__":
    results = run_tests()

    json_results = {}
    for k, v in results.items():
        if isinstance(v.get("result"), dict):
            json_results[k] = v
        else:
            json_results[k] = str(v)
    print("\n【JSON 结果】")
    print(json.dumps(json_results, ensure_ascii=False, indent=2, default=str))
