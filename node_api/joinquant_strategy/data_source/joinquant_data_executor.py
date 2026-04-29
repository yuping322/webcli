#!/usr/bin/env python
"""
JoinQuant (聚宽) 数据获取执行器

在 JoinQuant Notebook / 本地 jqdatasdk 环境中运行，
通过传参执行不同的数据获取函数，返回 JSON 格式数据。

Usage:
    # 平台模式（在聚宽网站运行）
    python joinquant_data_executor.py '{"function": "get_stock_daily", "symbol": "000001.XSHE", "count": 30}'

    # 本地模式（需安装 jqdatasdk 并登录）
    python joinquant_data_executor.py '{"function": "get_stock_daily", "symbol": "000001.XSHE", "count": 30}'
"""

import json
import pandas as pd
import numpy as np
from datetime import datetime
from typing import Optional, List, Dict

# ============================================================================
# 检测 JoinQuant 环境并导入 API
# ============================================================================

JQ_MODE = None

# 尝试平台模式（在聚宽网站内）
try:
    from jqdata import (
        get_price, get_valuation, get_fundamentals, query,
        get_index_stocks, get_industry_stocks, get_concept_stocks,
        get_trade_days, get_all_securities, get_security_info,
        get_money_flow, get_mtss, get_billboard_list,
        get_dividends, get_locked_shares, get_pledge_info,
        get_shareholders, get_forcast, get_express,
        get_research_report, get_blocktrade, get_buyback,
        get_goodwill, get_num_shareholders, get_consensus_predict,
        get_extras, get_industries, get_concepts,
        finance, indicator as jq_indicator,
        get_current_data, history_bars,
    )
    JQ_MODE = "platform"
except ImportError:
    pass

# 尝试本地模式（jqdatasdk）
if JQ_MODE is None:
    try:
        import jqdatasdk as jq
        get_price = jq.get_price
        get_valuation = jq.get_valuation
        get_fundamentals = jq.get_fundamentals
        query = jq.query
        get_index_stocks = jq.get_index_stocks
        get_industry_stocks = jq.get_industry_stocks
        get_concept_stocks = jq.get_concept_stocks
        get_trade_days = jq.get_trade_days
        get_all_securities = jq.get_all_securities
        get_security_info = jq.get_security_info
        get_money_flow = jq.get_money_flow
        get_mtss = jq.get_mtss
        get_billboard_list = jq.get_billboard_list
        get_dividends = jq.get_dividends
        get_locked_shares = jq.get_locked_shares
        get_pledge_info = jq.get_pledge_info
        get_shareholders = jq.get_shareholders
        get_forcast = jq.get_forcast
        get_express = jq.get_express
        get_research_report = jq.get_research_report
        get_blocktrade = jq.get_blocktrade
        get_buyback = jq.get_buyback
        get_goodwill = jq.get_goodwill
        get_num_shareholders = jq.get_num_shareholders
        get_consensus_predict = jq.get_consensus_predict
        get_extras = jq.get_extras
        get_industries = jq.get_industries
        get_concepts = jq.get_concepts
        finance = jq.finance
        jq_indicator = jq.indicator
        get_current_data = jq.get_current_data
        history_bars = jq.history_bars
        JQ_MODE = "local"
    except ImportError:
        pass

if JQ_MODE is None:
    raise ImportError(
        "JoinQuant API 不可用。请安装 jqdatasdk (pip install jqdatasdk) "
        "或在聚宽平台运行。"
    )

print(f"JoinQuant 模式: {JQ_MODE}")


# ============================================================================
# 辅助函数
# ============================================================================

