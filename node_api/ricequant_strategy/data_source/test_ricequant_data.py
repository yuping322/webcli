#!/usr/bin/env python
"""
RiceQuant 数据接口测试脚本

测试所有可用的数据接口，验证返回数据结构。
运行方式:
    node run-strategy.js --strategy data_source/test_ricequant_data.py --create-new

注意: 此脚本需要在 RiceQuant Notebook 环境中运行，函数定义已内联。
RiceQuant 的内置函数（history_bars, get_factor, index_components 等）直接可用，无需导入。
"""

import json
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Optional


# ============================================================================
# 辅助函数
# ============================================================================

def _to_dict_with_date(df: pd.DataFrame) -> Dict:
    """将 DataFrame 转为字典列表，带 date 字段"""
    if df is None or df.empty:
        return {"data": [], "columns": []}
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    elif isinstance(df.index, pd.DatetimeIndex):
        df.index = pd.to_datetime(df.index)
        df = df.reset_index().rename(columns={'index': 'date'})
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    return {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }


def _normalize_symbol(symbol: str) -> str:
    """标准化股票代码"""
    if not symbol:
        return symbol
    symbol = str(symbol).strip()
    if '.' not in symbol:
        if symbol.startswith('6'):
            symbol = symbol + '.XSHG'
        elif symbol.startswith(('0', '3')):
            symbol = symbol + '.XSHE'
    return symbol


# ============================================================================
# 函数定义（与 ricequant_data_executor.py 保持一致）
# ============================================================================

def get_stock_daily(symbol: str, start_date: str = None, end_date: str = None,
                    count: int = None, adjust: str = "qfq") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if count:
            fields = "open,close,high,low,volume,amount"
            bars = history_bars(symbol, count, "1d", fields, include_now=True)
        else:
            bars = get_price(symbol, start_date, end_date, "1d",
                           fields=["open", "close", "high", "low", "volume", "amount"])
        if bars is None or len(bars) == 0:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = pd.DataFrame(bars)
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_stock_daily"}


def get_stock_daily_batch(symbols: List[str], start_date: str = None,
                          end_date: str = None, count: int = None,
                          adjust: str = "qfq") -> Dict:
    results = {}
    for symbol in symbols:
        results[symbol] = get_stock_daily(symbol, start_date, end_date, count, adjust)
    return results


def get_stock_minute(symbol: str, date: str, freq: str = "5min") -> Dict:
    return {"error": "RiceQuant 不支持分钟级数据", "function": "get_stock_minute"}


def get_call_auction(symbol: str, date: str) -> Dict:
    return {"error": "RiceQuant 不支持集合竞价数据", "function": "get_call_auction"}


