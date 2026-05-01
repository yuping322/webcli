#!/usr/bin/env python
"""
RiceQuant 数据获取执行器

在 RiceQuant Notebook 环境中运行，通过传参执行不同的数据获取函数。
用于被 JS CLI 调用，返回 JSON 格式的原始数据。

Usage:
    python ricequant_data_executor.py '{"function": "get_stock_daily", "symbol": "000001.XSHE", "count": 30}'
"""

import json
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Optional, List, Dict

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


def _parse_date(date_str) -> Optional[str]:
    """解析日期为字符串"""
    if date_str is None:
        return None
    if isinstance(date_str, (datetime, pd.Timestamp)):
        return pd.to_datetime(date_str).strftime('%Y-%m-%d')
    return str(date_str)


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
# 第一类：行情数据
# ============================================================================

def get_stock_daily(symbol: str, start_date: str = None, end_date: str = None,
                    count: int = None, adjust: str = "qfq") -> Dict:
    """获取单只股票的日线行情数据

    Args:
        symbol: 股票代码，如 "000001.XSHE"
        start_date: 开始日期，格式 "YYYY-MM-DD"
        end_date: 结束日期，格式 "YYYY-MM-DD"
        count: 获取最近 count 个交易日的数据
        adjust: 复权类型，"qfq"=前复权，"hfq"=后复权，"none"=不复权

    Returns:
        Dict with data, columns, shape
    """
    try:
        symbol = _normalize_symbol(symbol)

        # 确定日期范围
        if count and not start_date:
            dates = get_trading_calendar(count=count * 2)
            if len(dates) >= count:
                start_date = dates[-count].strftime('%Y-%m-%d')

        # 获取数据
        if count:
            fields = "open,close,high,low,volume,total_turnover"
            if adjust == "none":
                fields += ",limit_up,limit_down"
            bars = history_bars(symbol, count, "1d", fields, include_now=True)
        else:
            bars = get_price(symbol, start_date, end_date, "1d",
                           fields=["open", "close", "high", "low", "volume", "total_turnover"])

        if bars is None or len(bars) == 0:
            return {"data": [], "columns": [], "shape": [0, 0]}

        df = pd.DataFrame(bars)
        if 'date' not in df.columns and len(df) > 0:
            # history_bars 返回的是 numpy 数组，需要转换
            if len(df) > 0 and hasattr(bars, 'dtype') and bars.dtype.names:
                for name in bars.dtype.names:
                    if name not in df.columns:
                        df[name] = [b[name] for b in bars]

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_stock_daily"}


def get_stock_daily_batch(symbols: List[str], start_date: str = None,
                          end_date: str = None, count: int = None,
                          adjust: str = "qfq") -> Dict:
    """批量获取多只股票的日线行情数据"""
    results = {}
    for symbol in symbols:
        results[symbol] = get_stock_daily(symbol, start_date, end_date, count, adjust)
    return results


def get_stock_minute(symbol: str, date: str, freq: str = "5min") -> Dict:
    """获取分时行情数据（RiceQuant 不支持分钟级别，暂返回空）"""
    # RiceQuant Notebook 不支持分钟数据
    return {"error": "RiceQuant 不支持分钟级数据", "function": "get_stock_minute"}


def get_call_auction(symbol: str, date: str) -> Dict:
    """获取集合竞价数据（RiceQuant 不支持，暂返回空）"""
    return {"error": "RiceQuant 不支持集合竞价数据", "function": "get_call_auction"}


# ============================================================================
# 第二类：估值数据
# ============================================================================