def _to_dict_with_date(df: pd.DataFrame) -> Dict:
    """将 DataFrame 转为字典列表，带 date 字段"""
    if df is None or df.empty:
        return {"data": [], "columns": [], "shape": [0, 0]}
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
    """标准化为聚宽格式: 000001.XSHE / 600000.XSHG / 835305.BJSE"""
    if not symbol:
        return symbol
    symbol = str(symbol).strip()
    if '.' not in symbol:
        if symbol.startswith('6') or symbol.startswith('5') or symbol.startswith('9'):
            return f"{symbol}.XSHG"
        elif symbol.startswith('8') or symbol.startswith('4'):
            return f"{symbol}.BJSE"
        return f"{symbol}.XSHE"
    # 转换标准后缀为聚宽后缀
    symbol = symbol.replace('.SZ', '.XSHE').replace('.SH', '.XSHG').replace('.BJ', '.BJSE')
    return symbol


def _from_jq_symbol(jq_symbol: str) -> str:
    """从聚宽格式转回标准格式"""
    if jq_symbol.endswith('.XSHE'):
        return jq_symbol.replace('.XSHE', '.SZ')
    elif jq_symbol.endswith('.XSHG'):
        return jq_symbol.replace('.XSHG', '.SH')
    elif jq_symbol.endswith('.BJSE'):
        return jq_symbol.replace('.BJSE', '.BJ')
    return jq_symbol


def _jq_adjust(adjust: str) -> str:
    """复权类型转换"""
    return {"qfq": "pre", "hfq": "post", "none": "none"}.get(adjust, "pre")


def _parse_date(date_str) -> Optional[str]:
    if date_str is None:
        return None
    if isinstance(date_str, (datetime, pd.Timestamp)):
        return pd.to_datetime(date_str).strftime('%Y-%m-%d')
    return str(date_str)


# ============================================================================
# 第一类：行情数据
# ============================================================================

def get_stock_daily(symbol: str, start_date: str = None, end_date: str = None,
                    count: int = None, adjust: str = "qfq") -> Dict:
    """获取单只股票日线行情"""
    try:
        jq_sym = _normalize_symbol(symbol)
        fields = ["open", "close", "high", "low", "volume", "money"]
        if adjust == "none":
            fields += ["high_limit", "low_limit"]

        if count and not start_date:
            df = get_price(jq_sym, count=count, frequency="1d", fields=fields,
                          skip_paused=True, fq=_jq_adjust(adjust))
        else:
            df = get_price(jq_sym, start_date=start_date, end_date=end_date,
                          frequency="1d", fields=fields,
                          skip_paused=True, fq=_jq_adjust(adjust))

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        df = df.rename(columns={"money": "amount"})

        # 补充换手率
        try:
            val_df = get_valuation(jq_sym, start_date=start_date, end_date=end_date,
                                   fields=["turnover_ratio"], count=count)
            if val_df is not None and not val_df.empty:
                if "turnover_ratio" in val_df.columns:
                    df["turnover_rate"] = val_df["turnover_ratio"] / 100.0
        except Exception:
            pass

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_stock_daily"}


def get_stock_daily_batch(symbols: List[str], start_date: str = None,
                          end_date: str = None, count: int = None,
                          adjust: str = "qfq") -> Dict:
    """批量获取多只股票日线"""
    results = {}
    for symbol in symbols:
        results[symbol] = get_stock_daily(symbol, start_date, end_date, count, adjust)
    return results


def get_stock_minute(symbol: str, date: str, freq: str = "5min") -> Dict:
    """获取分时行情"""
    try:
        jq_sym = _normalize_symbol(symbol)
        freq_map = {"1min": "1m", "5min": "5m", "15min": "15m", "30min": "30m", "60min": "60m"}
        jq_freq = freq_map.get(freq, "5m")

        df = get_price(jq_sym, start_date=date, end_date=date,
                      frequency=jq_freq, fields=["open", "close", "high", "low", "volume", "money"],
                      skip_paused=True, fq="pre")

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df.rename(columns={"money": "amount"}))
    except Exception as e:
        return {"error": str(e), "function": "get_stock_minute"}