def get_valuation(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if not start_date and not end_date:
            end_date = "2024-12-31"
        factors = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap"]
        df = get_factor([symbol], factors, start_date=start_date, end_date=end_date or start_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_valuation"}


def get_valuation_batch(symbols: List[str], start_date: str = None, end_date: str = None) -> Dict:
    results = {}
    for symbol in symbols:
        results[symbol] = get_valuation(symbol, start_date, end_date)
    return results


def get_index_valuation(index_symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        from fundamentals import eod_derivative_indicator
        q = query(eod_derivative_indicator.pe_ratio, eod_derivative_indicator.pb_ratio)
        df = get_fundamentals(q, end_date or start_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_valuation"}


def get_financial(symbol: str, table: str = "income", period: str = "quarterly") -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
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
            return {"error": f"Unknown table type: {table}", "function": "get_financial"}
        df = get_fundamentals(q.filter(fundamentals.stockcode == symbol), period=period)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_financial"}


def get_finance_indicators(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        if not end_date and not start_date:
            end_date = "2024-12-31"
        from fundamentals import financial_indicator
        q = query(financial_indicator.roe, financial_indicator.roa,
                  financial_indicator.gross_profit_margin, financial_indicator.net_profit_margin)
        df = get_fundamentals(q.filter(financial_indicator.stockcode == symbol), end_date or start_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_finance_indicators"}


def get_dividend(symbol: str) -> Dict:
    return {"error": "RiceQuant 不支持分红送转数据", "function": "get_dividend"}


def get_index_daily(symbol: str, start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
        if count:
            bars = history_bars(symbol, count, "1d", "close,volume,amount", include_now=True)
        else:
            bars = get_price(symbol, start_date, end_date, "1d",
                           fields=["open", "close", "high", "low", "volume", "amount"])
        if bars is None or len(bars) == 0:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = pd.DataFrame(bars)
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_daily"}


def get_index_components(index_symbol: str, date: str = None) -> Dict:
    try:
        stocks = index_components(index_symbol, date)
        return {"data": stocks, "count": len(stocks)}
    except Exception as e:
        return {"error": str(e), "function": "get_index_components"}


def get_industry_daily(industry_name: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持行业指数日线", "function": "get_industry_daily"}


def get_industry_list(level: str = "sw_l1") -> Dict:
    return {"error": "RiceQuant 不支持行业列表", "function": "get_industry_list"}


def get_industry_classification(symbols: List[str], level: str = "sw_l1") -> Dict:
    return {"error": "RiceQuant 不支持行业分类", "function": "get_industry_classification"}


def get_bond_yield(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持国债收益率", "function": "get_bond_yield"}


def get_market_spot(date: str) -> Dict:
    try:
        all_stocks = get_all_securities(["stock"])
        stock_list = list(all_stocks.index[:100])
        prices = get_price(stock_list, date, date, "1d",
                          fields=["close", "volume", "amount", "turnover_rate"])
        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = prices.copy()
        if 'code' in df.columns:
            df = df.rename(columns={'code': 'symbol'})
        return _to_dict_with_date(df)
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
    return {"error": "RiceQuant 不支持宏观数据", "function": "get_macro_indicator"}


def get_trading_calendar(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    try:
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
        return {"data": date_strs, "count": len(date_strs)}
    except Exception as e:
        return {"error": str(e), "function": "get_trading_calendar"}


def get_stock_info(symbol: str) -> Dict:
    try:
        symbol = _normalize_symbol(symbol)
        all_stocks = get_all_securities(["stock"])
        if symbol in all_stocks.index:
            info = all_stocks.loc[symbol].to_dict()
            for k, v in info.items():
                if isinstance(v, (datetime, pd.Timestamp)):
                    info[k] = v.strftime('%Y-%m-%d')
            return {"data": info}
        else:
            return {"error": f"Stock not found: {symbol}", "function": "get_stock_info"}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_info"}


def get_ah_premium(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持AH股溢价", "function": "get_ah_premium"}


def get_margin_trading(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "RiceQuant 不支持融资融券", "function": "get_margin_trading"}


# 不支持的接口统一处理
def _unsupported(name: str) -> Dict:
    return {"error": f"RiceQuant 不支持该接口", "function": name}

def get_dragon_tiger_list(date: str) -> Dict:
    return _unsupported("get_dragon_tiger_list")

def get_dragon_tiger_summary(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_dragon_tiger_summary")

def get_limit_up_pool(date: str) -> Dict:
    return _unsupported("get_limit_up_pool")

def get_limit_down_pool(date: str) -> Dict:
    return _unsupported("get_limit_down_pool")

def get_limit_stats(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_limit_stats")

def get_limit_list(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_limit_list")

def get_block_deal(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_block_deal")

def get_block_deal_summary(date: str) -> Dict:
    return _unsupported("get_block_deal_summary")

def get_equity_pledge(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_equity_pledge")

def get_restricted_release(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_restricted_release")

def get_goodwill_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_goodwill_data")

def get_repurchase_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_repurchase_data")

def get_performance_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_performance_forecast")

def get_performance_express(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_performance_express")

def get_institutional_research(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_institutional_research")

def get_concept_list() -> Dict:
    return _unsupported("get_concept_list")

def get_concept_constituents(concept_code: str) -> Dict:
    return _unsupported("get_concept_constituents")

def get_stock_industry(symbol: str) -> Dict:
    return _unsupported("get_stock_industry")

def get_name_history(symbol: str) -> Dict:
    return _unsupported("get_name_history")

def get_st_stocks() -> Dict:
    return _unsupported("get_st_stocks")

def get_etf_list() -> Dict:
    return _unsupported("get_etf_list")

def get_etf_hist(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_etf_hist")

def get_fund_nav(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_fund_nav")

def get_convert_bond_list() -> Dict:
    return _unsupported("get_convert_bond_list")

def get_convert_bond_hist(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_convert_bond_hist")

def get_fund_portfolio(fund_code: str) -> Dict:
    return _unsupported("get_fund_portfolio")

def get_lof_list() -> Dict:
    return _unsupported("get_lof_list")

def get_cpi_data(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_cpi_data")

def get_ppi_data(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_ppi_data")

def get_pmi_index(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_pmi_index")

def get_m2_supply(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_m2_supply")

def get_gdp(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_gdp")

def get_gold_price(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_gold_price")

def get_crude_oil(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_crude_oil")

def get_shibor_rate(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_shibor_rate")

def get_social_financing(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_social_financing")

def get_foreign_trade(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_foreign_trade")

def get_currency_exchange_rate(start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_currency_exchange_rate")

def get_macro_series(indicators: List[str], start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_macro_series")

def get_top_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_top_shareholders")

def get_top10_float_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_top10_float_shareholders")

def get_institution_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_institution_holdings")

def get_shareholder_changes(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return _unsupported("get_shareholder_changes")


# ============================================================================
# 测试函数
# ============================================================================

def test_function(func_name: str, func, **kwargs) -> Dict:
    """测试单个函数"""
    print(f"  测试 {func_name}...", end=" ")
    try:
        result = func(**kwargs) if kwargs else func()
        if "error" in result and "不支持" in result.get("error", ""):
            print(f"不支持")
            return {"status": "unsupported", "result": result}
        elif "error" in result:
            print(f"错误: {result['error']}")
            return {"status": "error", "result": result}
        else:
            data_len = len(result.get("data", [])) if isinstance(result.get("data"), list) else 0
            print(f"OK ({data_len} 条)")
            return {"status": "success", "result": result}
    except Exception as e:
        print(f"异常: {str(e)}")
        return {"status": "exception", "error": str(e)}


def run_tests():
    """运行所有测试"""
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
        symbol="000001.XSHE", date="2024-01-01", freq="5min")
    results["get_call_auction"] = test_function("get_call_auction", get_call_auction,
        symbol="000001.XSHE", date="2024-01-01")

    # 第二类：估值数据
    print("\n【第二类：估值数据】")
    results["get_valuation"] = test_function("get_valuation", get_valuation,
        symbol="000001.XSHE", end_date="2024-12-31")
    results["get_valuation_batch"] = test_function("get_valuation_batch", get_valuation_batch,
        symbols=["000001.XSHE", "000002.XSHE"], end_date="2024-12-31")
    results["get_index_valuation"] = test_function("get_index_valuation", get_index_valuation,
        index_symbol="000300.XSHG", end_date="2024-12-31")

    # 第三类：财务数据
    print("\n【第三类：财务数据】")
    results["get_financial"] = test_function("get_financial", get_financial,
        symbol="000001.XSHE", table="income", period="quarterly")
    results["get_finance_indicators"] = test_function("get_finance_indicators", get_finance_indicators,
        symbol="000001.XSHE", end_date="2024-12-31")
    results["get_dividend"] = test_function("get_dividend", get_dividend, symbol="000001.XSHE")

    # 第四类：指数与行业
    print("\n【第四类：指数与行业】")
    results["get_index_daily"] = test_function("get_index_daily", get_index_daily,
        symbol="000300.XSHG", count=30)
    results["get_index_components"] = test_function("get_index_components", get_index_components,
        index_symbol="000300.XSHG")
    results["get_industry_daily"] = test_function("get_industry_daily", get_industry_daily, industry_name="银行")
    results["get_industry_list"] = test_function("get_industry_list", get_industry_list)
    results["get_industry_classification"] = test_function("get_industry_classification", get_industry_classification,
        symbols=["000001.XSHE"])

    # 第五类：宏观与情绪
    print("\n【第五类：宏观与情绪】")
    results["get_bond_yield"] = test_function("get_bond_yield", get_bond_yield)
    results["get_market_spot"] = test_function("get_market_spot", get_market_spot, date="2024-12-31")
    results["get_money_flow"] = test_function("get_money_flow", get_money_flow, symbol="000001.XSHE")
    results["get_north_money"] = test_function("get_north_money", get_north_money)
    results["get_north_money_holdings"] = test_function("get_north_money_holdings", get_north_money_holdings,
        symbol="000001.XSHE")
    results["get_analyst_forecast"] = test_function("get_analyst_forecast", get_analyst_forecast,
        symbol="000001.XSHE")
    results["get_shareholder_data"] = test_function("get_shareholder_data", get_shareholder_data,
        symbol="000001.XSHE")
    results["get_macro_indicator"] = test_function("get_macro_indicator", get_macro_indicator,
        indicator_type="shibor")

    # 第六类：辅助数据
    print("\n【第六类：辅助数据】")
    results["get_trading_calendar"] = test_function("get_trading_calendar", get_trading_calendar, count=30)
    results["get_stock_info"] = test_function("get_stock_info", get_stock_info, symbol="000001.XSHE")
    results["get_ah_premium"] = test_function("get_ah_premium", get_ah_premium, symbol="000001.XSHE")
    results["get_margin_trading"] = test_function("get_margin_trading", get_margin_trading, symbol="000001.XSHE")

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
    results["get_stock_industry"] = test_function("get_stock_industry", get_stock_industry, symbol="000001.XSHE")
    results["get_name_history"] = test_function("get_name_history", get_name_history, symbol="000001.XSHE")
    results["get_st_stocks"] = test_function("get_st_stocks", get_st_stocks)

    # 第十类：基金与可转债
    print("\n【第十类：基金与可转债】")
    results["get_etf_list"] = test_function("get_etf_list", get_etf_list)
    results["get_etf_hist"] = test_function("get_etf_hist", get_etf_hist, symbol="510300.XSHG")
    results["get_fund_nav"] = test_function("get_fund_nav", get_fund_nav, symbol="000001.XSHE")
    results["get_convert_bond_list"] = test_function("get_convert_bond_list", get_convert_bond_list)
    results["get_convert_bond_hist"] = test_function("get_convert_bond_hist", get_convert_bond_hist, symbol="113009.XSHG")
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

    # 输出 JSON 结果到标准输出（供 JS 捕获）
    json_results = {}
    for k, v in results.items():
        if isinstance(v.get("result"), dict):
            json_results[k] = v
        else:
            json_results[k] = str(v)
    print("\n【JSON 结果】")
    print(json.dumps(json_results, ensure_ascii=False, indent=2, default=str))