#!/usr/bin/env python
"""
BigQuant 数据获取执行器

在 BigQuant Notebook 环境中运行，通过传参执行不同的数据获取函数。
用于被 JS CLI 调用，返回 JSON 格式的原始数据。

Usage:
    python bigquant_data_executor.py '{"function": "get_stock_daily", "symbol": "000001.SZ", "count": 30}'
"""

import json
import os
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any

import dai


def _to_dict(df: pd.DataFrame) -> Dict:
    """统一的 DataFrame 转换函数"""
    if df is None or df.empty:
        return {"data": [], "columns": [], "shape": [0, 0]}
    df = df.copy()
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    elif isinstance(df.index, pd.DatetimeIndex):
        df = df.reset_index().rename(columns={'index': 'date'})
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    return {
        "data": df.to_dict('records'),
        "columns": list(df.columns),
        "shape": list(df.shape)
    }


def _to_list(items) -> Dict:
    """统一的列表转换函数"""
    if items is None:
        return {"data": [], "count": 0}
    items = sorted(list(items))
    date_strs = []
    for d in items:
        if hasattr(d, 'strftime'):
            date_strs.append(d.strftime('%Y-%m-%d'))
        else:
            date_strs.append(str(d))
    return {"data": date_strs, "count": len(date_strs)}