def get_call_auction(symbol: str, date: str) -> Dict:
    """获取集合竞价（JoinQuant 不支持）"""
    return {"error": "JoinQuant 不支持集合竞价数据", "function": "get_call_auction"}


# ============================================================================
# 第二类：估值数据
# ============================================================================

def get_valuation(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取单只股票估值"""
    try:
        jq_sym = _normalize_symbol(symbol)
        fields = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio",
                 "market_cap", "circulating_market_cap"]
        df = get_valuation(jq_sym, start_date=start_date, end_date=end_date, fields=fields)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_valuation"}


def get_valuation_batch(symbols: List[str], start_date: str = None, end_date: str = None) -> Dict:
    """批量获取估值"""
    results = {}
    for symbol in symbols:
        results[symbol] = get_valuation(symbol, start_date, end_date)
    return results


def get_index_valuation(index_symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取指数估值（JoinQuant 不直接支持，用成分股中位数近似）"""
    return {"error": "JoinQuant 不直接支持指数估值，建议用成分股中位数近似", "function": "get_index_valuation"}


# ============================================================================
# 第三类：财务数据
# ============================================================================

def get_financial(symbol: str, table: str = "income", period: str = "quarterly") -> Dict:
    """获取财务报表

    Args:
        table: "income" | "balance" | "cashflow"
        period: "quarterly" | "annual" | "ttm"
    """
    try:
        jq_sym = _normalize_symbol(symbol)

        if table == "income":
            q = query(finance.STK_INCOME_STATEMENT)
        elif table == "balance":
            q = query(finance.STK_BALANCE_SHEET)
        elif table == "cashflow":
            q = query(finance.STK_CASHFLOW_STATEMENT)
        else:
            return {"error": f"Unknown table: {table}", "function": "get_financial"}

        # 按股票代码过滤
        if table == "income":
            q = q.filter(finance.STK_INCOME_STATEMENT.code == jq_sym)
        elif table == "balance":
            q = q.filter(finance.STK_BALANCE_SHEET.code == jq_sym)
        else:
            q = q.filter(finance.STK_CASHFLOW_STATEMENT.code == jq_sym)

        df = get_fundamentals(q)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        # 周期过滤
        if "statDate" in df.columns:
            df = df.rename(columns={"statDate": "date"})
            df["date"] = pd.to_datetime(df["date"])
            if period == "annual":
                df = df[df["date"].dt.month == 12]
            elif period == "ttm":
                df = df.tail(4)

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_financial"}


def get_finance_indicators(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取财务指标"""
    try:
        jq_sym = _normalize_symbol(symbol)
        fields = ["roe", "roa", "gross_profit_margin", "net_profit_margin",
                 "debt_to_asset", "current_ratio", "quick_ratio",
                 "asset_turnover", "inventory_turnover", "receivables_turnover"]

        df = get_valuation(jq_sym, start_date=start_date, end_date=end_date, fields=fields)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        # 百分比转小数
        for col in ["roe", "roa", "gross_profit_margin", "net_profit_margin", "debt_to_asset"]:
            if col in df.columns:
                df[col] = df[col] / 100.0

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_finance_indicators"}


def get_dividend(symbol: str) -> Dict:
    """获取分红送转"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_dividends(jq_sym)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        df = df.rename(columns={
            "dividend_cash": "cash_dividend",
            "dividend_stock": "stock_dividend",
            "transfer_stock": "stock_split",
        })
        if "ex_date" in df.columns and "date" not in df.columns:
            df["date"] = df["ex_date"]

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_dividend"}


# ============================================================================
# 第四类：指数与行业
# ============================================================================

def get_index_daily(symbol: str, start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    """获取指数日线"""
    try:
        jq_sym = _normalize_symbol(symbol)
        fields = ["open", "close", "high", "low", "volume", "money"]

        if count:
            df = get_price(jq_sym, count=count, frequency="1d", fields=fields)
        else:
            df = get_price(jq_sym, start_date=start_date, end_date=end_date,
                          frequency="1d", fields=fields)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df.rename(columns={"money": "amount"}))
    except Exception as e:
        return {"error": str(e), "function": "get_index_daily"}