def get_valuation(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取单只股票的估值数据"""
    try:
        symbol = _normalize_symbol(symbol)

        # 使用 get_factor 获取估值因子
        factors = ["pe_ratio", "pb_ratio", "ps_ratio", "pcf_ratio", "market_cap", "circulating_market_cap"]
        df = get_factor([symbol], factors, start_date=start_date, end_date=end_date or start_date)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_valuation"}


def get_valuation_batch(symbols: List[str], start_date: str = None, end_date: str = None) -> Dict:
    """批量获取多只股票的估值数据"""
    results = {}
    for symbol in symbols:
        results[symbol] = get_valuation(symbol, start_date, end_date)
    return results


def get_index_valuation(index_symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取指数的估值数据（RiceQuant 不直接支持指数估值）"""
    try:
        # 使用 get_fundamentals 查询指数 PE/PB
        try:
            from rqdatac.fundamentals import eod_derivative_indicator
        except ImportError:
            from fundamentals import eod_derivative_indicator

        q = query(eod_derivative_indicator.pe_ratio,
                  eod_derivative_indicator.pb_ratio)
        df = get_fundamentals(q, end_date or start_date)

        if df is None or df.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_valuation"}


# ============================================================================
# 第三类：财务数据
# ============================================================================

def get_financial(symbol: str, table: str = "income", period: str = "quarterly") -> Dict:
    """获取财务报表数据

    Args:
        symbol: 股票代码
        table: "income" | "balance" | "cashflow"
        period: "quarterly" | "annual" | "ttm"
    """
    try:
        symbol = _normalize_symbol(symbol)

        # 根据 table 类型选择不同的 fundamentals 查询
        try:
            from rqdatac.fundamentals import income_statement, balance_sheet, cash_flow_statement
            from rqdatac import fundamentals
        except ImportError:
            from fundamentals import income_statement, balance_sheet, cash_flow_statement
            import fundamentals

        if table == "income":
            q = query(income_statement)
        elif table == "balance":
            q = query(balance_sheet)
        elif table == "cashflow":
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
    """获取财务指标数据"""
    try:
        symbol = _normalize_symbol(symbol)

        try:
            from rqdatac.fundamentals import financial_indicator
        except ImportError:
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
            return {"data": [], "columns": [], "shape": [0, 0]}

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_finance_indicators"}


def get_dividend(symbol: str) -> Dict:
    """获取分红送转数据（RiceQuant 不直接支持）"""
    return {"error": "RiceQuant 不支持分红送转数据", "function": "get_dividend"}


# ============================================================================
# 第四类：指数与行业
# ============================================================================

def get_index_daily(symbol: str, start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    """获取指数的日线行情数据"""
    try:
        if count:
            bars = history_bars(symbol, count, "1d", "close,volume,total_turnover", include_now=True)
        else:
            bars = get_price(symbol, start_date, end_date, "1d",
                           fields=["open", "close", "high", "low", "volume", "total_turnover"])

        if bars is None or len(bars) == 0:
            return {"data": [], "columns": [], "shape": [0, 0]}

        df = pd.DataFrame(bars)
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_index_daily"}


def get_index_components(index_symbol: str, date: str = None) -> Dict:
    """获取指数在指定日期的成分股列表"""
    try:
        stocks = index_components(index_symbol, date)
        return {"data": stocks, "count": len(stocks)}
    except Exception as e:
        return {"error": str(e), "function": "get_index_components"}


def get_industry_daily(industry_name: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取行业指数的日线行情数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持行业指数日线", "function": "get_industry_daily"}


def get_industry_list(level: str = "sw_l1") -> Dict:
    """获取行业分类列表（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持行业列表", "function": "get_industry_list"}


def get_industry_classification(symbols: List[str], level: str = "sw_l1") -> Dict:
    """获取股票的行业分类信息（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持行业分类", "function": "get_industry_classification"}


# ============================================================================
# 第五类：宏观与情绪
# ============================================================================

def get_bond_yield(start_date: str = None, end_date: str = None) -> Dict:
    """获取国债收益率曲线数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持国债收益率", "function": "get_bond_yield"}


def get_market_spot(date: str) -> Dict:
    """获取指定日期的全市场行情快照"""
    try:
        # 获取全市场股票
        all_stocks = all_instruments(type='Stock')
        stock_list = all_stocks['order_book_id'].head(100).tolist()  # 限制数量

        # 批量获取价格
        prices = get_price(stock_list, date, date, "1d",
                          fields=["close", "volume", "total_turnover", "turnover_rate"])

        if prices is None or prices.empty:
            return {"data": [], "columns": [], "shape": [0, 0]}

        df = prices.copy()
        if 'code' in df.columns:
            df = df.rename(columns={'code': 'symbol'})

        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_market_spot"}


def get_money_flow(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取资金流向数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持资金流向", "function": "get_money_flow"}


def get_north_money(start_date: str = None, end_date: str = None) -> Dict:
    """获取北向资金数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持北向资金", "function": "get_north_money"}


def get_north_money_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取北向资金持仓数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持北向资金持仓", "function": "get_north_money_holdings"}


def get_analyst_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取分析师盈利预测数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持分析师预测", "function": "get_analyst_forecast"}


def get_shareholder_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取股东人数数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持股东数据", "function": "get_shareholder_data"}


def get_macro_indicator(indicator_type: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取宏观经济指标数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持宏观数据", "function": "get_macro_indicator"}


# ============================================================================
# 第六类：辅助数据
# ============================================================================

def get_trading_calendar(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    """获取交易日历"""
    try:
        if count and not start_date:
            end_dt = end_date or datetime.today().strftime('%Y-%m-%d')
            start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d')
            dates = get_trading_dates(start_dt, end_dt)
            dates = sorted(list(dates))[-count:]
        else:
            _start = start_date or (pd.Timestamp.today() - pd.Timedelta(days=365)).strftime('%Y-%m-%d')
            _end = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
            dates = get_trading_dates(_start, _end)
            dates = sorted(list(dates))

        date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
        return {"data": date_strs, "count": len(date_strs)}
    except Exception as e:
        return {"error": str(e), "function": "get_trading_calendar"}


def get_trade_days(start_date: str = None, end_date: str = None, count: int = None) -> Dict:
    """获取交易日列表（同 get_trading_calendar）"""
    try:
        _start = start_date
        _end = end_date
        if not _start and not _end:
            _end = pd.Timestamp.today().strftime('%Y-%m-%d')
            _start = (pd.Timestamp(_end) - pd.Timedelta(days=365)).strftime('%Y-%m-%d')
        elif not _start:
            _start = (pd.Timestamp(_end) - pd.Timedelta(days=365)).strftime('%Y-%m-%d')
        elif not _end:
            _end = pd.Timestamp.today().strftime('%Y-%m-%d')

        dates = get_trading_dates(_start, _end)
        dates = sorted(list(dates))
        if count:
            dates = dates[-count:]

        date_strs = [d.strftime('%Y-%m-%d') if hasattr(d, 'strftime') else str(d)[:10] for d in dates]
        return {"data": date_strs, "count": len(date_strs)}
    except Exception as e:
        return {"error": str(e), "function": "get_trade_days"}


def get_stock_info(symbol: str) -> Dict:
    """获取单只股票的基本信息"""
    try:
        symbol = _normalize_symbol(symbol)
        all_stocks = all_instruments(type='Stock')
        match = all_stocks[all_stocks['order_book_id'] == symbol]

        if not match.empty:
            info = match.iloc[0].to_dict()
            # 处理日期字段
            for k, v in info.items():
                if isinstance(v, (datetime, pd.Timestamp)):
                    info[k] = v.strftime('%Y-%m-%d')
            return {"data": info}
        else:
            return {"error": f"Stock not found: {symbol}", "function": "get_stock_info"}
    except Exception as e:
        return {"error": str(e), "function": "get_stock_info"}


def get_ah_premium(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取AH股溢价数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持AH股溢价", "function": "get_ah_premium"}


def get_margin_trading(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取融资融券数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持融资融券", "function": "get_margin_trading"}


# ============================================================================
# 第七类：交易事件
# ============================================================================

def get_dragon_tiger_list(date: str) -> Dict:
    """获取龙虎榜明细数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_list"}


def get_dragon_tiger_summary(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取个股龙虎榜统计数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持龙虎榜", "function": "get_dragon_tiger_summary"}


def get_limit_up_pool(date: str) -> Dict:
    """获取涨停股池（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持涨停池", "function": "get_limit_up_pool"}


def get_limit_down_pool(date: str) -> Dict:
    """获取跌停股池（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持跌停池", "function": "get_limit_down_pool"}


def get_limit_stats(start_date: str = None, end_date: str = None) -> Dict:
    """获取涨跌停统计数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持涨跌停统计", "function": "get_limit_stats"}


def get_limit_list(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取个股涨跌停历史列表（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持涨跌停历史", "function": "get_limit_list"}


def get_block_deal(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取大宗交易数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持大宗交易", "function": "get_block_deal"}


def get_block_deal_summary(date: str) -> Dict:
    """获取大宗交易汇总（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持大宗交易汇总", "function": "get_block_deal_summary"}


# ============================================================================
# 第八类：公司事件
# ============================================================================

def get_equity_pledge(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取股权质押数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持股权质押", "function": "get_equity_pledge"}


def get_restricted_release(start_date: str = None, end_date: str = None) -> Dict:
    """获取限售解禁数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持限售解禁", "function": "get_restricted_release"}


def get_goodwill_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取商誉数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持商誉数据", "function": "get_goodwill_data"}


def get_repurchase_data(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取回购数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持回购数据", "function": "get_repurchase_data"}


def get_performance_forecast(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取业绩预告数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持业绩预告", "function": "get_performance_forecast"}


def get_performance_express(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取业绩快报数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持业绩快报", "function": "get_performance_express"}


def get_institutional_research(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取机构调研数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持机构调研", "function": "get_institutional_research"}


# ============================================================================
# 第九类：板块与概念
# ============================================================================

def get_concept_list() -> Dict:
    """获取概念板块列表（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持概念板块", "function": "get_concept_list"}


def get_concept_constituents(concept_code: str) -> Dict:
    """获取概念板块成分股（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持概念板块", "function": "get_concept_constituents"}


def get_stock_industry(symbol: str) -> Dict:
    """获取个股行业信息（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持个股行业信息", "function": "get_stock_industry"}


def get_name_history(symbol: str) -> Dict:
    """获取股票更名历史（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持股票更名历史", "function": "get_name_history"}


def get_st_stocks() -> Dict:
    """获取ST股票列表"""
    try:
        all_stocks = all_instruments(type='Stock')
        st_stocks = all_stocks[all_stocks['symbol'].str.contains('ST|\\*ST', na=False)]
        result = st_stocks['order_book_id'].tolist()
        return {"data": result, "count": len(result)}
    except Exception as e:
        return {"error": str(e), "function": "get_st_stocks"}


# ============================================================================
# 第十类：基金与可转债
# ============================================================================

def get_etf_list() -> Dict:
    """获取ETF列表"""
    try:
        etfs = all_instruments(type='ETF')
        return _to_dict_with_date(etfs)
    except Exception as e:
        return {"error": str(e), "function": "get_etf_list"}


def get_etf_hist(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取ETF历史行情（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持ETF历史行情", "function": "get_etf_hist"}


def get_fund_nav(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取基金净值历史（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持基金净值", "function": "get_fund_nav"}


def get_convert_bond_list() -> Dict:
    """获取可转债列表"""
    try:
        bonds = all_instruments(type='ConvertibleBond')
        return _to_dict_with_date(bonds)
    except Exception as e:
        return {"error": str(e), "function": "get_convert_bond_list"}


def get_convert_bond_hist(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取可转债历史行情（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持可转债历史行情", "function": "get_convert_bond_hist"}


def get_fund_portfolio(fund_code: str) -> Dict:
    """获取基金持仓数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持基金持仓", "function": "get_fund_portfolio"}


def get_lof_list() -> Dict:
    """获取LOF基金列表（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持LOF列表", "function": "get_lof_list"}


# ============================================================================
# 第十一类：宏观扩展
# ============================================================================

def get_cpi_data(start_date: str = None, end_date: str = None) -> Dict:
    """获取CPI数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持CPI数据", "function": "get_cpi_data"}


def get_ppi_data(start_date: str = None, end_date: str = None) -> Dict:
    """获取PPI数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持PPI数据", "function": "get_ppi_data"}


def get_pmi_index(start_date: str = None, end_date: str = None) -> Dict:
    """获取PMI指数（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持PMI数据", "function": "get_pmi_index"}


def get_m2_supply(start_date: str = None, end_date: str = None) -> Dict:
    """获取M2货币供应量（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持M2数据", "function": "get_m2_supply"}


def get_gdp(start_date: str = None, end_date: str = None) -> Dict:
    """获取GDP数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持GDP数据", "function": "get_gdp"}


def get_gold_price(start_date: str = None, end_date: str = None) -> Dict:
    """获取黄金价格（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持黄金价格", "function": "get_gold_price"}


def get_crude_oil(start_date: str = None, end_date: str = None) -> Dict:
    """获取原油价格（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持原油价格", "function": "get_crude_oil"}


def get_shibor_rate(start_date: str = None, end_date: str = None) -> Dict:
    """获取Shibor利率（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持Shibor利率", "function": "get_shibor_rate"}


def get_social_financing(start_date: str = None, end_date: str = None) -> Dict:
    """获取社会融资规模（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持社会融资规模", "function": "get_social_financing"}


def get_foreign_trade(start_date: str = None, end_date: str = None) -> Dict:
    """获取外贸数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持外贸数据", "function": "get_foreign_trade"}


def get_currency_exchange_rate(start_date: str = None, end_date: str = None) -> Dict:
    """获取汇率数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持汇率数据", "function": "get_currency_exchange_rate"}


def get_macro_series(indicators: List[str], start_date: str = None, end_date: str = None) -> Dict:
    """获取多个宏观经济指标（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持宏观指标", "function": "get_macro_series"}


# ============================================================================
# 第十二类：股东深度
# ============================================================================

def get_top_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取前十大股东数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持前十大股东", "function": "get_top_shareholders"}


def get_top10_float_shareholders(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取前十大流通股东（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持前十大流通股东", "function": "get_top10_float_shareholders"}


def get_institution_holdings(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取机构持仓数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持机构持仓", "function": "get_institution_holdings"}


def get_shareholder_changes(symbol: str, start_date: str = None, end_date: str = None) -> Dict:
    """获取股东增减持数据（RiceQuant 不支持）"""
    return {"error": "RiceQuant 不支持股东增减持", "function": "get_shareholder_changes"}


# ============================================================================
# 通用工具函数
# ============================================================================

def get_all_securities(types: List[str] = None, date: str = None) -> Dict:
    """获取所有证券列表（使用 all_instruments 替代）"""
    try:
        type_map = {
            'stock': 'Stock', 'etf': 'ETF', 'index': 'Index',
            'convertible_bond': 'ConvertibleBond', 'fund': 'Fund', 'future': 'Future'
        }
        if types and len(types) == 1:
            rq_type = type_map.get(types[0], types[0])
            df = all_instruments(type=rq_type)
        else:
            df = all_instruments()
        return _to_dict_with_date(df)
    except Exception as e:
        return {"error": str(e), "function": "get_all_securities"}


# ============================================================================
# 主入口
# ============================================================================

# 函数映射表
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
    "get_trade_days": get_trade_days,
    "get_all_securities": get_all_securities,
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
        return {"error": str(e), "function": function_name}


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
    print(json.dumps(result, ensure_ascii=False, default=str))