class BigQuantDataExecutor:
    def __init__(self):
        self.name = "BigQuant"
        self.version = "1.0"

    # ===== 行情数据 =====
    
    def get_stock_daily(self, symbol: str = '000001.SZ', start_date: Optional[str] = None,
                        end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取股票日线行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        q = f"""
        SELECT date, instrument, open, high, low, close, volume, amount, pre_close, change_ratio, turn, upper_limit, lower_limit, deal_number
        FROM cn_stock_bar1d
        WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
        ORDER BY date DESC
        LIMIT {count}
        """
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            df = df.sort_values('date').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_stock_daily_batch(self, symbols: List[str] = None, start_date: Optional[str] = None,
                              end_date: Optional[str] = None, count: int = 5) -> Dict:
        """批量获取股票日线行情"""
        if symbols is None:
            symbols = ['000001.SZ', '000002.SZ']
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        inst_str = "','".join(symbols)
        q = f"""
        SELECT date, instrument, open, high, low, close, volume, amount
        FROM cn_stock_bar1d
        WHERE instrument IN ('{inst_str}') AND date >= '{start_date}' AND date <= '{end_date}'
        ORDER BY date, instrument
        LIMIT {count * len(symbols)}
        """
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            df = df.sort_values(['instrument', 'date']).reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_stock_minute(self, symbol: str = '000001.SZ', date: Optional[str] = None,
                        count: int = 100) -> Dict:
        """获取股票分时行情"""
        if not date:
            date = datetime.today().strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, time, instrument, open, high, low, close, volume, amount
            FROM cn_stock_bar1m
            WHERE instrument = '{symbol}' AND date = '{date}'
            ORDER BY time
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            try:
                q = f"""
                SELECT date, time, instrument, open, high, low, close, volume, amount
                FROM cn_stock_bar5m
                WHERE instrument = '{symbol}' AND date = '{date}'
                ORDER BY time
                LIMIT {count}
                """
                df = dai.query(q).df()
            except Exception:
                df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 估值数据 =====
    
    def get_valuation(self, symbol: str = '000001.SZ', start_date: Optional[str] = None,
                      end_date: str = '2024-01-02') -> Dict:
        """获取股票估值数据"""
        if start_date:
            q = f"SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio FROM cn_stock_valuation WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}' ORDER BY date"
        else:
            q = f"SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio FROM cn_stock_valuation WHERE instrument = '{symbol}' AND date = '{end_date}'"
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_index_valuation(self, index_symbol: str = '000300.SH',
                            end_date: str = '2024-01-02') -> Dict:
        """获取指数估值数据"""
        try:
            q = f"""
            SELECT date, instrument, pe_ttm, pb, total_market_cap, float_market_cap
            FROM cn_stock_valuation
            WHERE date = '{end_date}' AND instrument IN (
                SELECT instrument FROM cn_index_components WHERE index_code = '{index_symbol}'
            )
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 指数数据 =====
    
    def get_index_daily(self, symbol: str = '000300.SH', start_date: Optional[str] = None,
                        end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取指数日线行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, instrument, open, high, low, close, volume, amount
            FROM cn_index_bar1d
            WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
            ORDER BY date DESC
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_index_components(self, index_symbol: str = '000300.SH') -> Dict:
        """获取指数成分股"""
        try:
            q = f"SELECT instrument FROM cn_index_components WHERE index_code = '{index_symbol}'"
            df = dai.query(q, full_db_scan=True).df()
        except Exception:
            try:
                q = f"SELECT instrument FROM index_components WHERE index_code = '{index_symbol}'"
                df = dai.query(q, full_db_scan=True).df()
            except Exception:
                q = "SELECT DISTINCT instrument FROM cn_stock_valuation ORDER BY instrument"
                df = dai.query(q, full_db_scan=True).df()
        
        stocks = df['instrument'].dropna().unique().tolist()
        return {"data": stocks, "count": len(stocks)}

    def get_index_list(self) -> Dict:
        """获取指数列表"""
        try:
            q = "SELECT date, instrument, name FROM cn_index_instruments LIMIT 500"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date', ascending=False).drop_duplicates('instrument').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 交易日历 =====
    
    def get_trading_calendar(self, start_date: Optional[str] = None,
                             end_date: Optional[str] = None, count: int = 10) -> Dict:
        """获取交易日历"""
        if not start_date:
            end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
            start_dt = (pd.Timestamp(end_dt) - pd.Timedelta(days=count * 2)).strftime('%Y-%m-%d')
        else:
            start_dt = start_date
            end_dt = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
        
        q = f"SELECT DISTINCT date FROM cn_stock_bar1d WHERE date >= '{start_dt}' AND date <= '{end_dt}' ORDER BY date"
        df = dai.query(q).df()
        dates = df['date'].astype(str).tolist()
        dates = dates[-count:] if count else dates
        return {"data": dates, "count": len(dates)}

    def get_trade_days(self, start_date: Optional[str] = None,
                       end_date: Optional[str] = None, count: int = 10) -> Dict:
        """获取交易日列表（别名）"""
        return self.get_trading_calendar(start_date, end_date, count)

    # ===== 股票信息 =====
    
    def get_stock_info(self, symbol: str = '000001.SZ') -> Dict:
        """获取股票基本信息"""
        df = dai.query(f"SELECT date, instrument, name, type FROM cn_stock_instruments WHERE instrument = '{symbol}'", filters={"date": ["2024-01-02"]}).df()
        if df is not None and not df.empty:
            info = df.iloc[0].to_dict()
            return {"data": info}
        else:
            df2 = dai.query(f"SELECT * FROM cn_stock_instruments WHERE instrument = '{symbol}'", full_db_scan=True).df()
            if df2 is not None and not df2.empty:
                info = df2.iloc[0].to_dict()
                return {"data": info}
            else:
                return {"data": {}}

    def get_all_securities(self, types: List[str] = None, count: int = 500) -> Dict:
        """获取所有证券列表"""
        if types is None:
            types = ['stock']
        type_filter = "','".join(types)
        
        try:
            q = f"SELECT date, instrument, name, type FROM cn_stock_instruments WHERE type IN ('{type_filter}') LIMIT {count}"
            df = dai.query(q, filters={"date": ["2024-01-01", "2024-12-31"]}).df()
        except Exception:
            df = None
        
        if df is None or df.empty:
            try:
                q = f"SELECT date, instrument, name, type FROM cn_stock_instruments WHERE type IN ('{type_filter}') LIMIT {count}"
                df = dai.query(q, full_db_scan=True).df()
            except Exception:
                df = None
        
        if df is not None and not df.empty:
            result = _to_dict(df)
            result["count"] = len(df)
            return result
        return {"data": [], "columns": [], "shape": [0, 0], "count": 0}

    def get_stock_list(self, page: int = 1, page_size: int = 100) -> Dict:
        """分页获取股票列表"""
        try:
            q = f"SELECT date, instrument, name, type FROM cn_stock_instruments LIMIT {page_size} OFFSET {(page-1)*page_size}"
            df = dai.query(q, filters={"date": ["2024-01-01", "2024-12-31"]}).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            result = _to_dict(df)
            result["page"] = page
            result["page_size"] = page_size
            return result
        return {"data": [], "columns": [], "shape": [0, 0], "page": page, "page_size": page_size}

    # ===== 行业数据 =====
    
    def get_industry_list(self) -> Dict:
        """获取行业分类列表"""
        try:
            df = dai.query("SELECT DISTINCT industry FROM cn_stock_industry ORDER BY industry", full_db_scan=True).df()
            industries = df['industry'].dropna().unique().tolist()
            return {"data": industries, "count": len(industries)}
        except Exception:
            return {"data": ["hs2023", "sw2021", "sw2014", "cs"], "count": 4, "note": "行业分类系统列表"}

    def get_industry_classification(self, symbols: List[str] = None) -> Dict:
        """获取股票行业分类"""
        if symbols is None:
            symbols = ['000001.SZ', '000002.SZ', '600519.SH']
        try:
            df = dai.query("SELECT * FROM cn_stock_industry LIMIT 3", full_db_scan=True).df()
            cols = list(df.columns)
            return {"data": [], "count": 0, "columns": cols, "note": "cn_stock_industry无instrument字段，仅包含行业分类体系"}
        except Exception as e:
            return {"error": str(e), "function": "get_industry_classification"}

    def get_stock_industry(self, symbol: str = '000001.SZ') -> Dict:
        """获取个股行业信息"""
        try:
            df = dai.query("SELECT * FROM cn_stock_industry LIMIT 1", full_db_scan=True).df()
            cols = list(df.columns)
            return {"data": {}, "note": "cn_stock_industry无instrument字段，无法按股票查询行业", "columns": cols}
        except Exception as e:
            return {"error": str(e), "function": "get_stock_industry"}

    # ===== 财务数据 =====
    
    def get_financial(self, symbol: str = '000001.SZ', table: str = 'balance_sheet',
                     start_date: str = '2020-01-01', end_date: str = '2024-12-31') -> Dict:
        """获取财务报表数据"""
        table_map = {
            "balance_sheet": "cn_stock_balance_sheet",
            "income": "cn_stock_income_statement",
            "income_statement": "cn_stock_income_statement",
            "cash_flow": "cn_stock_cash_flow",
            "cashflow": "cn_stock_cash_flow"
        }
        tbl = table_map.get(table, "cn_stock_balance_sheet")
        
        try:
            q = f"SELECT * FROM {tbl} WHERE instrument = '{symbol}'"
            df = dai.query(q, filters={"date": [start_date, end_date]}).df()
            if df is not None and not df.empty:
                df = df.sort_values('date', ascending=False).reset_index(drop=True)
                return _to_dict(df)
            else:
                return {"data": [], "columns": [], "shape": [0, 0]}
        except Exception as e:
            return {"error": str(e), "function": "get_financial"}

    def get_finance_indicators(self, symbol: str = '000001.SZ',
                               start_date: str = '2020-01-01', end_date: str = '2024-12-31') -> Dict:
        """获取财务指标数据（当前平台未开放此表）"""
        try:
            q = f"SELECT date, instrument FROM cn_stock_financial_indicator WHERE instrument = '{symbol}'"
            df = dai.query(q, filters={"date": [start_date, end_date]}).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            return {"data": [], "columns": [], "shape": [0, 0], "note": "暂无数据"}
        except Exception:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "财务指标表(cn_stock_financial_indicator)在当前环境不可用，建议使用 get_financial 获取原始财务报表自行计算"}

    def get_dividend(self, symbol: str = '000001.SZ') -> Dict:
        """获取分红送转数据"""
        try:
            q = f"SELECT * FROM cn_stock_dividend WHERE instrument = '{symbol}' ORDER BY date DESC"
            df = dai.query(q, full_db_scan=True).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            else:
                return {"data": [], "columns": [], "shape": [0, 0]}
        except Exception as e:
            return {"error": str(e), "function": "get_dividend"}

    # ===== 市场数据 =====
    
    def get_market_spot(self, date: Optional[str] = None, count: int = 50) -> Dict:
        """获取全市场行情快照"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        q = f"""
        SELECT instrument, open, high, low, close, volume, amount, change_ratio, turn
        FROM cn_stock_bar1d
        WHERE date = '{date}'
        ORDER BY volume DESC
        LIMIT {count}
        """
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_money_flow(self, symbol: str = '000001.SZ', start_date: Optional[str] = None,
                       end_date: Optional[str] = None) -> Dict:
        """获取资金流向数据（需标准版权限）"""
        if not start_date:
            end_date = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
            start_date = (pd.Timestamp(end_date) - pd.Timedelta(days=30)).strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT * FROM cn_stock_moneyflow WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}' ORDER BY date"
            df = dai.query(q).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            return {"data": [], "columns": [], "shape": [0, 0], "note": "暂无数据"}
        except Exception:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "资金流向数据(cn_stock_moneyflow)需要 BigQuant 标准版权限，当前环境无法访问"}

    def get_shareholder_data(self, symbol: str = '000001.SZ') -> Dict:
        """获取股东数据（当前平台未开放此表）"""
        try:
            q = f"SELECT * FROM cn_stock_holder WHERE instrument = '{symbol}' ORDER BY date DESC"
            df = dai.query(q, full_db_scan=True).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            return {"data": [], "columns": [], "shape": [0, 0], "note": "暂无数据"}
        except Exception:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "股东数据表(cn_stock_holder)在当前环境不可用"}

    def get_suspend_data(self, symbol: str = '', start_date: str = '', end_date: str = '') -> Dict:
        """获取停牌数据"""
        where_clauses = []
        if symbol:
            where_clauses.append(f"instrument = '{symbol}'")
        if start_date:
            where_clauses.append(f"date >= '{start_date}'")
        if end_date:
            where_clauses.append(f"date <= '{end_date}'")
        
        where = ""
        if where_clauses:
            where = "WHERE " + " AND ".join(where_clauses)
        
        try:
            q = f"SELECT * FROM cn_stock_suspend {where} ORDER BY date DESC"
            df = dai.query(q, full_db_scan=True).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            else:
                return {"data": [], "columns": [], "shape": [0, 0]}
        except Exception as e:
            return {"error": str(e), "function": "get_suspend_data"}

    # ===== 涨跌停数据 =====
    
    def get_limit_up_pool(self, date: Optional[str] = None) -> Dict:
        """获取涨停股池"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        q = f"""
        SELECT instrument, open, high, low, close, volume, amount, pre_close, change_ratio, upper_limit
        FROM cn_stock_bar1d
        WHERE date = '{date}' AND close >= upper_limit * 0.999
        ORDER BY volume DESC
        """
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_limit_down_pool(self, date: Optional[str] = None) -> Dict:
        """获取跌停股池"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        q = f"""
        SELECT instrument, open, high, low, close, volume, amount, pre_close, change_ratio, lower_limit
        FROM cn_stock_bar1d
        WHERE date = '{date}' AND close <= lower_limit * 1.001
        ORDER BY volume DESC
        """
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_limit_up_stats(self, date: Optional[str] = None) -> Dict:
        """获取涨停统计"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT COUNT(*) as total_count, SUM(CASE WHEN close = upper_limit AND close > pre_close THEN 1 ELSE 0 END) as limit_up_count, SUM(CASE WHEN close >= pre_close * 1.07 AND close < upper_limit THEN 1 ELSE 0 END) as near_limit_up_count FROM cn_stock_bar1d WHERE date = '{date}' AND upper_limit > 0"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return {"data": df.to_dict('records')[0], "columns": list(df.columns), "shape": list(df.shape)}
        return {"data": {}, "columns": [], "shape": [0, 0]}

    def get_limit_down_stats(self, date: Optional[str] = None) -> Dict:
        """获取跌停统计"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT COUNT(*) as total_count, SUM(CASE WHEN close = lower_limit AND close < pre_close THEN 1 ELSE 0 END) as limit_down_count, SUM(CASE WHEN close <= pre_close * 0.93 AND close > lower_limit THEN 1 ELSE 0 END) as near_limit_down_count FROM cn_stock_bar1d WHERE date = '{date}' AND lower_limit > 0"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return {"data": df.to_dict('records')[0], "columns": list(df.columns), "shape": list(df.shape)}
        return {"data": {}, "columns": [], "shape": [0, 0]}

    def get_daily_market_summary(self, date: Optional[str] = None) -> Dict:
        """获取每日市场汇总"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT
                COUNT(*) as total_stocks,
                SUM(CASE WHEN change_ratio > 0 THEN 1 ELSE 0 END) as up_count,
                SUM(CASE WHEN change_ratio < 0 THEN 1 ELSE 0 END) as down_count,
                SUM(CASE WHEN change_ratio = 0 THEN 1 ELSE 0 END) as flat_count,
                AVG(change_ratio) as avg_change_ratio,
                SUM(amount) as total_amount,
                AVG(turn) as avg_turnover
            FROM cn_stock_bar1d
            WHERE date = '{date}'
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return {"data": df.to_dict('records')[0], "columns": list(df.columns), "shape": list(df.shape)}
        return {"data": {}, "columns": [], "shape": [0, 0]}

    # ===== 融资融券 =====
    
    def get_margin_trading(self, symbol: str = '000001.SZ', start_date: Optional[str] = None,
                          end_date: Optional[str] = None) -> Dict:
        """获取融资融券数据（当前平台未开放此表）"""
        if not start_date:
            end_date = end_date or pd.Timestamp.today().strftime('%Y-%m-%d')
            start_date = (pd.Timestamp(end_date) - pd.Timedelta(days=60)).strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT * FROM cn_stock_margin WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}' ORDER BY date"
            df = dai.query(q).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            return {"data": [], "columns": [], "shape": [0, 0], "note": "暂无数据"}
        except Exception:
            return {"data": [], "columns": [], "shape": [0, 0], "note": "融资融券数据表(cn_stock_margin)在当前环境不可用"}

    # ===== 概念板块 =====
    
    def get_concept_list(self) -> Dict:
        """获取概念板块列表"""
        try:
            df = dai.query("SELECT DISTINCT concept_name, concept_code FROM cn_stock_concept ORDER BY concept_name", full_db_scan=True).df()
            if df is not None and not df.empty:
                records = df.to_dict('records')
                return {"data": records, "count": len(records)}
            else:
                return {"data": [], "count": 0}
        except Exception:
            return {"data": [], "count": 0}

    def get_concept_constituents(self, concept_code: str = '') -> Dict:
        """获取概念板块成分股（当前平台未开放此表）"""
        try:
            q = f"SELECT instrument, concept_name, concept_code FROM cn_stock_concept WHERE concept_code = '{concept_code}'"
            df = dai.query(q, full_db_scan=True).df()
            if df is not None and not df.empty:
                stocks = df['instrument'].unique().tolist()
                return {"data": stocks, "count": len(stocks), "concept": concept_code}
            return {"data": [], "count": 0, "note": "暂无数据"}
        except Exception:
            return {"data": [], "count": 0, "note": "概念板块成分股表(cn_stock_concept)在当前环境不可用"}

    # ===== ST股票 =====
    
    def get_st_stocks(self) -> Dict:
        """获取ST股票列表"""
        try:
            q = "SELECT instrument, name FROM cn_stock_instruments WHERE name LIKE '%ST%' OR name LIKE '%*%' OR name LIKE '退%'"
            df = dai.query(q, full_db_scan=True).df()
            if df is not None and not df.empty:
                result = _to_dict(df)
                result["count"] = len(df)
                return result
            else:
                return {"data": [], "columns": [], "shape": [0, 0], "count": 0}
        except Exception as e:
            return {"error": str(e), "function": "get_st_stocks"}

    def get_stock_st_mark(self, symbol: str = '000001.SZ') -> Dict:
        """获取股票ST标记"""
        try:
            q = f"SELECT instrument, special_treatment FROM cn_stock_st WHERE instrument = '{symbol}'"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== ETF/可转债 =====
    
    def get_etf_list(self) -> Dict:
        """获取ETF列表"""
        try:
            df = dai.query("SELECT type, COUNT(*) as cnt FROM cn_stock_instruments GROUP BY type", full_db_scan=True).df()
            if df is not None and not df.empty:
                return {"data": df.to_dict('records'), "count": len(df), "note": "ETF类型需查看cn_stock_instruments的type字段"}
            else:
                return {"data": [], "count": 0}
        except Exception as e:
            return {"error": str(e), "function": "get_etf_list"}

    def get_etf_hist(self, symbol: str = '510050.SH', start_date: Optional[str] = None,
                     end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取ETF历史行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, instrument, open, high, low, close, volume, amount
            FROM cn_stock_bar1d
            WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
            ORDER BY date
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_convert_bond_list(self) -> Dict:
        """获取可转债列表"""
        try:
            df = dai.query("SELECT instrument, name, type FROM cn_stock_instruments WHERE type = 'conbond'", full_db_scan=True).df()
            if df is not None and not df.empty:
                result = _to_dict(df)
                result["count"] = len(df)
                return result
            else:
                return {"data": [], "columns": [], "shape": [0, 0], "count": 0}
        except Exception as e:
            return {"error": str(e), "function": "get_convert_bond_list"}

    def get_convert_bond_hist(self, symbol: str = '110044.SH', start_date: Optional[str] = None,
                               end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取可转债历史行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, instrument, open, high, low, close, volume, amount
            FROM cn_stock_bar1d
            WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
            ORDER BY date
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 宏观数据 =====
    
    def get_macro_data(self, indicator: str = 'GDP', count: int = 20) -> Dict:
        """获取宏观数据（需旗舰版权限）"""
        indicator_map = {
            "GDP": "cn_macro_gdp",
            "CPI": "cn_macro_cpi",
            "PPI": "cn_macro_ppi",
            "PMI": "cn_macro_pmi",
            "MONEY_SUPPLY": "cn_macro_money_supply",
            "M2": "cn_macro_money_supply"
        }
        tbl = indicator_map.get(indicator.upper(), "cn_macro_gdp")
        
        try:
            df = dai.query(f"SELECT * FROM {tbl} LIMIT {count}", full_db_scan=True).df()
            if df is not None and not df.empty:
                return _to_dict(df)
            return {"data": [], "columns": [], "shape": [0, 0], "note": "暂无数据"}
        except Exception:
            return {"data": [], "columns": [], "shape": [0, 0], "note": f"宏观数据表({tbl})需要 BigQuant 旗舰版权限，当前环境无法访问"}

    # ===== 基金数据 =====
    
    def get_fund_list(self) -> Dict:
        """获取基金列表"""
        try:
            q = "SELECT date, instrument, name FROM cn_fund_instruments LIMIT 500"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date', ascending=False).drop_duplicates('instrument').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_fund_daily(self, symbol: str = '510050.SH', start_date: Optional[str] = None,
                       end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取基金日线行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, instrument, open, high, low, close, volume, amount, pre_close, change_ratio, turn, upper_limit, lower_limit, iopv
            FROM cn_fund_bar1d
            WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
            ORDER BY date DESC
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 期货数据 =====
    
    def get_future_list(self) -> Dict:
        """获取期货列表"""
        try:
            q = "SELECT date, instrument, name, trading_code, product_code FROM cn_future_instruments LIMIT 500"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date', ascending=False).drop_duplicates('instrument').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_future_daily(self, symbol: str = 'CF0000.CZC', start_date: Optional[str] = None,
                         end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取期货日线行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, instrument, trading_code, open, high, low, close, pre_close, volume, amount, open_interest, settle, pre_settle, upper_limit, lower_limit, product_code
            FROM cn_future_bar1d
            WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
            ORDER BY date DESC
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 期权数据 =====
    
    def get_option_daily(self, symbol: str = '10000001.SH', start_date: Optional[str] = None,
                         end_date: Optional[str] = None, count: int = 30) -> Dict:
        """获取期权日线行情"""
        if not end_date:
            end_date = datetime.today().strftime('%Y-%m-%d')
        if not start_date:
            start_date = (datetime.today() - timedelta(days=count * 3)).strftime('%Y-%m-%d')
        
        try:
            q = f"""
            SELECT date, instrument, trading_code, exchange, pre_settle, pre_close, open, high, low, close, settle, volume, amount, open_interest, in_out_money
            FROM cn_option_bar1d
            WHERE instrument = '{symbol}' AND date >= '{start_date}' AND date <= '{end_date}'
            ORDER BY date DESC
            LIMIT {count}
            """
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            df = df.sort_values('date').reset_index(drop=True)
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 排名数据 =====
    
    def get_valuation_batch(self, symbols: List[str] = None, date: Optional[str] = None) -> Dict:
        """批量获取估值数据"""
        if symbols is None:
            symbols = ['000001.SZ', '000002.SZ']
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        inst_str = "','".join(symbols)
        q = f"SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pe_leading, pe_trailing, pb, ps_ttm, pcf_net_ttm, pcf_op_ttm, dividend_yield_ratio FROM cn_stock_valuation WHERE instrument IN ('{inst_str}') AND date = '{date}'"
        
        df = dai.query(q).df()
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_market_cap_ranking(self, date: Optional[str] = None, count: int = 20) -> Dict:
        """获取市值排名"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT date, instrument, total_market_cap, float_market_cap, pe_ttm, pb, ps_ttm, dividend_yield_ratio FROM cn_stock_valuation WHERE date = '{date}' AND total_market_cap > 0 ORDER BY float_market_cap DESC LIMIT {count}"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_pe_ranking(self, date: Optional[str] = None, count: int = 20,
                       min_pe: int = 0, max_pe: int = 1000) -> Dict:
        """获取PE排名"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT date, instrument, pe_ttm, pe_leading, pe_trailing, pb, total_market_cap, float_market_cap FROM cn_stock_valuation WHERE date = '{date}' AND pe_ttm > {min_pe} AND pe_ttm < {max_pe} ORDER BY pe_ttm ASC LIMIT {count}"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_pb_ranking(self, date: Optional[str] = None, count: int = 20,
                       min_pb: int = 0, max_pb: int = 100) -> Dict:
        """获取PB排名"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT date, instrument, pb, pe_ttm, total_market_cap, float_market_cap FROM cn_stock_valuation WHERE date = '{date}' AND pb > {min_pb} AND pb < {max_pb} ORDER BY pb ASC LIMIT {count}"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    def get_turnover_ranking(self, date: Optional[str] = None, count: int = 20) -> Dict:
        """获取换手率排名"""
        if not date:
            date = pd.Timestamp.today().strftime('%Y-%m-%d')
        
        try:
            q = f"SELECT date, instrument, turn, volume, amount, close, change_ratio FROM cn_stock_bar1d WHERE date = '{date}' AND turn > 0 ORDER BY turn DESC LIMIT {count}"
            df = dai.query(q).df()
        except Exception:
            df = None
        
        if df is not None and not df.empty:
            return _to_dict(df)
        return {"data": [], "columns": [], "shape": [0, 0]}

    # ===== 探测接口 =====
    
    def probe_tables(self) -> Dict:
        """探测数据表"""
        results = {}
        
        # K线表
        for t in ['cn_stock_bar1w', 'cn_stock_bar1mo', 'cn_stock_bar1q']:
            try:
                df = dai.query(f"SELECT * FROM {t} WHERE date='2024-01-02' LIMIT 1").df()
                results[t] = {"ok": True, "cols": list(df.columns), "rows": len(df)}
            except Exception as e:
                results[t] = {"ok": False, "error": str(e)[:200]}
        
        # 指数表
        for t in ['cn_index_bar1d', 'cn_index_bar1w', 'cn_index_bar1mo', 'cn_index_info', 'cn_index_valuation']:
            try:
                df = dai.query(f"SELECT * FROM {t} WHERE date='2024-01-02' LIMIT 1").df()
                results[t] = {"ok": True, "cols": list(df.columns), "rows": len(df)}
            except Exception as e:
                results[t] = {"ok": False, "error": str(e)[:200]}
        
        # 特殊表
        for t in ['cn_stock_st', 'cn_stock_rights_issue', 'cn_stock_split', 'cn_stock_announcement', 'cn_stock_repurchase', 'cn_stock_pledge', 'cn_stock_ownership']:
            try:
                df = dai.query(f"SELECT * FROM {t} LIMIT 1").df()
                results[t] = {"ok": True, "cols": list(df.columns), "rows": len(df)}
            except Exception as e:
                results[t] = {"ok": False, "error": str(e)[:200]}
        
        # 财务衍生表
        for t in ['cn_stock_income_statement', 'cn_stock_cash_flow']:
            try:
                df = dai.query(f"SELECT * FROM {t} WHERE date='2024-01-02' LIMIT 1").df()
                results[t] = {"ok": True, "cols": list(df.columns), "rows": len(df)}
            except Exception as e:
                results[t] = {"ok": False, "error": str(e)[:200]}
        
        # 其他可能表
        for t in ['cn_fund_bar1d', 'cn_fund_instruments', 'cn_future_bar1d', 'cn_option_bar1d']:
            try:
                df = dai.query(f"SELECT * FROM {t} WHERE date='2024-01-02' LIMIT 1").df()
                results[t] = {"ok": True, "cols": list(df.columns), "rows": len(df)}
            except Exception as e:
                results[t] = {"ok": False, "error": str(e)[:200]}
        
        # SHOW TABLES
        try:
            df = dai.query("SHOW TABLES").df()
            all_tables = df.iloc[:,0].tolist() if len(df.columns) > 0 else []
            relevant = [t for t in all_tables if any(k in str(t).lower() for k in ['stock', 'index', 'fund', 'future', 'option', 'macro', 'valuation', 'financial', 'industry', 'dividend', 'suspend', 'limit', 'st', 'rights', 'split', 'repurchase', 'pledge', 'ownership'])]
            results["all_tables_relevant"] = {"ok": True, "count": len(all_tables), "relevant_count": len(relevant), "relevant": relevant[:80]}
        except Exception as e:
            results["all_tables_relevant"] = {"ok": False, "error": str(e)[:200]}
        
        # SDK 探测
        sdk_results = {}
        try:
            import bigquant
            sdk_results["bigquant_import"] = True
            try:
                ins = bigquant.get_instruments(market='CN', type='stock', date='2024-01-02')
                sdk_results["bigquant.get_instruments"] = {"ok": True, "type": type(ins).__name__, "len": len(ins) if hasattr(ins, '__len__') else None}
            except Exception as e:
                sdk_results["bigquant.get_instruments"] = {"ok": False, "error": str(e)[:200]}
        except Exception as e:
            sdk_results["bigquant_import"] = False
            sdk_results["bigquant_error"] = str(e)[:200]
        
        try:
            import bq
            sdk_results["bq_import"] = True
        except Exception:
            sdk_results["bq_import"] = False
        
        try:
            import akshare as ak
            sdk_results["akshare_import"] = True
            try:
                spot = ak.stock_zh_a_spot_em()
                sdk_results["akshare.stock_zh_a_spot_em"] = {"ok": True, "cols": list(spot.columns)[:10], "rows": len(spot)}
            except Exception as e:
                sdk_results["akshare.stock_zh_a_spot_em"] = {"ok": False, "error": str(e)[:200]}
        except Exception:
            sdk_results["akshare_import"] = False
        
        results["sdk"] = sdk_results
        return results

    def probe_instruments(self) -> Dict:
        """探测instruments表"""
        results = {}
        
        # 探测各类instruments表
        for t in ['cn_stock_instruments', 'cn_fund_instruments', 'cn_future_instruments', 'cn_option_instruments', 'cn_index_instruments']:
            try:
                df = dai.query(f"SELECT * FROM {t} LIMIT 3").df()
                results[t] = {"ok": True, "cols": list(df.columns), "rows": len(df), "sample": df.head(1).to_dict('records')}
            except Exception as e:
                results[t] = {"ok": False, "error": str(e)[:200]}
        
        # 探测去重获取期货/期权列表
        for t, col in [('cn_future_bar1d', 'instrument'), ('cn_option_bar1d', 'instrument'), ('cn_fund_bar1d', 'instrument')]:
            try:
                df = dai.query(f"SELECT DISTINCT {col} FROM {t} LIMIT 10").df()
                results[f"{t}_distinct"] = {"ok": True, "count": len(df), "samples": df[col].tolist()[:5]}
            except Exception as e:
                results[f"{t}_distinct"] = {"ok": False, "error": str(e)[:200]}
        
        # 检查ST表数据量
        try:
            df = dai.query("SELECT * FROM cn_stock_st LIMIT 5").df()
            results["cn_stock_st_detail"] = {"ok": True, "rows": len(df), "data": df.to_dict('records')}
        except Exception as e:
            results["cn_stock_st_detail"] = {"ok": False, "error": str(e)[:200]}
        
        # 检查instruments更多字段（是否有上市日期等）
        try:
            df = dai.query("SELECT * FROM cn_stock_instruments LIMIT 1").df()
            results["stock_instruments_cols"] = {"ok": True, "cols": list(df.columns)}
        except Exception as e:
            results["stock_instruments_cols"] = {"ok": False, "error": str(e)[:200]}
        
        return results


def main():
    """主函数：从环境变量或命令行参数读取并执行"""
    # 从环境变量读取
    function_name = os.environ.get('BIGQUANT_FUNCTION')
    params_str = os.environ.get('BIGQUANT_PARAMS', '{}')
    
    # 如果环境变量没有，尝试从命令行参数读取
    if not function_name and len(sys.argv) > 1:
        params_str = sys.argv[1]
    
    try:
        params = json.loads(params_str)
    except:
        params = {}
    
    if function_name:
        function_name = params.get('function', function_name)
    
    if not function_name:
        result = {"error": "Missing function name", "usage": "Set BIGQUANT_FUNCTION env var or pass {'function': 'name', ...}"}
        print(json.dumps(result, ensure_ascii=False, default=str))
        return
    
    executor = BigQuantDataExecutor()
    
    if not hasattr(executor, function_name):
        result = {"error": f"BigQuant暂不支持该接口: {function_name}", "function": function_name}
        print(json.dumps(result, ensure_ascii=False, default=str))
        return
    
    try:
        method = getattr(executor, function_name)
        result = method(**params)
        print(json.dumps(result, ensure_ascii=False, default=str))
    except Exception as e:
        result = {"error": str(e), "function": function_name}
        print(json.dumps(result, ensure_ascii=False, default=str))


if __name__ == '__main__':
    import sys
    main()