def get_index_components(index_symbol: str, date: str = None) -> Dict:
    """获取指数成分股"""
    try:
        jq_sym = _normalize_symbol(index_symbol)
        stocks = get_index_stocks(jq_sym, date=date)
        return {"data": [_from_jq_symbol(s) for s in stocks], "count": len(stocks)}
    except Exception as e:
        return {"error": str(e), "function": "get_index_components"}


def get_industry_daily(industry_name: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取行业指数日线（JoinQuant 不支持行业指数行情）"""
    return {"error": "JoinQuant 不支持行业指数日线行情", "function": "get_industry_daily"}


def get_industry_list(level: str = "sw_l1") -> Dict:
    """获取行业分类列表"""
    try:
        df = get_industries(name=level)
        if df is not None and not df.empty:
            return {"data": df["name"].dropna().unique().tolist(), "count": len(df)}
        return {"data": [], "count": 0}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_list"}


def get_industry_classification(symbols: List[str], level: str = "sw_l1") -> Dict:
    """获取股票行业分类"""
    try:
        jq_syms = [_normalize_symbol(s) for s in symbols]
        industries = get_industry(jq_syms)
        rows = []
        for i, sym in enumerate(symbols):
            info = industries.get(jq_syms[i], {}).get(level, {})
            rows.append({
                "symbol": sym,
                "industry": info.get("industry_name"),
                "industry_code": info.get("industry_code"),
            })
        return {"data": rows, "columns": ["symbol", "industry", "industry_code"]}
    except Exception as e:
        return {"error": str(e), "function": "get_industry_classification"}


# ============================================================================
# 第五类：宏观与情绪
# ============================================================================

def get_bond_yield(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持国债收益率", "function": "get_bond_yield"}


def get_market_spot(date: str) -> Dict:
    """获取全市场行情快照"""
    try:
        stocks_df = get_all_securities(types=["stock"], date=date)
        if stocks_df is None or stocks_df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        stock_list = list(stocks_df.index[:500])  # 限制数量避免超时
        prices = get_price(stock_list, start_date=date, end_date=date,
                          frequency="1d", fields=["close", "volume", "money", "high", "low", "open"])

        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        df = prices.copy()
        df = df.rename(columns={"money": "amount"})

        # 补充估值
        try:
            vals = get_valuation(stock_list, start_date=date, end_date=date,
                                fields=["market_cap", "pe_ratio", "pb_ratio", "turnover_ratio"])
            if vals is not None and not vals.empty:
                for col in ["market_cap", "pe_ratio", "pb_ratio", "turnover_ratio"]:
                    if col in vals.columns:
                        # 按股票代码合并
                        for sym in stock_list:
                            try:
                                v = vals.xs(sym, level="code")
                                if not v.empty:
                                    df.loc[(slice(None), sym), col] = v[col].iloc[0]
                            except KeyError:
                                continue
        except Exception:
            pass

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_market_spot"}


def get_money_flow(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取资金流向"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_money_flow(jq_sym, start_date=start_date, end_date=end_date,
                           fields=["net_amount_main", "net_amount_xl", "net_amount_l",
                                  "net_amount_m", "net_amount_s"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df.rename(columns={
            "net_amount_main": "net_inflow",
            "net_amount_xl": "net_inflow_super",
            "net_amount_l": "net_inflow_large",
            "net_amount_m": "net_inflow_medium",
            "net_amount_s": "net_inflow_small",
        }))
    except Exception as e:
        return {"error": str(e), "function": "get_money_flow"}


def get_north_money(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持北向资金", "function": "get_north_money"}


def get_north_money_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}


def get_analyst_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取分析师预测"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_consensus_predict(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df.rename(columns={
            "predict_year": "year",
            "inst_num": "num_analysts",
            "eps_avg": "eps_mean",
            "eps_min": "eps_min",
            "eps_max": "eps_max",
        }))
    except Exception as e:
        return {"error": str(e), "function": "get_analyst_forecast"}


def get_shareholder_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取股东人数"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_num_shareholders(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = df.rename(columns={"share_holders": "num_shareholders", "avg_holdings": "avg_hold_shares"})
        if "num_shareholders" in df.columns:
            df["num_shareholders_change"] = df["num_shareholders"].pct_change()
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_shareholder_data"}


def get_macro_indicator(indicator_type: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 宏观数据支持有限", "function": "get_macro_indicator"}


# ============================================================================
# 第六类：辅助数据
# ============================================================================

def get_trading_calendar(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    """获取交易日历"""
    try:
        if count and not start_date:
            end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
            dates = get_trade_days(
                (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d'),
                end_dt
            )
            dates = sorted(list(dates))[-count:]
        else:
            dates = get_trade_days(start_date, end_date)
            dates = sorted(list(dates))

        date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
        return {"data": date_strs, "count": len(date_strs)}
    except Exception as e:
        return {"error": str(e), "function": "get_trading_calendar"}


def get_stock_info(symbol: str) -> Dict:
    """获取股票基本信息"""
    try:
        jq_sym = _normalize_symbol(symbol)
        info = get_security_info(jq_sym)
        if info is None:
            return {"error": f"Stock not found: {symbol}", "function": "get_stock_info"}

        return {"data": {
            "name": getattr(info, "display_name", None),
            "industry": None,
            "list_date": getattr(info, "start_date", None),
            "delist_date": getattr(info, "end_date", None),
            "special_name": None,
        }}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_info"}


def get_ah_premium(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持AH股溢价", "function": "get_ah_premium"}


def get_margin_trading(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取融资融券"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_mtss(jq_sym, start_date=start_date, end_date=end_date,
                     fields=["fin_value", "fin_buy_value", "fin_refund_value",
                            "sec_value", "sec_sell_value"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df.rename(columns={
            "fin_value": "margin_balance",
            "fin_buy_value": "margin_buy",
            "fin_refund_value": "margin_repay",
            "sec_value": "short_balance",
            "sec_sell_value": "short_sell",
        }))
    except Exception as e:
        return {"error": str(e), "function": "get_margin_trading"}


# ============================================================================
# 第七类：交易事件
# ============================================================================

def get_dragon_tiger_list(date: str) -> Dict:
    """获取龙虎榜"""
    try:
        df = get_billboard_list(start_date=date, end_date=date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_dragon_tiger_list"}


def get_dragon_tiger_summary(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取个股龙虎榜统计"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_billboard_list(stock_list=[jq_sym], start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_dragon_tiger_summary"}


def get_limit_up_pool(date: str) -> Dict:
    """获取涨停股池"""
    try:
        stocks = get_all_securities(types=["stock"], date=date)
        if stocks is None or stocks.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        stock_list = list(stocks.index[:500])
        df = get_price(stock_list, start_date=date, end_date=date,
                      frequency="1d", fields=["close", "high_limit"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = df[df["close"] >= df["high_limit"] * 0.999]
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_limit_up_pool"}


def get_limit_down_pool(date: str) -> Dict:
    """获取跌停股池"""
    try:
        stocks = get_all_securities(types=["stock"], date=date)
        if stocks is None or stocks.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        stock_list = list(stocks.index[:500])
        df = get_price(stock_list, start_date=date, end_date=date,
                      frequency="1d", fields=["close", "low_limit"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = df[df["close"] <= df["low_limit"] * 1.001]
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_limit_down_pool"}


def get_limit_stats(start_date: str = None, end_date: str = None) -> Dict:
    """获取涨跌停统计"""
    try:
        days = get_trade_days(start_date, end_date)
        if not days:
            return {"data": [], "columns": [], "shape": [0, 0]}
        results = []
        for d in days:
            d_str = d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10]
            try:
                up = get_limit_up_pool(d_str)
                down = get_limit_down_pool(d_str)
                up_count = up.get("shape", [0, 0])[0] if isinstance(up, dict) else 0
                down_count = down.get("shape", [0, 0])[0] if isinstance(down, dict) else 0
                results.append({"date": d_str, "limit_up_count": up_count, "limit_down_count": down_count})
            except Exception:
                continue
        df = pd.DataFrame(results)
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_limit_stats"}


def get_limit_list(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取个股涨跌停历史"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_price(jq_sym, start_date=start_date, end_date=end_date,
                      frequency="1d", fields=["close", "high_limit", "low_limit"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df["limit_type"] = ""
        df.loc[df["close"] >= df["high_limit"] * 0.999, "limit_type"] = "涨停"
        df.loc[df["close"] <= df["low_limit"] * 1.001, "limit_type"] = "跌停"
        df = df[df["limit_type"] != ""]
        df["limit_count"] = 1
        return _to_dict_with_date(df[["limit_type", "limit_count"]])
    except Exception as e:
        return {"error": str(e), "function": "get_limit_list"}


def get_block_deal(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取大宗交易"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_blocktrade(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_block_deal"}


def get_block_deal_summary(date: str) -> Dict:
    return {"error": "JoinQuant 不支持大宗交易汇总", "function": "get_block_deal_summary"}


# ============================================================================
# 第八类：公司事件
# ============================================================================

def get_equity_pledge(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取股权质押"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_pledge_info(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_equity_pledge"}


def get_restricted_release(start_date: str = None, end_date: str = None) -> Dict:
    """获取限售解禁"""
    try:
        stocks = get_all_securities(types=["stock"])
        if stocks is None or stocks.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        stock_list = list(stocks.index[:100])
        df = get_locked_shares(stock_list, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        if "code" in df.columns:
            df["symbol"] = df["code"].apply(_from_jq_symbol)
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_restricted_release"}


def get_goodwill_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取商誉"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_goodwill(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_goodwill_data"}


def get_repurchase_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取回购"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_buyback(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_repurchase_data"}


def get_performance_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取业绩预告"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_forcast(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_performance_forecast"}


def get_performance_express(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取业绩快报"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_express(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_performance_express"}


def get_institutional_research(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取机构调研"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_research_report(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_institutional_research"}


# ============================================================================
# 第九类：板块与概念
# ============================================================================

def get_concept_list() -> Dict:
    """获取概念列表"""
    try:
        df = get_concepts()
        if df is not None and not df.empty:
            return {"data": df.to_dict('records'), "columns": list(df.columns), "count": len(df)}
        return {"data": [], "count": 0}
    except Exception as e:
        return {"error": str(e), "function": "get_concept_list"}


def get_concept_constituents(concept_code: str) -> Dict:
    """获取概念成分股"""
    try:
        stocks = get_concept_stocks(concept_code)
        return {"data": [_from_jq_symbol(s) for s in stocks], "count": len(stocks)}
    except Exception as e:
        return {"error": str(e), "function": "get_concept_constituents"}


def get_stock_industry(symbol: str) -> Dict:
    """获取个股行业"""
    try:
        jq_sym = _normalize_symbol(symbol)
        industries = get_industry([jq_sym])
        info = industries.get(jq_sym, {})
        return {"data": {level: {
            "industry_name": info.get(level, {}).get("industry_name"),
            "industry_code": info.get(level, {}).get("industry_code"),
        } for level in ["sw_l1", "sw_l2", "sw_l3"]}}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_industry"}


def get_name_history(symbol: str) -> Dict:
    return {"error": "JoinQuant 不支持更名历史", "function": "get_name_history"}


def get_st_stocks() -> Dict:
    """获取ST股票列表"""
    try:
        stocks = get_all_securities(types=["stock"])
        if stocks is None or stocks.empty:
            return {"data": [], "count": 0}
        stock_list = list(stocks.index[:500])
        today = datetime.today().strftime('%Y-%m-%d')
        df = get_extras("is_st", stock_list, start_date=today, end_date=today, df=True)
        if df is None or df.empty:
            return {"data": [], "count": 0}
        st_list = [_from_jq_symbol(col) for col in df.columns if df[col].iloc[-1]]
        return {"data": st_list, "count": len(st_list)}
    except Exception as e:
        return {"error": str(e), "function": "get_st_stocks"}


# ============================================================================
# 第十类：基金与可转债
# ============================================================================

def get_etf_list() -> Dict:
    """获取ETF列表"""
    try:
        df = get_all_securities(types=["etf"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = df.reset_index().rename(columns={"index": "symbol"})
        return {"data": df.to_dict('records'), "columns": list(df.columns), "count": len(df)}
    except Exception as e:
        return {"error": str(e), "function": "get_etf_list"}


def get_etf_hist(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return get_index_daily(symbol, start_date, end_date)


def get_fund_nav(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取基金净值"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_extras("unit_net_value", [jq_sym], start_date=start_date, end_date=end_date, df=True)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df.rename(columns={jq_sym: "net_value"}))
    except Exception as e:
        return {"error": str(e), "function": "get_fund_nav"}


def get_convert_bond_list() -> Dict:
    """获取可转债列表"""
    try:
        df = get_all_securities(types=["convertible_bond"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = df.reset_index().rename(columns={"index": "symbol"})
        return {"data": df.to_dict('records'), "columns": list(df.columns), "count": len(df)}
    except Exception as e:
        return {"error": str(e), "function": "get_convert_bond_list"}


def get_convert_bond_hist(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return get_stock_daily(symbol, start_date, end_date)


def get_fund_portfolio(fund_code: str) -> Dict:
    """获取基金持仓"""
    try:
        jq_sym = _normalize_symbol(fund_code)
        q = query(finance.FUND_PORTFOLIO).filter(finance.FUND_PORTFOLIO.code == jq_sym)
        df = get_fundamentals(q)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_fund_portfolio"}


def get_lof_list() -> Dict:
    """获取LOF列表"""
    try:
        df = get_all_securities(types=["lof"])
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        df = df.reset_index().rename(columns={"index": "symbol"})
        return {"data": df.to_dict('records'), "columns": list(df.columns), "count": len(df)}
    except Exception as e:
        return {"error": str(e), "function": "get_lof_list"}


# ============================================================================
# 第十一类：宏观扩展（JoinQuant 不支持）
# ============================================================================

def get_cpi_data(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持CPI", "function": "get_cpi_data"}

def get_ppi_data(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持PPI", "function": "get_ppi_data"}

def get_pmi_index(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持PMI", "function": "get_pmi_index"}

def get_m2_supply(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持M2", "function": "get_m2_supply"}

def get_gdp(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持GDP", "function": "get_gdp"}

def get_gold_price(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持黄金价格", "function": "get_gold_price"}

def get_crude_oil(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持原油价格", "function": "get_crude_oil"}

def get_shibor_rate(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持Shibor", "function": "get_shibor_rate"}

def get_social_financing(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持社融", "function": "get_social_financing"}

def get_foreign_trade(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持外贸", "function": "get_foreign_trade"}

def get_currency_exchange_rate(start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持汇率", "function": "get_currency_exchange_rate"}

def get_macro_series(indicators: list = None, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持宏观指标", "function": "get_macro_series"}


# ============================================================================
# 第十二类：股东深度
# ============================================================================

def get_top_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持前十大股东", "function": "get_top_shareholders"}

def get_top10_float_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持前十大流通股东", "function": "get_top10_float_shareholders"}

def get_institution_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    return {"error": "JoinQuant 不支持机构持仓", "function": "get_institution_holdings"}

def get_shareholder_changes(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取股东增减持"""
    try:
        jq_sym = _normalize_symbol(symbol)
        df = get_shareholders(jq_sym, start_date=start_date, end_date=end_date)
        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_shareholder_changes"}


# ============================================================================
# 主入口
# ============================================================================

FUNCTION_MAP = {
    # 行情数据
    "get_stock_daily": get_stock_daily,
    "get_stock_daily_batch": get_stock_daily_batch,
    "get_stock_minute": get_stock_minute,
    "get_call_auction": get_call_auction,
    # 估值数据
    "get_valuation": get_valuation,
    "get_valuation_batch": get_valuation_batch,
    "get_index_valuation": get_index_valuation,
    # 财务数据
    "get_financial": get_financial,
    "get_finance_indicators": get_finance_indicators,
    "get_dividend": get_dividend,
    # 指数与行业
    "get_index_daily": get_index_daily,
    "get_index_components": get_index_components,
    "get_industry_daily": get_industry_daily,
    "get_industry_list": get_industry_list,
    "get_industry_classification": get_industry_classification,
    # 宏观与情绪
    "get_bond_yield": get_bond_yield,
    "get_market_spot": get_market_spot,
    "get_money_flow": get_money_flow,
    "get_north_money": get_north_money,
    "get_north_money_holdings": get_north_money_holdings,
    "get_analyst_forecast": get_analyst_forecast,
    "get_shareholder_data": get_shareholder_data,
    "get_macro_indicator": get_macro_indicator,
    # 辅助数据
    "get_trading_calendar": get_trading_calendar,
    "get_stock_info": get_stock_info,
    "get_ah_premium": get_ah_premium,
    "get_margin_trading": get_margin_trading,
    # 交易事件
    "get_dragon_tiger_list": get_dragon_tiger_list,
    "get_dragon_tiger_summary": get_dragon_tiger_summary,
    "get_limit_up_pool": get_limit_up_pool,
    "get_limit_down_pool": get_limit_down_pool,
    "get_limit_stats": get_limit_stats,
    "get_limit_list": get_limit_list,
    "get_block_deal": get_block_deal,
    "get_block_deal_summary": get_block_deal_summary,
    # 公司事件
    "get_equity_pledge": get_equity_pledge,
    "get_restricted_release": get_restricted_release,
    "get_goodwill_data": get_goodwill_data,
    "get_repurchase_data": get_repurchase_data,
    "get_performance_forecast": get_performance_forecast,
    "get_performance_express": get_performance_express,
    "get_institutional_research": get_institutional_research,
    # 板块与概念
    "get_concept_list": get_concept_list,
    "get_concept_constituents": get_concept_constituents,
    "get_stock_industry": get_stock_industry,
    "get_name_history": get_name_history,
    "get_st_stocks": get_st_stocks,
    # 基金与可转债
    "get_etf_list": get_etf_list,
    "get_etf_hist": get_etf_hist,
    "get_fund_nav": get_fund_nav,
    "get_convert_bond_list": get_convert_bond_list,
    "get_convert_bond_hist": get_convert_bond_hist,
    "get_fund_portfolio": get_fund_portfolio,
    "get_lof_list": get_lof_list,
    # 宏观扩展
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
    # 股东深度
    "get_top_shareholders": get_top_shareholders,
    "get_top10_float_shareholders": get_top10_float_shareholders,
    "get_institution_holdings": get_institution_holdings,
    "get_shareholder_changes": get_shareholder_changes,
}


def main(**kwargs):
    """主入口函数"""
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
        import traceback
        return {"error": str(e), "traceback": traceback.format_exc(), "function": function_name}


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        try:
            args = json.loads(sys.argv[1])
        except json.JSONDecodeError:
            args = {"function": sys.argv[1], **dict(arg.split('=') for arg in sys.argv[2:] if '=' in arg)}
    else:
        args = {}

    result = main(**args)
    print(json.dumps(result, ensure_ascii=False, default=str, indent=2))
