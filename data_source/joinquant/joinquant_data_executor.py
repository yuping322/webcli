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
        """通用宏观数据查询"""
        return self.run_macro_query(indicator_name, filters={'day__gte': start_date, 'day__lte': end_date} if start_date or end_date else None)

    def get_bond_yield(self, start_date=None, end_date=None):
        """债券收益率"""
        try:
            q = query(macro.MAC_BOND_YIELD)
            if start_date:
                q = q.filter(macro.MAC_BOND_YIELD.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_BOND_YIELD.day <= end_date)
            q = q.order_by(macro.MAC_BOND_YIELD.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_cpi_data(self, start_date=None, end_date=None):
        """CPI消费者物价指数"""
        try:
            q = query(macro.MAC_CPI_MONTH)
            if start_date:
                q = q.filter(macro.MAC_CPI_MONTH.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_CPI_MONTH.day <= end_date)
            q = q.order_by(macro.MAC_CPI_MONTH.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_ppi_data(self, start_date=None, end_date=None):
        """PPI生产者物价指数"""
        try:
            q = query(macro.MAC_PPI_MONTH)
            if start_date:
                q = q.filter(macro.MAC_PPI_MONTH.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_PPI_MONTH.day <= end_date)
            q = q.order_by(macro.MAC_PPI_MONTH.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_pmi_index(self, start_date=None, end_date=None):
        """PMI采购经理指数"""
        try:
            q = query(macro.MAC_PMI_MANUFACTURING_MONTH)
            if start_date:
                q = q.filter(macro.MAC_PMI_MANUFACTURING_MONTH.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_PMI_MANUFACTURING_MONTH.day <= end_date)
            q = q.order_by(macro.MAC_PMI_MANUFACTURING_MONTH.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_m2_supply(self, start_date=None, end_date=None):
        """M2货币供应量"""
        try:
            q = query(macro.MAC_MONEY_SUPPLY_MONTH)
            if start_date:
                q = q.filter(macro.MAC_MONEY_SUPPLY_MONTH.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_MONEY_SUPPLY_MONTH.day <= end_date)
            q = q.order_by(macro.MAC_MONEY_SUPPLY_MONTH.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_gdp(self, start_date=None, end_date=None):
        """GDP国内生产总值"""
        try:
            q = query(macro.MAC_GDP_YEAR)
            if start_date:
                q = q.filter(macro.MAC_GDP_YEAR.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_GDP_YEAR.day <= end_date)
            q = q.order_by(macro.MAC_GDP_YEAR.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_gold_price(self, start_date=None, end_date=None):
        """黄金价格"""
        try:
            q = query(macro.MAC_GOLD_PRICE)
            if start_date:
                q = q.filter(macro.MAC_GOLD_PRICE.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_GOLD_PRICE.day <= end_date)
            q = q.order_by(macro.MAC_GOLD_PRICE.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_crude_oil(self, start_date=None, end_date=None):
        """原油价格"""
        try:
            q = query(macro.MAC_CRUDE_OIL)
            if start_date:
                q = q.filter(macro.MAC_CRUDE_OIL.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_CRUDE_OIL.day <= end_date)
            q = q.order_by(macro.MAC_CRUDE_OIL.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_shibor_rate(self, start_date=None, end_date=None):
        """SHIBOR上海银行间同业拆放利率"""
        try:
            q = query(macro.MAC_LEND_RATE)
            if start_date:
                q = q.filter(macro.MAC_LEND_RATE.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_LEND_RATE.day <= end_date)
            q = q.order_by(macro.MAC_LEND_RATE.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_social_financing(self, start_date=None, end_date=None):
        """社会融资规模"""
        try:
            q = query(macro.MAC_SOCIAL_SCALE_FINANCE)
            if start_date:
                q = q.filter(macro.MAC_SOCIAL_SCALE_FINANCE.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_SOCIAL_SCALE_FINANCE.day <= end_date)
            q = q.order_by(macro.MAC_SOCIAL_SCALE_FINANCE.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_foreign_trade(self, start_date=None, end_date=None):
        """对外贸易数据"""
        try:
            q = query(macro.MAC_FOREIGN_TRADE_YEAR)
            if start_date:
                q = q.filter(macro.MAC_FOREIGN_TRADE_YEAR.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_FOREIGN_TRADE_YEAR.day <= end_date)
            q = q.order_by(macro.MAC_FOREIGN_TRADE_YEAR.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_currency_exchange_rate(self, start_date=None, end_date=None):
        """人民币汇率"""
        try:
            q = query(macro.MAC_RMB_EXCHANGE_RATE)
            if start_date:
                q = q.filter(macro.MAC_RMB_EXCHANGE_RATE.day >= start_date)
            if end_date:
                q = q.filter(macro.MAC_RMB_EXCHANGE_RATE.day <= end_date)
            q = q.order_by(macro.MAC_RMB_EXCHANGE_RATE.day.desc())
            df = macro.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_macro_series(self, indicators=None, start_date=None, end_date=None):
        """批量获取宏观数据"""
        if not indicators:
            return pd.DataFrame()
        try:
            results = []
            for indicator in indicators:
                df = self.get_macro_indicator(indicator, start_date, end_date)
                if df is not None and not df.empty:
                    results.append(df)
            if results:
                return pd.concat(results, ignore_index=True)
            return pd.DataFrame()
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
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

    # ============================================================
    # 第十五类：底层通用查询能力
    # ============================================================

    def run_finance_query(self, table_name, filters=None, fields=None, limit=4000):
        """
        通用 finance 库查询
        :param table_name: 表名, 如 'STK_MT_TOTAL', 'FUT_MEMBER_POSITION_RANK'
        :param filters: 筛选条件, 如 {'code': '000001.XSHE', 'date__gte': '2024-01-01'}
        :param fields: 字段列表, 如 ['code', 'date', 'close']
        :param limit: 最大返回条数 (默认4000, JQ限制)
        """
        try:
            # 动态获取表对象
            table = getattr(finance, table_name)
            q = query(table)
            
            # 应用筛选条件
            if filters:
                for key, value in filters.items():
                    # 处理操作符 __gte, __lte 等
                    if '__' in key:
                        field_name, op = key.rsplit('__', 1)
                        field = getattr(table, field_name)
                        if op == 'gte':
                            q = q.filter(field >= value)
                        elif op == 'lte':
                            q = q.filter(field <= value)
                        elif op == 'gt':
                            q = q.filter(field > value)
                        elif op == 'lt':
                            q = q.filter(field < value)
                        elif op == 'eq':
                            q = q.filter(field == value)
                        elif op == 'ne':
                            q = q.filter(field != value)
                        elif op == 'in':
                            q = q.filter(field.in_(value))
                    else:
                        field = getattr(table, key)
                        q = q.filter(field == value)
            
            # 应用字段选择
            if fields:
                table_fields = [getattr(table, f) for f in fields]
                q = q.with_entities(*table_fields)
            
            df = finance.run_query(q)
            
            # 限制返回条数
            if df is not None and not df.empty and limit:
                df = df.head(limit)
            
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def run_macro_query(self, table_name, filters=None, fields=None, limit=4000):
        """
        通用 macro 库查询
        :param table_name: 表名, 如 'MAC_CPI_MONTH', 'MAC_PPI_MONTH'
        :param filters: 筛选条件
        :param fields: 字段列表
        :param limit: 最大返回条数
        """
        try:
            table = getattr(macro, table_name)
            q = query(table)
            
            if filters:
                for key, value in filters.items():
                    if '__' in key:
                        field_name, op = key.rsplit('__', 1)
                        field = getattr(table, field_name)
                        if op == 'gte':
                            q = q.filter(field >= value)
                        elif op == 'lte':
                            q = q.filter(field <= value)
                        elif op == 'gt':
                            q = q.filter(field > value)
                        elif op == 'lt':
                            q = q.filter(field < value)
                        elif op == 'eq':
                            q = q.filter(field == value)
                        elif op == 'in':
                            q = q.filter(field.in_(value))
                    else:
                        field = getattr(table, key)
                        q = q.filter(field == value)
            
            if fields:
                table_fields = [getattr(table, f) for f in fields]
                q = q.with_entities(*table_fields)
            
            df = macro.run_query(q)
            
            if df is not None and not df.empty and limit:
                df = df.head(limit)
            
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def run_opt_query(self, table_name, filters=None, fields=None, limit=4000):
        """
        通用 opt 库查询
        :param table_name: 表名, 如 'OPT_CONTRACT_INFO', 'OPT_DAILY_PRICE'
        :param filters: 筛选条件
        :param fields: 字段列表
        :param limit: 最大返回条数
        """
        try:
            table = getattr(opt, table_name)
            q = query(table)
            
            if filters:
                for key, value in filters.items():
                    if '__' in key:
                        field_name, op = key.rsplit('__', 1)
                        field = getattr(table, field_name)
                        if op == 'gte':
                            q = q.filter(field >= value)
                        elif op == 'lte':
                            q = q.filter(field <= value)
                        elif op == 'gt':
                            q = q.filter(field > value)
                        elif op == 'lt':
                            q = q.filter(field < value)
                        elif op == 'eq':
                            q = q.filter(field == value)
                        elif op == 'in':
                            q = q.filter(field.in_(value))
                    else:
                        field = getattr(table, key)
                        q = q.filter(field == value)
            
            if fields:
                table_fields = [getattr(table, f) for f in fields]
                q = q.with_entities(*table_fields)
            
            df = opt.run_query(q)
            
            if df is not None and not df.empty and limit:
                df = df.head(limit)
            
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def run_bond_query(self, table_name, filters=None, fields=None, limit=4000):
        """
        通用 bond 库查询
        :param table_name: 表名
        :param filters: 筛选条件
        :param fields: 字段列表
        :param limit: 最大返回条数
        """
        try:
            table = getattr(bond, table_name)
            q = query(table)
            
            if filters:
                for key, value in filters.items():
                    if '__' in key:
                        field_name, op = key.rsplit('__', 1)
                        field = getattr(table, field_name)
                        if op == 'gte':
                            q = q.filter(field >= value)
                        elif op == 'lte':
                            q = q.filter(field <= value)
                        elif op == 'gt':
                            q = q.filter(field > value)
                        elif op == 'lt':
                            q = q.filter(field < value)
                        elif op == 'eq':
                            q = q.filter(field == value)
                        elif op == 'in':
                            q = q.filter(field.in_(value))
                    else:
                        field = getattr(table, key)
                        q = q.filter(field == value)
            
            if fields:
                table_fields = [getattr(table, f) for f in fields]
                q = q.with_entities(*table_fields)
            
            df = bond.run_query(q)

            if df is not None and not df.empty and limit:
                df = df.head(limit)

            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第十六类：期货数据
    # ============================================================

    def get_future_contracts(self, types=None, date=None):
        """获取期货合约列表"""
        if types is None:
            types = ['futures']
        df = get_all_securities(types, date)
        return df

    def get_dominant_future(self, underlying_symbol, dt=None):
        """获取期货主力合约代码"""
        try:
            if dt is None:
                dt = pd.Timestamp.now().strftime('%Y-%m-%d')
            dominant = get_dominant_future(underlying_symbol, dt)
            return dominant
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return None

    def get_future_info(self, symbol):
        """获取单只期货基本信息"""
        try:
            info = get_security_info(symbol)
            if info:
                return {
                    'code': info.code,
                    'display_name': info.display_name,
                    'name': info.name,
                    'start_date': str(info.start_date),
                    'end_date': str(info.end_date) if info.end_date else None,
                    'type': info.type
                }
            return {}
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return {}

    def get_future_price(self, symbol, start_date=None, end_date=None, frequency='daily', fields=None, skip_paused=False, fq='none'):
        """获取期货行情数据"""
        try:
            if fields is None:
                fields = ['open', 'close', 'high', 'low', 'volume', 'money']
            df = get_price(
                security=symbol,
                start_date=start_date,
                end_date=end_date,
                frequency=frequency,
                fields=fields,
                skip_paused=skip_paused,
                fq=fq
            )
            if df is not None and 'money' in df.columns:
                df = df.rename(columns={'money': 'amount'})
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_bars(self, symbol, count=100, unit='1d', fields=None, include_now=False):
        """获取期货bar数据"""
        try:
            if fields is None:
                fields = ['open', 'close', 'high', 'low', 'volume', 'money']
            df = get_bars(
                security=symbol,
                count=count,
                unit=unit,
                fields=fields,
                include_now=include_now
            )
            if df is not None and 'money' in df.columns:
                df = df.rename(columns={'money': 'amount'})
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_ticks(self, symbol, start_dt=None, end_dt=None, count=None, fields=None):
        """获取期货tick数据"""
        try:
            df = get_ticks(
                security=symbol,
                start_date=start_dt,
                end_date=end_dt,
                count=count,
                df=True
            )
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_sett_price(self, symbol, start_date=None, end_date=None, count=None):
        """获取期货结算价"""
        try:
            df = get_extras(
                'futures_sett_price',
                symbol,
                start_date=start_date,
                end_date=end_date,
                count=count,
                df=True
            )
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_member_position_rank(self, code=None, rank_type='成交量', limit=None):
        """期货龙虎榜数据"""
        try:
            q = query(finance.FUT_MEMBER_POSITION_RANK)
            if code:
                q = q.filter(finance.FUT_MEMBER_POSITION_RANK.code == code)
            if rank_type:
                q = q.filter(finance.FUT_MEMBER_POSITION_RANK.rank_type == rank_type)
            q = q.order_by(finance.FUT_MEMBER_POSITION_RANK.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_warehouse_receipt(self, underlying_code=None, exchange=None, limit=None):
        """期货仓单数据"""
        try:
            q = query(finance.FUT_WAREHOUSE_RECEIPT)
            if underlying_code:
                q = q.filter(finance.FUT_WAREHOUSE_RECEIPT.underlying_code == underlying_code)
            if exchange:
                q = q.filter(finance.FUT_WAREHOUSE_RECEIPT.exchange == exchange)
            q = q.order_by(finance.FUT_WAREHOUSE_RECEIPT.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_charge(self, code=None, limit=None):
        """期货手续费"""
        try:
            q = query(finance.FUT_CHARGE)
            if code:
                q = q.filter(finance.FUT_CHARGE.code == code)
            q = q.order_by(finance.FUT_CHARGE.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_margin(self, code=None, limit=None):
        """期货保证金"""
        try:
            q = query(finance.FUT_MARGIN)
            if code:
                q = q.filter(finance.FUT_MARGIN.code == code)
            q = q.order_by(finance.FUT_MARGIN.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_future_global_daily(self, symbol=None, start_date=None, end_date=None, limit=None):
        """外盘期货行情"""
        try:
            q = query(finance.FUT_GLOBAL_DAILY)
            if symbol:
                q = q.filter(finance.FUT_GLOBAL_DAILY.symbol == symbol)
            if start_date:
                q = q.filter(finance.FUT_GLOBAL_DAILY.day >= start_date)
            if end_date:
                q = q.filter(finance.FUT_GLOBAL_DAILY.day <= end_date)
            q = q.order_by(finance.FUT_GLOBAL_DAILY.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第十七类：期权数据
    # ============================================================

    def get_opt_contract_info(self, code=None, underlying_symbol=None, limit=None):
        """期权合约基本资料"""
        try:
            q = query(opt.OPT_CONTRACT_INFO)
            if code:
                q = q.filter(opt.OPT_CONTRACT_INFO.code == code)
            if underlying_symbol:
                q = q.filter(opt.OPT_CONTRACT_INFO.underlying_symbol == underlying_symbol)
            q = q.order_by(opt.OPT_CONTRACT_INFO.list_date.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_adjustment(self, code=None, limit=None):
        """期权合约调整记录"""
        try:
            q = query(opt.OPT_ADJUSTMENT)
            if code:
                q = q.filter(opt.OPT_ADJUSTMENT.code == code)
            q = q.order_by(opt.OPT_ADJUSTMENT.effect_date.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_daily_preopen(self, code=None, limit=None):
        """期权每日盘前静态数据"""
        try:
            q = query(opt.OPT_DAILY_PREOPEN)
            if code:
                q = q.filter(opt.OPT_DAILY_PREOPEN.code == code)
            q = q.order_by(opt.OPT_DAILY_PREOPEN.day.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_daily_price(self, code=None, underlying_symbol=None, start_date=None, end_date=None, limit=None):
        """期权日行情数据"""
        try:
            q = query(opt.OPT_DAILY_PRICE)
            if code:
                q = q.filter(opt.OPT_DAILY_PRICE.code == code)
            if underlying_symbol:
                q = q.filter(opt.OPT_DAILY_PRICE.underlying_symbol == underlying_symbol)
            if start_date:
                q = q.filter(opt.OPT_DAILY_PRICE.day >= start_date)
            if end_date:
                q = q.filter(opt.OPT_DAILY_PRICE.day <= end_date)
            q = q.order_by(opt.OPT_DAILY_PRICE.day.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_price(self, symbol, start_date=None, end_date=None, frequency='daily', fields=None, skip_paused=False, fq='none'):
        """期权历史行情"""
        try:
            if fields is None:
                fields = ['open', 'close', 'high', 'low', 'volume', 'money']
            df = get_price(
                security=symbol,
                start_date=start_date,
                end_date=end_date,
                frequency=frequency,
                fields=fields,
                skip_paused=skip_paused,
                fq=fq
            )
            if df is not None and 'money' in df.columns:
                df = df.rename(columns={'money': 'amount'})
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_bars(self, symbol, count=100, unit='1d', fields=None, include_now=False):
        """期权bar数据"""
        try:
            if fields is None:
                fields = ['open', 'close', 'high', 'low', 'volume', 'money']
            df = get_bars(
                security=symbol,
                count=count,
                unit=unit,
                fields=fields,
                include_now=include_now
            )
            if df is not None and 'money' in df.columns:
                df = df.rename(columns={'money': 'amount'})
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_ticks(self, symbol, start_dt=None, end_dt=None, count=None, fields=None):
        """期权tick行情"""
        try:
            df = get_ticks(
                security=symbol,
                start_date=start_dt,
                end_date=end_dt,
                count=count,
                df=True
            )
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_trade_rank_stk(self, underlying_symbol=None, rank_type='成交量', limit=None):
        """ETF期权交易持仓排名"""
        try:
            q = query(opt.OPT_TRADE_RANK_STK)
            if underlying_symbol:
                q = q.filter(opt.OPT_TRADE_RANK_STK.underlying_symbol == underlying_symbol)
            if rank_type:
                q = q.filter(opt.OPT_TRADE_RANK_STK.rank_type == rank_type)
            q = q.order_by(opt.OPT_TRADE_RANK_STK.day.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_risk_indicator(self, code=None, limit=None):
        """期权风险指标(Greeks)"""
        try:
            q = query(opt.OPT_RISK_INDICATOR)
            if code:
                q = q.filter(opt.OPT_RISK_INDICATOR.code == code)
            q = q.order_by(opt.OPT_RISK_INDICATOR.day.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_exercise_info(self, underlying_symbol=None, limit=None):
        """期权行权交收信息"""
        try:
            q = query(opt.OPT_EXERCISE_INFO)
            if underlying_symbol:
                q = q.filter(opt.OPT_EXERCISE_INFO.underlying_symbol == underlying_symbol)
            q = q.order_by(opt.OPT_EXERCISE_INFO.day.desc())
            if limit:
                q = q.limit(limit)
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_opt_list(self, underlying_symbol=None, date=None):
        """获取当前可交易期权列表"""
        try:
            q = query(opt.OPT_CONTRACT_INFO).filter(opt.OPT_CONTRACT_INFO.list_date <= date if date else True)
            if underlying_symbol:
                q = q.filter(opt.OPT_CONTRACT_INFO.underlying_symbol == underlying_symbol)
            q = q.order_by(opt.OPT_CONTRACT_INFO.list_date.desc())
            df = opt.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第十八类：债券数据
    # ============================================================

    def get_bond_list(self, types=None, date=None):
        """获取债券列表"""
        if types is None:
            types = ['bond']
        df = get_all_securities(types, date)
        return df

    def get_bond_basic_info(self, code=None, limit=None):
        """债券基本资料"""
        try:
            q = query(bond.BOND_BASIC_INFO)
            if code:
                q = q.filter(bond.BOND_BASIC_INFO.code == code)
            q = q.order_by(bond.BOND_BASIC_INFO.list_date.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_bond_coupon(self, code=None, limit=None):
        """债券票面利率"""
        try:
            q = query(bond.BOND_COUPON)
            if code:
                q = q.filter(bond.BOND_COUPON.code == code)
            q = q.order_by(bond.BOND_COUPON.start_date.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_bond_interest_payment(self, code=None, limit=None):
        """债券付息信息"""
        try:
            q = query(bond.BOND_INTEREST_PAYMENT)
            if code:
                q = q.filter(bond.BOND_INTEREST_PAYMENT.code == code)
            q = q.order_by(bond.BOND_INTEREST_PAYMENT.pay_date.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_repo_daily_price(self, code=None, start_date=None, end_date=None, limit=None):
        """回购日行情"""
        try:
            q = query(bond.REPO_DAILY_PRICE)
            if code:
                q = q.filter(bond.REPO_DAILY_PRICE.code == code)
            if start_date:
                q = q.filter(bond.REPO_DAILY_PRICE.day >= start_date)
            if end_date:
                q = q.filter(bond.REPO_DAILY_PRICE.day <= end_date)
            q = q.order_by(bond.REPO_DAILY_PRICE.day.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_conbond_basic_info(self, code=None, limit=None):
        """可转债基本资料"""
        try:
            q = query(bond.CONBOND_BASIC_INFO)
            if code:
                q = q.filter(bond.CONBOND_BASIC_INFO.code == code)
            q = q.order_by(bond.CONBOND_BASIC_INFO.list_date.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_conbond_convert_price_adjust(self, code=None, limit=None):
        """可转债转股价调整"""
        try:
            q = query(bond.CONBOND_CONVERT_PRICE_ADJUST)
            if code:
                q = q.filter(bond.CONBOND_CONVERT_PRICE_ADJUST.code == code)
            q = q.order_by(bond.CONBOND_CONVERT_PRICE_ADJUST.effect_date.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_conbond_daily_convert(self, code=None, start_date=None, end_date=None, limit=None):
        """可转债每日转股信息"""
        try:
            q = query(bond.CONBOND_DAILY_CONVERT)
            if code:
                q = q.filter(bond.CONBOND_DAILY_CONVERT.code == code)
            if start_date:
                q = q.filter(bond.CONBOND_DAILY_CONVERT.day >= start_date)
            if end_date:
                q = q.filter(bond.CONBOND_DAILY_CONVERT.day <= end_date)
            q = q.order_by(bond.CONBOND_DAILY_CONVERT.day.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_conbond_daily_price(self, code=None, start_date=None, end_date=None, limit=None):
        """可转债日行情"""
        try:
            q = query(bond.CONBOND_DAILY_PRICE)
            if code:
                q = q.filter(bond.CONBOND_DAILY_PRICE.code == code)
            if start_date:
                q = q.filter(bond.CONBOND_DAILY_PRICE.day >= start_date)
            if end_date:
                q = q.filter(bond.CONBOND_DAILY_PRICE.day <= end_date)
            q = q.order_by(bond.CONBOND_DAILY_PRICE.day.desc())
            if limit:
                q = q.limit(limit)
            df = bond.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_bond_yield_curve(self, date=None, curve_type=None, limit=None):
        """债券收益率曲线"""
        try:
            q = query(finance.BOND_YIELD_CURVE)
            if date:
                q = q.filter(finance.BOND_YIELD_CURVE.day == date)
            if curve_type:
                q = q.filter(finance.BOND_YIELD_CURVE.curve_type == curve_type)
            q = q.order_by(finance.BOND_YIELD_CURVE.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第十九类：基金数据增强
    # ============================================================

    def get_fund_share_daily(self, code=None, date=None, limit=None):
        """场内基金份额（日频）"""
        try:
            q = query(finance.FUND_SHARE_DAILY)
            if code:
                q = q.filter(finance.FUND_SHARE_DAILY.code == code)
            if date:
                q = q.filter(finance.FUND_SHARE_DAILY.day == date)
            q = q.order_by(finance.FUND_SHARE_DAILY.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_fin_indicator(self, code=None, limit=None):
        """基金财务指标"""
        try:
            q = query(finance.FUND_FIN_INDICATOR)
            if code:
                q = q.filter(finance.FUND_FIN_INDICATOR.code == code)
            q = q.order_by(finance.FUND_FIN_INDICATOR.end_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_dividend(self, code=None, limit=None):
        """基金分红拆分"""
        try:
            q = query(finance.FUND_DIVIDEND)
            if code:
                q = q.filter(finance.FUND_DIVIDEND.code == code)
            q = q.order_by(finance.FUND_DIVIDEND.effective_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_mf_daily_profit(self, code=None, limit=None):
        """货币基金收益日报"""
        try:
            q = query(finance.FUND_MF_DAILY_PROFIT)
            if code:
                q = q.filter(finance.FUND_MF_DAILY_PROFIT.code == code)
            q = q.order_by(finance.FUND_MF_DAILY_PROFIT.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_main_info(self, code=None, limit=None):
        """基金主体信息"""
        try:
            q = query(finance.FUND_MAIN_INFO)
            if code:
                q = q.filter(finance.FUND_MAIN_INFO.code == code)
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_portfolio_bond(self, code=None, limit=None):
        """基金持仓债券"""
        try:
            q = query(finance.FUND_PORTFOLIO_BOND)
            if code:
                q = q.filter(finance.FUND_PORTFOLIO_BOND.code == code)
            q = q.order_by(finance.FUND_PORTFOLIO_BOND.pub_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_invest_target(self, code=None, limit=None):
        """ETF跟踪指数信息"""
        try:
            q = query(finance.FUND_INVEST_TARGET)
            if code:
                q = q.filter(finance.FUND_INVEST_TARGET.code == code)
            q = q.order_by(finance.FUND_INVEST_TARGET.pub_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_nav_extras(self, symbols=None, start_date=None, end_date=None, info='acc_net_value'):
        """基金累计/单位净值(get_extras)"""
        try:
            df = get_extras(
                info,
                symbols,
                start_date=start_date,
                end_date=end_date,
                df=True
            )
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第二十类：财务数据增强
    # ============================================================

    def get_balance_sheet(self, symbol, statDate=None, limit=None):
        """资产负债表"""
        try:
            q = query(balance).filter(balance.code == symbol)
            if statDate:
                q = q.filter(balance.statDate == statDate)
            q = q.order_by(balance.statDate.desc())
            if limit:
                q = q.limit(limit)
            df = get_fundamentals(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_cash_flow(self, symbol, statDate=None, limit=None):
        """现金流量表"""
        try:
            q = query(cash_flow).filter(cash_flow.code == symbol)
            if statDate:
                q = q.filter(cash_flow.statDate == statDate)
            q = q.order_by(cash_flow.statDate.desc())
            if limit:
                q = q.limit(limit)
            df = get_fundamentals(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_income_statement(self, symbol, statDate=None, limit=None):
        """利润表"""
        try:
            q = query(income).filter(income.code == symbol)
            if statDate:
                q = q.filter(income.statDate == statDate)
            q = q.order_by(income.statDate.desc())
            if limit:
                q = q.limit(limit)
            df = get_fundamentals(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_bank_indicator(self, symbol, statDate=None, limit=None):
        """银行业特色指标"""
        try:
            q = query(bank_indicator).filter(bank_indicator.code == symbol)
            if statDate:
                q = q.filter(bank_indicator.statDate == statDate)
            q = q.order_by(bank_indicator.statDate.desc())
            if limit:
                q = q.limit(limit)
            df = get_fundamentals(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_security_indicator(self, symbol, statDate=None, limit=None):
        """券商特色指标"""
        try:
            q = query(security_indicator).filter(security_indicator.code == symbol)
            if statDate:
                q = q.filter(security_indicator.statDate == statDate)
            q = q.order_by(security_indicator.statDate.desc())
            if limit:
                q = q.limit(limit)
            df = get_fundamentals(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_insurance_indicator(self, symbol, statDate=None, limit=None):
        """保险特色指标"""
        try:
            q = query(insurance_indicator).filter(insurance_indicator.code == symbol)
            if statDate:
                q = q.filter(insurance_indicator.statDate == statDate)
            q = q.order_by(insurance_indicator.statDate.desc())
            if limit:
                q = q.limit(limit)
            df = get_fundamentals(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fundamentals_continuously(self, symbol, fields=None, end_date=None, count=None, frequency='day'):
        """连续多日财务数据"""
        try:
            df = get_fundamentals_continuously(
                fields=fields,
                end_date=end_date,
                count=count,
                frequency=frequency
            )
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_history_fundamentals(self, symbol, fields=None, date=None):
        """历史财务数据(任意日期)"""
        try:
            q = query(indicator).filter(indicator.code == symbol)
            if date:
                q = q.filter(indicator.day == date)
            df = get_fundamentals(q, date=date)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_audit_opinion(self, symbol=None, limit=None):
        """审计意见"""
        try:
            q = query(finance.STK_AUDIT_OPINION)
            if symbol:
                q = q.filter(finance.STK_AUDIT_OPINION.code == symbol)
            q = q.order_by(finance.STK_AUDIT_OPINION.pub_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_report_disclosure(self, symbol=None, limit=None):
        """定期报告预约披露"""
        try:
            q = query(finance.STK_REPORT_DISCLOSURE)
            if symbol:
                q = q.filter(finance.STK_REPORT_DISCLOSURE.code == symbol)
            q = q.order_by(finance.STK_REPORT_DISCLOSURE.report_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第二十一类：指数数据增强
    # ============================================================

    def get_index_weights(self, index_symbol, date=None):
        """指数成分股权重"""
        try:
            weights = get_index_weights(index_symbol, date=date)
            return weights
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_index_valuation_direct(self, index_symbol, date=None, limit=None):
        """直接获取指数估值表"""
        try:
            q = query(finance.STK_VALUATION_INDEX)
            q = q.filter(finance.STK_VALUATION_INDEX.code == index_symbol)
            if date:
                q = q.filter(finance.STK_VALUATION_INDEX.day == date)
            q = q.order_by(finance.STK_VALUATION_INDEX.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_index_pe_history(self, index_symbol, start_date=None, end_date=None, limit=None):
        """指数PE历史数据"""
        try:
            q = query(finance.STK_VALUATION_INDEX)
            q = q.filter(finance.STK_VALUATION_INDEX.code == index_symbol)
            if start_date:
                q = q.filter(finance.STK_VALUATION_INDEX.day >= start_date)
            if end_date:
                q = q.filter(finance.STK_VALUATION_INDEX.day <= end_date)
            q = q.order_by(finance.STK_VALUATION_INDEX.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_index_pb_history(self, index_symbol, start_date=None, end_date=None, limit=None):
        """指数PB历史数据"""
        try:
            q = query(finance.STK_VALUATION_INDEX)
            q = q.filter(finance.STK_VALUATION_INDEX.code == index_symbol)
            if start_date:
                q = q.filter(finance.STK_VALUATION_INDEX.day >= start_date)
            if end_date:
                q = q.filter(finance.STK_VALUATION_INDEX.day <= end_date)
            q = q.order_by(finance.STK_VALUATION_INDEX.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_index_ps_history(self, index_symbol, start_date=None, end_date=None, limit=None):
        """指数PS历史数据"""
        try:
            q = query(finance.STK_VALUATION_INDEX)
            q = q.filter(finance.STK_VALUATION_INDEX.code == index_symbol)
            if start_date:
                q = q.filter(finance.STK_VALUATION_INDEX.day >= start_date)
            if end_date:
                q = q.filter(finance.STK_VALUATION_INDEX.day <= end_date)
            q = q.order_by(finance.STK_VALUATION_INDEX.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第二十二类：因子/技术指标
    # ============================================================

    def get_factor_values(self, factor_name, symbols=None, start_date=None, end_date=None, limit=None):
        """获取因子值"""
        try:
            from jqlib.technical_analysis import MACD, KDJ, RSI, BOLL
            if factor_name == 'MACD':
                if symbols and start_date and end_date:
                    df = MACD(symbols[0], start_date, end_date)
                    return df
            elif factor_name == 'KDJ':
                if symbols and start_date and end_date:
                    df = KDJ(symbols[0], start_date, end_date)
                    return df
            elif factor_name == 'RSI':
                if symbols and start_date and end_date:
                    df = RSI(symbols[0], start_date, end_date)
                    return df
            elif factor_name == 'BOLL':
                if symbols and start_date and end_date:
                    df = BOLL(symbols[0], start_date, end_date)
                    return df
            return pd.DataFrame()
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stock_alpha_beta(self, symbol, start_date=None, end_date=None):
        """计算股票Alpha/Beta"""
        try:
            from jqlib.alpha_analysis import alpha_beta
            if symbol and start_date and end_date:
                result = alpha_beta(symbol, start_date, end_date)
                return result
            return pd.DataFrame()
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_turnover_rate(self, symbols=None, start_date=None, end_date=None, limit=None):
        """获取换手率"""
        try:
            from jqdata import get_turnover_rate
            if symbols and start_date and end_date:
                df = get_turnover_rate(symbols, start_date=start_date, end_date=end_date)
                return df
            return pd.DataFrame()
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_price_ratio(self, symbols=None, start_date=None, end_date=None, limit=None):
        """获取价格比率"""
        try:
            from jqdata import get_price_ratio
            if symbols and start_date and end_date:
                df = get_price_ratio(symbols, start_date=start_date, end_date=end_date)
                return df
            return pd.DataFrame()
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_billboard(self, stock_code=None, date=None, limit=None):
        """获取龙虎榜数据(新版)"""
        try:
            q = query(finance.STK_BILLBOARD)
            if stock_code:
                q = q.filter(finance.STK_BILLBOARD.code == stock_code)
            if date:
                q = q.filter(finance.STK_BILLBOARD.day == date)
            q = q.order_by(finance.STK_BILLBOARD.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_manager(self, code=None, limit=None):
        """基金经理信息"""
        try:
            q = query(finance.FUND_MANAGER)
            if code:
                q = q.filter(finance.FUND_MANAGER.code == code)
            q = q.order_by(finance.FUND_MANAGER.pub_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_fund_position(self, code=None, limit=None):
        """基金持仓明细"""
        try:
            q = query(finance.FUND_POSITION)
            if code:
                q = q.filter(finance.FUND_POSITION.code == code)
            q = q.order_by(finance.FUND_POSITION.pub_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_index_daily_performance(self, index_symbol=None, start_date=None, end_date=None, limit=None):
        """指数每日表现"""
        try:
            q = query(finance.STK_INDEX_DAILY_PERFORMANCE)
            if index_symbol:
                q = q.filter(finance.STK_INDEX_DAILY_PERFORMANCE.code == index_symbol)
            if start_date:
                q = q.filter(finance.STK_INDEX_DAILY_PERFORMANCE.day >= start_date)
            if end_date:
                q = q.filter(finance.STK_INDEX_DAILY_PERFORMANCE.day <= end_date)
            q = q.order_by(finance.STK_INDEX_DAILY_PERFORMANCE.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    # ============================================================
    # 第二十三类：特色/公司数据增强
    # ============================================================

    def get_stk_managers(self, symbol=None, limit=None):
        """高管信息"""
        try:
            q = query(finance.STK_MANAGERS)
            if symbol:
                q = q.filter(finance.STK_MANAGERS.code == symbol)
            q = q.order_by(finance.STK_MANAGERS.pub_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_corp_action(self, symbol=None, limit=None):
        """公司行为数据"""
        try:
            q = query(finance.STK_CORP_ACTION)
            if symbol:
                q = q.filter(finance.STK_CORP_ACTION.code == symbol)
            q = q.order_by(finance.STK_CORP_ACTION.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_new_share(self, symbol=None, limit=None):
        """新股数据"""
        try:
            q = query(finance.STK_NEW_SHARE)
            if symbol:
                q = q.filter(finance.STK_NEW_SHARE.code == symbol)
            q = q.order_by(finance.STK_NEW_SHARE.list_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_suspension(self, symbol=None, limit=None):
        """停牌数据"""
        try:
            q = query(finance.STK_SUSPENSION)
            if symbol:
                q = q.filter(finance.STK_SUSPENSION.code == symbol)
            q = q.order_by(finance.STK_SUSPENSION.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_ipo(self, symbol=None, limit=None):
        """IPO数据"""
        try:
            q = query(finance.STK_IPO)
            if symbol:
                q = q.filter(finance.STK_IPO.code == symbol)
            q = q.order_by(finance.STK_IPO.list_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_risk(self, symbol=None, limit=None):
        """风险指标"""
        try:
            q = query(finance.STK_RISK)
            if symbol:
                q = q.filter(finance.STK_RISK.code == symbol)
            q = q.order_by(finance.STK_RISK.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_dividend_detail(self, symbol=None, limit=None):
        """分红详情"""
        try:
            q = query(finance.STK_DIVIDEND_DETAIL)
            if symbol:
                q = q.filter(finance.STK_DIVIDEND_DETAIL.code == symbol)
            q = q.order_by(finance.STK_DIVIDEND_DETAIL.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_split_history(self, symbol=None, limit=None):
        """拆股历史"""
        try:
            q = query(finance.STK_SPLIT_HISTORY)
            if symbol:
                q = q.filter(finance.STK_SPLIT_HISTORY.code == symbol)
            q = q.order_by(finance.STK_SPLIT_HISTORY.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_capital_structure(self, symbol=None, limit=None):
        """股本结构"""
        try:
            q = query(finance.STK_CAPITAL_STRUCTURE)
            if symbol:
                q = q.filter(finance.STK_CAPITAL_STRUCTURE.code == symbol)
            q = q.order_by(finance.STK_CAPITAL_STRUCTURE.day.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()

    def get_stk_fin_indicator(self, symbol=None, limit=None):
        """财务指标明细"""
        try:
            q = query(finance.STK_FIN_INDICATOR)
            if symbol:
                q = q.filter(finance.STK_FIN_INDICATOR.code == symbol)
            q = q.order_by(finance.STK_FIN_INDICATOR.end_date.desc())
            if limit:
                q = q.limit(limit)
            df = finance.run_query(q)
            return df
        except Exception as e:
            print(f"__ERROR__: {str(e)}")
            return pd.DataFrame()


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
