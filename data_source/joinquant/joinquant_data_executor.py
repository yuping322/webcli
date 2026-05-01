from jqdata import *
import json
import pandas as pd
from datetime import datetime, timedelta

class JoinQuantDataExecutor:
    def __init__(self):
        self.name = "JoinQuant"
        self.version = "3.0"

    # ============================================================
    # 第一类：行情数据
    # ============================================================

    def get_stock_daily(self, symbol, start_date=None, end_date=None, count=None, adjust="qfq"):
        fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
        fq = fq_map.get(adjust, "pre")
        df = get_price(
            security=symbol,
            start_date=start_date,
            end_date=end_date,
            count=count,
            frequency='daily',
            fields=['open', 'close', 'high', 'low', 'volume', 'money', 'high_limit', 'low_limit', 'avg', 'pre_close', 'paused'],
            skip_paused=False,
            fq=fq
        )
        return df

    def get_stock_daily_batch(self, symbols, start_date=None, end_date=None, count=None, adjust="qfq"):
        fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
        fq = fq_map.get(adjust, "pre")
        df = get_price(
            security=symbols,
            start_date=start_date,
            end_date=end_date,
            count=count,
            frequency='daily',
            fields=['open', 'close', 'high', 'low', 'volume', 'money'],
            skip_paused=False,
            fq=fq
        )
        return df

    def get_stock_minute(self, symbol, date, freq="5min"):
        unit = freq.replace("min", "m")
        df = get_bars(
            security=symbol,
            count=100,
            end_dt=date + " 15:00:00",
            unit=unit,
            fields=['open', 'close', 'high', 'low', 'volume', 'money', 'date'],
            df=True
        )
        if df is not None and not df.empty:
            df['amount'] = df['money']
        return df

    def get_call_auction(self, symbol, date):
        df = get_call_auction(security=symbol, start_date=date, end_date=date)
        return df

    def get_ticks(self, symbol, date):
        df = get_ticks(security=symbol, start_date=date, end_date=date, df=True)
        return df

    # ============================================================
    # 第二类：估值数据
    # ============================================================

    def get_valuation(self, symbol, start_date=None, end_date=None, count=None):
        if count and not start_date:
            from jqdata import get_trade_days
            days = get_trade_days(end_date=end_date, count=count)
            if len(days) > 0:
                start_date = str(days[0])
        df = get_valuation(
            security=symbol,
            start_date=start_date,
            end_date=end_date,
            fields=['pe_ratio', 'pb_ratio', 'ps_ratio', 'pcf_ratio', 'market_cap', 'circulating_market_cap']
        )
        return df

    def get_index_valuation(self, index_symbol, start_date=None, end_date=None, count=1):
        stocks = get_index_stocks(index_symbol)
        valuations = []
        for sym in stocks[:100]:
            df = self.get_valuation(sym, start_date, end_date, count=count)
            if df is not None and not df.empty:
                valuations.append(df)
        if valuations:
            combined = pd.concat(valuations)
            return combined.groupby(combined.index).first()
        return pd.DataFrame()

    # ============================================================
    # 第三类：财务数据
    # ============================================================

    def get_financial(self, symbol, table="income", period="quarterly"):
        df = get_fundamentals(
            query(indicator).filter(indicator.code == symbol),
            statDate=period
        )
        return df

    def get_finance_indicators(self, symbol, start_date=None, end_date=None, count=None):
        df = get_fundamentals(
            query(indicator).filter(indicator.code == symbol),
            date=end_date
        )
        if df is not None and not df.empty and start_date:
            df = df[df['pubDate'] >= start_date]
        return df

    def get_dividend(self, symbol):
        q = query(finance.STK_XR_XD).filter(finance.STK_XR_XD.code == symbol).order_by(finance.STK_XR_XD.report_date)
        df = finance.run_query(q)
        if df is not None and not df.empty:
            df = df.set_index('report_date')
        return df

    # ============================================================
    # 第四类：指数与行业
    # ============================================================

    def get_index_daily(self, symbol, start_date=None, end_date=None, count=None):
        df = get_price(
            security=symbol,
            start_date=start_date,
            end_date=end_date,
            count=count,
            frequency='daily',
            fields=['open', 'close', 'high', 'low', 'volume', 'money'],
            skip_paused=False,
            fq='none'
        )
        if df is not None:
            df = df.rename(columns={'money': 'amount'})
        return df

    def get_index_components(self, index_symbol, date=None):
        stocks = get_index_stocks(index_symbol, date=date)
        return list(stocks) if stocks is not None else []

    def get_industry_daily(self, industry_code, start_date=None, end_date=None, count=None):
        q = query(finance.SW1_DAILY_PRICE).filter(finance.SW1_DAILY_PRICE.code == industry_code)
        if start_date:
            q = q.filter(finance.SW1_DAILY_PRICE.date >= start_date)
        if end_date:
            q = q.filter(finance.SW1_DAILY_PRICE.date <= end_date)
        if count:
            q = q.order_by(finance.SW1_DAILY_PRICE.date.desc()).limit(count)
        else:
            q = q.order_by(finance.SW1_DAILY_PRICE.date.desc())
        df = finance.run_query(q)
        if df is not None and not df.empty:
            df = df.rename(columns={'date': 'trade_date'})
        return df

    def get_industry_list(self, level="sw_l1"):
        industries = get_industries(name=level)
        return industries if industries is not None else pd.DataFrame()

    def get_industry_classification(self, symbols, level="sw_l1"):
        result = []
        for sym in symbols:
            industry = get_industry(sym)
            if industry:
                result.append({
                    'symbol': sym,
                    'industry': list(industry.values())[0] if industry else None,
                    'industry_code': list(industry.keys())[0] if industry else None
                })
        return pd.DataFrame(result)

    def get_index_list(self, date=None):
        df = get_all_securities(['index'], date)
        return df

    # ============================================================
    # 第五类：宏观与情绪
    # ============================================================

    def get_market_spot(self, date):
        stocks = list(get_all_securities(['stock'], date).index[:100])
        df = get_price(
            security=stocks,
            start_date=date,
            end_date=date,
            frequency='daily',
            fields=['close', 'volume', 'money'],
            skip_paused=False,
            fq='pre'
        )
        return df

    def get_money_flow(self, symbol, start_date=None, end_date=None, count=None):
        df = get_money_flow(
            security_list=symbol,
            start_date=start_date,
            end_date=end_date,
            count=count
        )
        return df

    def get_money_flow_pro(self, symbol, start_date=None, end_date=None):
        df = get_money_flow_pro(
            security=symbol,
            start_date=start_date,
            end_date=end_date
        )
        return df

    def get_analyst_forecast(self, symbol, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_shareholder_data(self, symbol, start_date=None, end_date=None):
        q = query(finance.STK_HOLDER_NUM).filter(finance.STK_HOLDER_NUM.code == symbol)
        if start_date:
            q = q.filter(finance.STK_HOLDER_NUM.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_HOLDER_NUM.pub_date <= end_date)
        df = finance.run_query(q)
        return df

    # ============================================================
    # 第六类：辅助数据
    # ============================================================

    def get_trading_calendar(self, start_date=None, end_date=None):
        dates = get_trade_days(start_date=start_date, end_date=end_date)
        return dates

    def get_stock_info(self, symbol):
        try:
            info = get_security_info(symbol)
            if info:
                return {
                    'name': info.display_name,
                    'list_date': str(info.start_date) if info.start_date else None,
                    'delist_date': str(info.end_date) if info.end_date and str(info.end_date) != '2200-01-01' else None,
                    'type': info.type,
                    'status': info.status
                }
        except:
            pass
        df = get_all_securities(['stock'])
        if symbol in df.index:
            info = df.loc[symbol]
            return {
                'name': info.get('display_name', ''),
                'list_date': str(info.get('start_date', '')) if info.get('start_date') else None,
                'delist_date': str(info.get('end_date', '')) if info.get('end_date') and str(info.get('end_date')) != '2200-01-01' else None,
            }
        return {}

    def get_security_info(self, symbol):
        info = get_security_info(symbol)
        if info:
            return {
                'code': info.code,
                'name': info.display_name,
                'type': info.type,
                'list_date': str(info.start_date),
                'delist_date': str(info.end_date) if str(info.end_date) != '2200-01-01' else None,
                'status': info.status
            }
        return {}

    # ============================================================
    # 第七类：交易事件
    # ============================================================

    def get_dragon_tiger_list(self, date):
        df = get_billboard_list(start_date=date, end_date=date)
        return df

    def get_dragon_tiger_summary(self, start_date=None, end_date=None):
        df = get_billboard_list(start_date=start_date, end_date=end_date)
        return df

    def get_limit_up_pool(self, date):
        prev_date = (pd.to_datetime(date) - pd.Timedelta(days=1)).strftime("%Y-%m-%d")
        trade_days = get_trade_days(prev_date, date)
        if len(trade_days) < 2:
            return pd.DataFrame()
        prev_date = trade_days[-2]

        all_stocks = get_all_securities(['stock'], prev_date).index.tolist()
        all_stocks = [s for s in all_stocks if s[0] not in "683"]

        df = get_price(
            all_stocks,
            end_date=prev_date,
            frequency="daily",
            fields=["close", "high_limit"],
            count=1,
            panel=False,
        )
        if df.empty:
            return pd.DataFrame()
        df = df.dropna()
        df = df[df["close"] == df["high_limit"]]
        return df.reset_index().rename(columns={"code": "symbol", "date": "trade_date"})

    def get_limit_down_pool(self, date):
        prev_date = (pd.to_datetime(date) - pd.Timedelta(days=1)).strftime("%Y-%m-%d")
        trade_days = get_trade_days(prev_date, date)
        if len(trade_days) < 2:
            return pd.DataFrame()
        prev_date = trade_days[-2]

        all_stocks = get_all_securities(['stock'], prev_date).index.tolist()
        all_stocks = [s for s in all_stocks if s[0] not in "683"]

        df = get_price(
            all_stocks,
            end_date=prev_date,
            frequency="daily",
            fields=["close", "low_limit"],
            count=1,
            panel=False,
        )
        if df.empty:
            return pd.DataFrame()
        df = df.dropna()
        df = df[df["close"] == df["low_limit"]]
        return df.reset_index().rename(columns={"code": "symbol", "date": "trade_date"})

    def get_limit_stats(self, date):
        prev_date = (pd.to_datetime(date) - pd.Timedelta(days=1)).strftime("%Y-%m-%d")
        trade_days = get_trade_days(prev_date, date)
        if len(trade_days) < 2:
            return {'date': date, 'total_stocks': 0, 'limit_up': 0, 'limit_down': 0}
        prev_date = trade_days[-2]

        all_stocks = get_all_securities(['stock'], prev_date).index.tolist()
        all_stocks = [s for s in all_stocks if s[0] not in "683"]

        df = get_price(
            all_stocks,
            end_date=prev_date,
            frequency="daily",
            fields=["close", "high_limit", "low_limit"],
            count=1,
            panel=False,
        )
        if df.empty:
            return {'date': date, 'total_stocks': 0, 'limit_up': 0, 'limit_down': 0}
        df = df.dropna()
        total = len(df)
        up_count = int((df["close"] == df["high_limit"]).sum())
        down_count = int((df["close"] == df["low_limit"]).sum())
        return {
            'date': date,
            'total_stocks': total,
            'limit_up': up_count,
            'limit_down': down_count,
            'limit_up_ratio': round(up_count / total * 100, 2) if total > 0 else 0,
            'limit_down_ratio': round(down_count / total * 100, 2) if total > 0 else 0
        }

    def get_restricted_release(self, start_date=None, end_date=None, count=None):
        q = query(finance.STK_LOCKED).order_by(finance.STK_LOCKED.lock_date)
        if start_date:
            q = q.filter(finance.STK_LOCKED.lock_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_LOCKED.lock_date <= end_date)
        if count:
            trade_days = get_trade_days(count=count)
            if trade_days is not None and len(trade_days) > 0:
                start_date = trade_days[0].strftime('%Y-%m-%d')
                q = q.filter(finance.STK_LOCKED.lock_date >= start_date)
        df = finance.run_query(q)
        if df is not None and not df.empty:
            df = df.set_index('lock_date').sort_index()
        return df

    def get_restricted_release_detail(self, symbol, start_date=None, end_date=None):
        q = query(finance.STK_LIMITED_SHARES_LIST).filter(finance.STK_LIMITED_SHARES_LIST.code == symbol)
        if start_date:
            q = q.filter(finance.STK_LIMITED_SHARES_LIST.expected_unlimited_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_LIMITED_SHARES_LIST.expected_unlimited_date <= end_date)
        df = finance.run_query(q)
        return df

    # ============================================================
    # 第八类：融资融券
    # ============================================================

    def get_margin_trading(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_MT_TOTAL)
        if start_date:
            q = q.filter(finance.STK_MT_TOTAL.date >= start_date)
        if end_date:
            q = q.filter(finance.STK_MT_TOTAL.date <= end_date)
        q = q.order_by(finance.STK_MT_TOTAL.date)
        df = finance.run_query(q)
        return df

    def get_mtss(self, symbol, start_date=None, end_date=None):
        df = get_mtss(
            security=symbol,
            start_date=start_date,
            end_date=end_date
        )
        return df

    def get_margincash_stocks(self, date=None):
        stocks = get_margincash_stocks(date=date)
        return list(stocks) if stocks is not None else []

    def get_marginsec_stocks(self, date=None):
        stocks = get_marginsec_stocks(date=date)
        return list(stocks) if stocks is not None else []

    # ============================================================
    # 第九类：AH股与沪深港通
    # ============================================================

    def get_ah_premium(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_AH_PRICE_COMP)
        if symbol:
            q = q.filter(finance.STK_AH_PRICE_COMP.a_code == symbol)
        if start_date:
            q = q.filter(finance.STK_AH_PRICE_COMP.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_AH_PRICE_COMP.day <= end_date)
        q = q.order_by(finance.STK_AH_PRICE_COMP.day)
        df = finance.run_query(q)
        return df

    def get_north_money(self, start_date=None, end_date=None):
        q = query(finance.STK_ML_QUOTA)
        if start_date:
            q = q.filter(finance.STK_ML_QUOTA.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_ML_QUOTA.day <= end_date)
        q = q.order_by(finance.STK_ML_QUOTA.day)
        df = finance.run_query(q)
        return df

    def get_north_money_holdings(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_HK_HOLD_INFO)
        if symbol:
            q = q.filter(finance.STK_HK_HOLD_INFO.code == symbol)
        if start_date:
            q = q.filter(finance.STK_HK_HOLD_INFO.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_HK_HOLD_INFO.day <= end_date)
        q = q.order_by(finance.STK_HK_HOLD_INFO.day)
        df = finance.run_query(q)
        return df

    def get_north_top_active(self, start_date=None, end_date=None):
        q = query(finance.STK_EL_TOP_ACTIVATE)
        if start_date:
            q = q.filter(finance.STK_EL_TOP_ACTIVATE.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_EL_TOP_ACTIVATE.day <= end_date)
        q = q.order_by(finance.STK_EL_TOP_ACTIVATE.day)
        df = finance.run_query(q)
        return df

    def get_hk_hold_calendar(self, start_date=None, end_date=None):
        q = query(finance.STK_EXCHANGE_LINK_CALENDAR)
        if start_date:
            q = q.filter(finance.STK_EXCHANGE_LINK_CALENDAR.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_EXCHANGE_LINK_CALENDAR.day <= end_date)
        df = finance.run_query(q)
        return df

    # ============================================================
    # 第十类：板块与概念
    # ============================================================

    def get_concept_list(self):
        concepts = get_concepts()
        if concepts is not None:
            return concepts
        return pd.DataFrame()

    def get_concept_constituents(self, concept_code):
        stocks = get_concept_stocks(concept_code)
        if stocks is not None:
            return pd.DataFrame({'symbol': list(stocks)})
        return pd.DataFrame()

    def get_concept(self, symbol, date=None):
        if date is None:
            date = pd.Timestamp('today').strftime('%Y-%m-%d')
        concept = get_concept(symbol, date=date)
        return concept if concept else {}

    def get_stock_industry(self, symbol):
        industry = get_industry(symbol)
        return industry if industry else {}

    def get_st_stocks(self):
        df = get_all_securities(['stock'])
        st_stocks = df[df['display_name'].str.contains('ST|星', na=False)].index.tolist()
        return st_stocks

    def get_status_change(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_STATUS_CHANGE)
        if symbol:
            q = q.filter(finance.STK_STATUS_CHANGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_STATUS_CHANGE.change_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_STATUS_CHANGE.change_date <= end_date)
        df = finance.run_query(q)
        return df

    # ============================================================
    # 第十一类：基金与可转债
    # ============================================================

    def get_etf_list(self):
        df = get_all_securities(['etf'])
        return df

    def get_etf_hist(self, symbol, start_date=None, end_date=None):
        df = get_price(
            security=symbol,
            start_date=start_date,
            end_date=end_date,
            frequency='daily',
            fields=['open', 'close', 'high', 'low', 'volume', 'money'],
            skip_paused=False,
            fq='none'
        )
        if df is not None:
            df = df.rename(columns={'money': 'amount'})
        return df

    def get_lof_list(self):
        df = get_all_securities(['lof'])
        return df

    def get_fund_list(self):
        df = get_all_securities(['fund'])
        return df

    def get_fund_nav(self, symbol, start_date=None, end_date=None):
        q = query(finance.FUND_NET_VALUE).filter(finance.FUND_NET_VALUE.code == symbol)
        if start_date:
            q = q.filter(finance.FUND_NET_VALUE.day >= start_date)
        if end_date:
            q = q.filter(finance.FUND_NET_VALUE.day <= end_date)
        q = q.order_by(finance.FUND_NET_VALUE.day)
        df = finance.run_query(q)
        return df

    def get_fund_portfolio(self, symbol):
        q = query(finance.FUND_PORTFOLIO).filter(finance.FUND_PORTFOLIO.code == symbol)
        q = q.order_by(finance.FUND_PORTFOLIO.pub_date.desc())
        df = finance.run_query(q)
        return df

    def get_fund_portfolio_stock(self, symbol):
        q = query(finance.FUND_PORTFOLIO_STOCK).filter(finance.FUND_PORTFOLIO_STOCK.code == symbol)
        q = q.order_by(finance.FUND_PORTFOLIO_STOCK.pub_date.desc())
        df = finance.run_query(q)
        return df

    def get_convert_bond_list(self):
        df = get_all_securities(['conbond'])
        return df

    def get_convert_bond_hist(self, symbol, start_date=None, end_date=None):
        df = get_price(
            security=symbol,
            start_date=start_date,
            end_date=end_date,
            frequency='daily',
            fields=['open', 'close', 'high', 'low', 'volume', 'money'],
            skip_paused=False,
            fq='none'
        )
        if df is not None:
            df = df.rename(columns={'money': 'amount'})
        return df

    # ============================================================
    # 第十二类：因子数据
    # ============================================================

    def get_all_factors(self):
        df = get_all_factors()
        return df

    def get_factor_kanban_values(self, universe='hs300', bt_cycle='month_3', model='long_only',
                                 category=None, skip_paused=False, commision_slippage=0):
        if category is None:
            category = ['quality', 'basics']
        df = get_factor_kanban_values(
            universe=universe,
            bt_cycle=bt_cycle,
            model=model,
            category=category,
            skip_paused=skip_paused,
            commision_slippage=commision_slippage
        )
        return df

    # ============================================================
    # 第十三类：公司事件
    # ============================================================

    def get_performance_forecast(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_FIN_FORCAST)
        if symbol:
            q = q.filter(finance.STK_FIN_FORCAST.code == symbol)
        if start_date:
            q = q.filter(finance.STK_FIN_FORCAST.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_FIN_FORCAST.pub_date <= end_date)
        q = q.order_by(finance.STK_FIN_FORCAST.pub_date)
        df = finance.run_query(q)
        return df

    def get_performance_express(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_PERFORMANCE_LETTERS)
        if symbol:
            q = q.filter(finance.STK_PERFORMANCE_LETTERS.code == symbol)
        if start_date:
            q = q.filter(finance.STK_PERFORMANCE_LETTERS.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_PERFORMANCE_LETTERS.pub_date <= end_date)
        q = q.order_by(finance.STK_PERFORMANCE_LETTERS.pub_date)
        df = finance.run_query(q)
        return df

    def get_equity_pledge(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHARES_PLEDGE)
        if symbol:
            q = q.filter(finance.STK_SHARES_PLEDGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHARES_PLEDGE.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHARES_PLEDGE.pub_date <= end_date)
        q = q.order_by(finance.STK_SHARES_PLEDGE.pub_date)
        df = finance.run_query(q)
        return df

    def get_name_history(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_NAME_HISTORY)
        if symbol:
            q = q.filter(finance.STK_NAME_HISTORY.code == symbol)
        if start_date:
            q = q.filter(finance.STK_NAME_HISTORY.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_NAME_HISTORY.pub_date <= end_date)
        q = q.order_by(finance.STK_NAME_HISTORY.pub_date)
        df = finance.run_query(q)
        return df

    def get_top_shareholders(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHAREHOLDER_TOP10)
        if symbol:
            q = q.filter(finance.STK_SHAREHOLDER_TOP10.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHAREHOLDER_TOP10.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHAREHOLDER_TOP10.pub_date <= end_date)
        q = q.order_by(finance.STK_SHAREHOLDER_TOP10.pub_date)
        df = finance.run_query(q)
        return df

    def get_top10_float_shareholders(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHAREHOLDER_FLOATING_TOP10)
        if symbol:
            q = q.filter(finance.STK_SHAREHOLDER_FLOATING_TOP10.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHAREHOLDER_FLOATING_TOP10.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHAREHOLDER_FLOATING_TOP10.pub_date <= end_date)
        q = q.order_by(finance.STK_SHAREHOLDER_FLOATING_TOP10.pub_date)
        df = finance.run_query(q)
        return df

    def get_shareholder_changes(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHAREHOLDERS_SHARE_CHANGE)
        if symbol:
            q = q.filter(finance.STK_SHAREHOLDERS_SHARE_CHANGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHAREHOLDERS_SHARE_CHANGE.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHAREHOLDERS_SHARE_CHANGE.pub_date <= end_date)
        q = q.order_by(finance.STK_SHAREHOLDERS_SHARE_CHANGE.pub_date)
        df = finance.run_query(q)
        return df

    def get_block_deal(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_BLOCK_DEAL)
        if symbol:
            q = q.filter(finance.STK_BLOCK_DEAL.code == symbol)
        if start_date:
            q = q.filter(finance.STK_BLOCK_DEAL.business_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_BLOCK_DEAL.business_date <= end_date)
        q = q.order_by(finance.STK_BLOCK_DEAL.business_date)
        df = finance.run_query(q)
        return df

    def get_goodwill_data(self, symbol=None):
        q = query(finance.STK_BALANCE_SHEET).filter(finance.STK_BALANCE_SHEET.code == symbol)
        df = finance.run_query(q)
        if df is not None and 'good_will' in df.columns:
            return df[['code', 'pub_date', 'end_date', 'good_will']]
        return df

    def get_repurchase_data(self, symbol=None, start_date=None, end_date=None):
        try:
            q = query(finance.STK_REPURCHASE)
            if symbol:
                q = q.filter(finance.STK_REPURCHASE.code == symbol)
            if start_date:
                q = q.filter(finance.STK_REPURCHASE.pub_date >= start_date)
            if end_date:
                q = q.filter(finance.STK_REPURCHASE.pub_date <= end_date)
            df = finance.run_query(q)
            return df
        except:
            return pd.DataFrame()

    def get_capital_change(self, symbol, start_date=None, end_date=None):
        q = query(finance.STK_CAPITAL_CHANGE).filter(finance.STK_CAPITAL_CHANGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_CAPITAL_CHANGE.change_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_CAPITAL_CHANGE.change_date <= end_date)
        q = q.order_by(finance.STK_CAPITAL_CHANGE.change_date)
        df = finance.run_query(q)
        return df

    def get_employee_info(self, symbol):
        q = query(finance.STK_EMPLOYEE_INFO).filter(finance.STK_EMPLOYEE_INFO.code == symbol)
        df = finance.run_query(q)
        return df

    # ============================================================
    # 第十四类：宏观数据
    # ============================================================

    def get_macro_indicator(self, indicator_name=None, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_bond_yield(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_cpi_data(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_ppi_data(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_pmi_index(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_m2_supply(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_gdp(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_gold_price(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_crude_oil(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_shibor_rate(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_social_financing(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_foreign_trade(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_currency_exchange_rate(self, start_date=None, end_date=None):
        return pd.DataFrame()

    def get_macro_series(self, indicators=None, start_date=None, end_date=None):
        return pd.DataFrame()

    # ============================================================
    # 第十二类：其他常用API
    # ============================================================

    def get_all_securities(self, types=None, date=None):
        if types is None:
            types = ['stock']
        df = get_all_securities(types, date)
        return df

    def get_trade_days(self, start_date=None, end_date=None, count=None):
        dates = get_trade_days(start_date=start_date, end_date=end_date, count=count)
        return dates

    def get_all_trade_days(self):
        dates = get_all_trade_days()
        return dates

    def normalize_code(self, code):
        return normalize_code(code)

    def get_extras(self, symbol, start_date=None, end_date=None, count=None):
        df = get_extras('is_st', symbol, start_date=start_date, end_date=end_date, count=count, df=True)
        return df

    def get_preopen_infos(self, symbol, start_date=None, end_date=None):
        df = get_preopen_infos(security=symbol, start_date=start_date, end_date=end_date)
        return df

    def get_current_data(self, symbols):
        result = {}
        df = get_price(
            security=symbols,
            count=1,
            frequency='daily',
            fields=['open', 'close', 'high', 'low', 'volume', 'money', 'high_limit', 'low_limit', 'avg', 'pre_close', 'paused'],
            skip_paused=False,
            fq='pre'
        )
        if df is not None and not df.empty:
            for sym in symbols:
                if sym in df.index:
                    result[sym] = df.loc[sym].to_dict()
        return result

    def get_industry_stocks(self, industry_code, date=None):
        stocks = get_industry_stocks(industry_code, date=date)
        return list(stocks) if stocks is not None else []

    def get_history_industry(self, industry_code, start_date=None, end_date=None):
        df = get_history_industry(industry_code, start_date=start_date, end_date=end_date)
        return df


def main():
    import os
    func_name = os.environ.get('JQ_FUNCTION')
    params_str = os.environ.get('JQ_PARAMS', '{}')
    if not func_name:
        results = {}
        executor = JoinQuantDataExecutor()
        print("JoinQuantDataExecutor loaded. Methods:", len([m for m in dir(executor) if not m.startswith('_')]))
        return
    try:
        params = json.loads(params_str)
    except:
        params = {}
    executor = JoinQuantDataExecutor()
    if not hasattr(executor, func_name):
        print(f"__ERROR__: unknown method {func_name}")
        return
    try:
        method = getattr(executor, func_name)
        filtered_params = {k: v for k, v in params.items() if v is not None and v != 'None'}
        result = method(**filtered_params)
        if isinstance(result, pd.DataFrame):
            print("__RESULT_TYPE__DataFrame")
            print("__RESULT_SHAPE__" + str(result.shape))
            print("__RESULT_DATA__")
            if result.empty:
                print("__EMPTY__")
            else:
                print(result.to_string())
        elif isinstance(result, pd.Series):
            print("__RESULT_TYPE__Series")
            print("__RESULT_DATA__")
            print(result.to_string())
        elif isinstance(result, (list, dict)):
            print("__RESULT_TYPE__" + type(result).__name__)
            print("__RESULT_DATA__")
            print(json.dumps(result, ensure_ascii=False, default=str))
        else:
            print("__RESULT_TYPE__" + type(result).__name__)
            print("__RESULT_DATA__")
            print(result)
    except Exception as e:
        print(f"__ERROR__: {str(e)}")
        import traceback
        traceback.print_exc()


if __name__ == '__main__':
    main()
