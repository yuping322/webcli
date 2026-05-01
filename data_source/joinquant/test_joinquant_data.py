from jqdata import *
import pandas as pd
from datetime import datetime

class JoinQuantDataExecutor:
    def __init__(self):
        self.name = "JoinQuant"
        self.version = "3.0"

    def get_stock_daily(self, symbol, start_date=None, end_date=None, count=None, adjust="qfq"):
        fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
        fq = fq_map.get(adjust, "pre")
        df = get_price(security=symbol, start_date=start_date, end_date=end_date, count=count,
                       frequency='daily', fields=['open', 'close', 'high', 'low', 'volume', 'money'],
                       skip_paused=False, fq=fq)
        return df

    def get_stock_daily_batch(self, symbols, start_date=None, end_date=None, count=None, adjust="qfq"):
        fq_map = {"qfq": "pre", "hfq": "post", "none": "none"}
        fq = fq_map.get(adjust, "pre")
        df = get_price(security=symbols, start_date=start_date, end_date=end_date, count=count,
                       frequency='daily', fields=['open', 'close', 'high', 'low', 'volume', 'money'],
                       skip_paused=False, fq=fq)
        return df

    def get_stock_minute(self, symbol, date, freq="5min"):
        unit = freq.replace("min", "m")
        df = get_bars(security=symbol, count=100, end_dt=date + " 15:00:00", unit=unit,
                      fields=['open', 'close', 'high', 'low', 'volume', 'money', 'date'], df=True)
        if df is not None and not df.empty:
            df['amount'] = df['money']
        return df

    def get_call_auction(self, symbol, date):
        return get_call_auction(security=symbol, start_date=date, end_date=date)

    def get_ticks(self, symbol, date):
        return get_ticks(security=symbol, start_date=date, end_date=date, df=True)

    def get_valuation(self, symbol, start_date=None, end_date=None):
        q = query(finance.PUBLIC_YIELD_HISTORY).filter(finance.PUBLIC_YIELD_HISTORY.code == symbol)
        if start_date:
            q = q.filter(finance.PUBLIC_YIELD_HISTORY.date >= start_date)
        if end_date:
            q = q.filter(finance.PUBLIC_YIELD_HISTORY.date <= end_date)
        df = finance.run_query(q)
        if df is not None and not df.empty:
            df = df.set_index('date')
        return df

    def get_index_valuation(self, index_symbol, start_date=None, end_date=None):
        stocks = get_index_stocks(index_symbol)
        valuations = []
        for sym in stocks[:100]:
            df = self.get_valuation(sym, start_date, end_date)
            if df is not None and not df.empty:
                valuations.append(df)
        if valuations:
            combined = pd.concat(valuations)
            return combined.groupby(combined.index).mean()
        return pd.DataFrame()

    def get_financial(self, symbol, table="income", period="quarterly"):
        return get_fundamentals(query(indicator).filter(indicator.code == symbol), statDate=period)

    def get_finance_indicators(self, symbol, start_date=None, end_date=None):
        q = query(finance.FINANCIAL_INDICATOR).filter(finance.FINANCIAL_INDICATOR.code == symbol)
        if start_date:
            q = q.filter(finance.FINANCIAL_INDICATOR.pubDate >= start_date)
        if end_date:
            q = q.filter(finance.FINANCIAL_INDICATOR.pubDate <= end_date)
        df = finance.run_query(q)
        if df is not None and not df.empty:
            df = df.set_index('pubDate')
        return df

    def get_dividend(self, symbol):
        q = query(finance.STK_XR_XD).filter(finance.STK_XR_XD.code == symbol).order_by(finance.STK_XR_XD.report_date)
        df = finance.run_query(q)
        return df

    def get_index_daily(self, symbol, start_date=None, end_date=None, count=None):
        df = get_price(security=symbol, start_date=start_date, end_date=end_date, count=count,
                       frequency='daily', fields=['open', 'close', 'high', 'low', 'volume', 'money'],
                       skip_paused=False, fq='none')
        if df is not None:
            df = df.rename(columns={'money': 'amount'})
        return df

    def get_index_components(self, index_symbol, date=None):
        stocks = get_index_stocks(index_symbol, date=date)
        return list(stocks) if stocks is not None else []

    def get_index_list(self, date=None):
        return get_all_securities(['index'], date)

    def get_industry_list(self, level="sw_l1"):
        return get_industries(name=level)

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

    def get_industry_stocks(self, industry_code, date=None):
        stocks = get_industry_stocks(industry_code, date=date)
        return list(stocks) if stocks is not None else []

    def get_market_spot(self, date):
        stocks = list(get_all_securities(['stock'], date).index)
        df = get_price(security=stocks, start_date=date, end_date=date, count=1,
                       frequency='daily', fields=['close', 'volume', 'money'],
                       skip_paused=False, fq='pre')
        return df

    def get_money_flow(self, symbol, start_date=None, end_date=None):
        return get_money_flow(securities=symbol, start_date=start_date, end_date=end_date)

    def get_money_flow_pro(self, symbol, start_date=None, end_date=None):
        return get_money_flow_pro(security=symbol, start_date=start_date, end_date=end_date)

    def get_analyst_forecast(self, symbol, start_date=None, end_date=None):
        q = query(finance.ANALYST_PREDICT).filter(finance.ANALYST_PREDICT.code == symbol)
        if start_date:
            q = q.filter(finance.ANALYST_PREDICT.pubDate >= start_date)
        if end_date:
            q = q.filter(finance.ANALYST_PREDICT.pubDate <= end_date)
        df = finance.run_query(q)
        return df

    def get_shareholder_data(self, symbol, start_date=None, end_date=None):
        q = query(finance.STK_HOLDER_NUM).filter(finance.STK_HOLDER_NUM.code == symbol)
        if start_date:
            q = q.filter(finance.STK_HOLDER_NUM.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_HOLDER_NUM.pub_date <= end_date)
        return finance.run_query(q)

    def get_trading_calendar(self, start_date=None, end_date=None):
        return get_trade_days(start_date=start_date, end_date=end_date)

    def get_stock_info(self, symbol):
        try:
            info = get_security_info(symbol)
            if info:
                return {'name': info.display_name, 'list_date': str(info.start_date) if info.start_date else None,
                        'type': info.type, 'status': info.status}
        except:
            pass
        df = get_all_securities(['stock'])
        if symbol in df.index:
            info = df.loc[symbol]
            return {'name': info.get('display_name', ''), 'list_date': str(info.get('start_date', '') if info.get('start_date') else '')}
        return {}

    def get_security_info(self, symbol):
        info = get_security_info(symbol)
        if info:
            return {'code': info.code, 'name': info.display_name, 'type': info.type,
                    'list_date': str(info.start_date), 'status': info.status}
        return {}

    def get_extras(self, symbol, start_date=None, end_date=None, count=None):
        return get_extras('is_st', symbol, start_date=start_date, end_date=end_date, count=count, df=True)

    def get_all_trade_days(self):
        return get_all_trade_days()

    def get_dragon_tiger_list(self, date):
        return get_billboard_list(date=date)

    def get_dragon_tiger_summary(self, start_date=None, end_date=None):
        return get_billboard_list(start_date=start_date, end_date=end_date)

    def get_limit_up_pool(self, date):
        stocks = list(get_all_securities(['stock']).index[:500])
        df = get_price(security=stocks, start_date=date, end_date=date, frequency='daily',
                       fields=['close', 'high_limit', 'low_limit', 'open', 'volume', 'money'],
                       skip_paused=False, fq='pre')
        if df is not None:
            return df[df['close'] >= df['high_limit']]
        return pd.DataFrame()

    def get_limit_down_pool(self, date):
        stocks = list(get_all_securities(['stock']).index[:500])
        df = get_price(security=stocks, start_date=date, end_date=date, frequency='daily',
                       fields=['close', 'high_limit', 'low_limit', 'open', 'volume', 'money'],
                       skip_paused=False, fq='pre')
        if df is not None:
            return df[df['close'] <= df['low_limit']]
        return pd.DataFrame()

    def get_limit_stats(self, date):
        stocks = list(get_all_securities(['stock']).index[:500])
        df = get_price(security=stocks, start_date=date, end_date=date, frequency='daily',
                       fields=['close', 'high_limit', 'low_limit'], skip_paused=False, fq='pre')
        if df is not None and not df.empty:
            return {'date': date, 'total': len(df), 'limit_up': int((df['close'] >= df['high_limit']).sum()),
                    'limit_down': int((df['close'] <= df['low_limit']).sum())}
        return {'date': date, 'total': 0, 'limit_up': 0, 'limit_down': 0}

    def get_restricted_release(self, start_date=None, end_date=None):
        stocks = list(get_all_securities(['stock']).index[:50])
        return get_locked_shares(stock_list=stocks, start_date=start_date, end_date=end_date)

    def get_restricted_release_detail(self, symbol, start_date=None, end_date=None):
        q = query(finance.STK_LIMITED_SHARES_LIST).filter(finance.STK_LIMITED_SHARES_LIST.code == symbol)
        if start_date:
            q = q.filter(finance.STK_LIMITED_SHARES_LIST.expected_unlimited_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_LIMITED_SHARES_LIST.expected_unlimited_date <= end_date)
        return finance.run_query(q)

    def get_margin_trading(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_MT_TOTAL)
        if start_date:
            q = q.filter(finance.STK_MT_TOTAL.date >= start_date)
        if end_date:
            q = q.filter(finance.STK_MT_TOTAL.date <= end_date)
        q = q.order_by(finance.STK_MT_TOTAL.date)
        return finance.run_query(q)

    def get_mtss(self, symbol, start_date=None, end_date=None):
        return get_mtss(security=symbol, start_date=start_date, end_date=end_date)

    def get_margincash_stocks(self, date=None):
        return list(get_margincash_stocks(date=date)) if get_margincash_stocks(date=date) is not None else []

    def get_marginsec_stocks(self, date=None):
        return list(get_marginsec_stocks(date=date)) if get_marginsec_stocks(date=date) is not None else []

    def get_ah_premium(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_AH_PRICE_COMP)
        if symbol:
            q = q.filter(finance.STK_AH_PRICE_COMP.a_code == symbol)
        if start_date:
            q = q.filter(finance.STK_AH_PRICE_COMP.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_AH_PRICE_COMP.day <= end_date)
        q = q.order_by(finance.STK_AH_PRICE_COMP.day)
        return finance.run_query(q)

    def get_north_money(self, start_date=None, end_date=None):
        q = query(finance.STK_ML_QUOTA)
        if start_date:
            q = q.filter(finance.STK_ML_QUOTA.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_ML_QUOTA.day <= end_date)
        q = q.order_by(finance.STK_ML_QUOTA.day)
        return finance.run_query(q)

    def get_north_money_holdings(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_HK_HOLD_INFO)
        if symbol:
            q = q.filter(finance.STK_HK_HOLD_INFO.code == symbol)
        if start_date:
            q = q.filter(finance.STK_HK_HOLD_INFO.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_HK_HOLD_INFO.day <= end_date)
        q = q.order_by(finance.STK_HK_HOLD_INFO.day)
        return finance.run_query(q)

    def get_north_top_active(self, start_date=None, end_date=None):
        q = query(finance.STK_EL_TOP_ACTIVATE)
        if start_date:
            q = q.filter(finance.STK_EL_TOP_ACTIVATE.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_EL_TOP_ACTIVATE.day <= end_date)
        q = q.order_by(finance.STK_EL_TOP_ACTIVATE.day)
        return finance.run_query(q)

    def get_hk_hold_calendar(self, start_date=None, end_date=None):
        q = query(finance.STK_EXCHANGE_LINK_CALENDAR)
        if start_date:
            q = q.filter(finance.STK_EXCHANGE_LINK_CALENDAR.day >= start_date)
        if end_date:
            q = q.filter(finance.STK_EXCHANGE_LINK_CALENDAR.day <= end_date)
        return finance.run_query(q)

    def get_concept_list(self):
        concepts = get_concepts()
        return concepts if concepts is not None else pd.DataFrame()

    def get_concept_constituents(self, concept_code):
        stocks = get_concept_stocks(concept_code)
        return pd.DataFrame({'symbol': list(stocks)}) if stocks is not None else pd.DataFrame()

    def get_concept(self, symbol):
        return get_concept(symbol) if get_concept(symbol) else {}

    def get_stock_industry(self, symbol):
        return get_industry(symbol) if get_industry(symbol) else {}

    def get_st_stocks(self):
        df = get_all_securities(['stock'])
        return df[df['display_name'].str.contains('ST|星', na=False)].index.tolist()

    def get_status_change(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_STATUS_CHANGE)
        if symbol:
            q = q.filter(finance.STK_STATUS_CHANGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_STATUS_CHANGE.change_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_STATUS_CHANGE.change_date <= end_date)
        return finance.run_query(q)

    def get_etf_list(self):
        return get_all_securities(['etf'])

    def get_etf_hist(self, symbol, start_date=None, end_date=None):
        df = get_price(security=symbol, start_date=start_date, end_date=end_date, frequency='daily',
                       fields=['open', 'close', 'high', 'low', 'volume', 'money'], skip_paused=False, fq='none')
        if df is not None:
            df = df.rename(columns={'money': 'amount'})
        return df

    def get_lof_list(self):
        return get_all_securities(['lof'])

    def get_fund_list(self):
        return get_all_securities(['fund'])

    def get_fund_nav(self, symbol, start_date=None, end_date=None):
        q = query(finance.FUND_NET_VALUE).filter(finance.FUND_NET_VALUE.code == symbol)
        if start_date:
            q = q.filter(finance.FUND_NET_VALUE.day >= start_date)
        if end_date:
            q = q.filter(finance.FUND_NET_VALUE.day <= end_date)
        q = q.order_by(finance.FUND_NET_VALUE.day)
        return finance.run_query(q)

    def get_fund_portfolio(self, symbol):
        q = query(finance.FUND_PORTFOLIO).filter(finance.FUND_PORTFOLIO.code == symbol)
        q = q.order_by(finance.FUND_PORTFOLIO.pub_date.desc())
        return finance.run_query(q)

    def get_fund_portfolio_stock(self, symbol):
        q = query(finance.FUND_PORTFOLIO_STOCK).filter(finance.FUND_PORTFOLIO_STOCK.code == symbol)
        q = q.order_by(finance.FUND_PORTFOLIO_STOCK.pub_date.desc())
        return finance.run_query(q)

    def get_convert_bond_list(self):
        return get_all_securities(['conbond'])

    def get_convert_bond_hist(self, symbol, start_date=None, end_date=None):
        df = get_price(security=symbol, start_date=start_date, end_date=end_date, frequency='daily',
                       fields=['open', 'close', 'high', 'low', 'volume', 'money'], skip_paused=False, fq='none')
        if df is not None:
            df = df.rename(columns={'money': 'amount'})
        return df

    def get_all_factors(self):
        return get_all_factors()

    def get_factor_kanban_values(self, universe='hs300', bt_cycle='month_3', model='long_only',
                                 category=None, skip_paused=False, commision_slippage=0):
        if category is None:
            category = ['quality', 'basics']
        return get_factor_kanban_values(universe=universe, bt_cycle=bt_cycle, model=model,
                                        category=category, skip_paused=skip_paused,
                                        commision_slippage=commision_slippage)

    def get_performance_forecast(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_FIN_FORCAST)
        if symbol:
            q = q.filter(finance.STK_FIN_FORCAST.code == symbol)
        if start_date:
            q = q.filter(finance.STK_FIN_FORCAST.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_FIN_FORCAST.pub_date <= end_date)
        q = q.order_by(finance.STK_FIN_FORCAST.pub_date)
        return finance.run_query(q)

    def get_performance_express(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_PERFORMANCE_LETTERS)
        if symbol:
            q = q.filter(finance.STK_PERFORMANCE_LETTERS.code == symbol)
        if start_date:
            q = q.filter(finance.STK_PERFORMANCE_LETTERS.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_PERFORMANCE_LETTERS.pub_date <= end_date)
        q = q.order_by(finance.STK_PERFORMANCE_LETTERS.pub_date)
        return finance.run_query(q)

    def get_equity_pledge(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHARES_PLEDGE)
        if symbol:
            q = q.filter(finance.STK_SHARES_PLEDGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHARES_PLEDGE.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHARES_PLEDGE.pub_date <= end_date)
        q = q.order_by(finance.STK_SHARES_PLEDGE.pub_date)
        return finance.run_query(q)

    def get_name_history(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_NAME_HISTORY)
        if symbol:
            q = q.filter(finance.STK_NAME_HISTORY.code == symbol)
        if start_date:
            q = q.filter(finance.STK_NAME_HISTORY.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_NAME_HISTORY.pub_date <= end_date)
        q = q.order_by(finance.STK_NAME_HISTORY.pub_date)
        return finance.run_query(q)

    def get_top_shareholders(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHAREHOLDER_TOP10)
        if symbol:
            q = q.filter(finance.STK_SHAREHOLDER_TOP10.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHAREHOLDER_TOP10.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHAREHOLDER_TOP10.pub_date <= end_date)
        q = q.order_by(finance.STK_SHAREHOLDER_TOP10.pub_date)
        return finance.run_query(q)

    def get_top10_float_shareholders(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHAREHOLDER_FLOATING_TOP10)
        if symbol:
            q = q.filter(finance.STK_SHAREHOLDER_FLOATING_TOP10.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHAREHOLDER_FLOATING_TOP10.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHAREHOLDER_FLOATING_TOP10.pub_date <= end_date)
        q = q.order_by(finance.STK_SHAREHOLDER_FLOATING_TOP10.pub_date)
        return finance.run_query(q)

    def get_shareholder_changes(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_SHAREHOLDERS_SHARE_CHANGE)
        if symbol:
            q = q.filter(finance.STK_SHAREHOLDERS_SHARE_CHANGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_SHAREHOLDERS_SHARE_CHANGE.pub_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_SHAREHOLDERS_SHARE_CHANGE.pub_date <= end_date)
        q = q.order_by(finance.STK_SHAREHOLDERS_SHARE_CHANGE.pub_date)
        return finance.run_query(q)

    def get_block_deal(self, symbol=None, start_date=None, end_date=None):
        q = query(finance.STK_BLOCK_DEAL)
        if symbol:
            q = q.filter(finance.STK_BLOCK_DEAL.code == symbol)
        if start_date:
            q = q.filter(finance.STK_BLOCK_DEAL.business_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_BLOCK_DEAL.business_date <= end_date)
        q = q.order_by(finance.STK_BLOCK_DEAL.business_date)
        return finance.run_query(q)

    def get_capital_change(self, symbol, start_date=None, end_date=None):
        q = query(finance.STK_CAPITAL_CHANGE).filter(finance.STK_CAPITAL_CHANGE.code == symbol)
        if start_date:
            q = q.filter(finance.STK_CAPITAL_CHANGE.change_date >= start_date)
        if end_date:
            q = q.filter(finance.STK_CAPITAL_CHANGE.change_date <= end_date)
        q = q.order_by(finance.STK_CAPITAL_CHANGE.change_date)
        return finance.run_query(q)

    def get_employee_info(self, symbol):
        q = query(finance.STK_EMPLOYEE_INFO).filter(finance.STK_EMPLOYEE_INFO.code == symbol)
        return finance.run_query(q)

    def get_all_securities(self, types=None, date=None):
        if types is None:
            types = ['stock']
        return get_all_securities(types, date)

    def get_trade_days(self, start_date=None, end_date=None, count=None):
        return get_trade_days(start_date=start_date, end_date=end_date, count=count)

    def get_current_data(self, symbols):
        df = get_price(security=symbols, count=1, frequency='daily',
                       fields=['open', 'close', 'high', 'low', 'volume', 'money'],
                       skip_paused=False, fq='pre')
        if df is not None and not df.empty:
            return {sym: df.loc[sym].to_dict() for sym in symbols if sym in df.index}
        return {}


executor = JoinQuantDataExecutor()

print("=" * 60)
print("JoinQuant 数据源综合测试")
print(f"时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
print(f"支持方法数: {len([m for m in dir(executor) if not m.startswith('_')])}")
print("=" * 60)

TEST_STOCK = '000001.XSHE'
TEST_STOCKS = ['000001.XSHE', '000002.XSHE']
TEST_DATE = '2024-01-02'
TEST_END_DATE = '2024-01-10'
TEST_INDEX = '000300.XSHG'
TEST_FUND = '510050.XSHG'
TEST_CONCEPT = 'gn007117'

def test_and_print(name, func, *args, **kwargs):
    print(f"\n[{name}]")
    try:
        result = func(*args, **kwargs)
        if result is None:
            print(f"  -> None")
            return ('success', 'None')
        elif isinstance(result, pd.DataFrame):
            print(f"  -> DataFrame {result.shape}: {list(result.columns)[:5]}...")
            return ('success', f'DataFrame({result.shape[0]}x{result.shape[1]})')
        elif isinstance(result, pd.Series):
            print(f"  -> Series len={len(result)}")
            return ('success', 'Series')
        elif isinstance(result, list):
            print(f"  -> list len={len(result)}: {result[:3]}...")
            return ('success', f'list[{len(result)}]')
        elif isinstance(result, dict):
            print(f"  -> dict keys={list(result.keys())[:5]}...")
            return ('success', 'dict')
        else:
            print(f"  -> {type(result).__name__}: {str(result)[:80]}")
            return ('success', str(result)[:40])
    except Exception as e:
        print(f"  -> ERROR: {str(e)[:100]}")
        return ('error', str(e)[:80])

results = []

# 第一类：行情数据
print("\n" + "=" * 60)
print("第一类：行情数据")
print("=" * 60)
results.append(("get_stock_daily", test_and_print("get_stock_daily", executor.get_stock_daily, TEST_STOCK, count=5)))
results.append(("get_stock_daily_batch", test_and_print("get_stock_daily_batch", executor.get_stock_daily_batch, TEST_STOCKS, count=5)))
results.append(("get_stock_minute", test_and_print("get_stock_minute", executor.get_stock_minute, TEST_STOCK, TEST_DATE)))
results.append(("get_call_auction", test_and_print("get_call_auction", executor.get_call_auction, TEST_STOCK, TEST_DATE)))

# 第二类：估值数据
print("\n" + "=" * 60)
print("第二类：估值数据")
print("=" * 60)
results.append(("get_valuation", test_and_print("get_valuation", executor.get_valuation, TEST_STOCK)))
results.append(("get_index_valuation", test_and_print("get_index_valuation", executor.get_index_valuation, TEST_INDEX)))

# 第三类：财务数据
print("\n" + "=" * 60)
print("第三类：财务数据")
print("=" * 60)
results.append(("get_financial", test_and_print("get_financial", executor.get_financial, TEST_STOCK)))
results.append(("get_finance_indicators", test_and_print("get_finance_indicators", executor.get_finance_indicators, TEST_STOCK)))
results.append(("get_dividend", test_and_print("get_dividend", executor.get_dividend, TEST_STOCK)))

# 第四类：指数与行业
print("\n" + "=" * 60)
print("第四类：指数与行业")
print("=" * 60)
results.append(("get_index_daily", test_and_print("get_index_daily", executor.get_index_daily, TEST_INDEX, count=5)))
results.append(("get_index_components", test_and_print("get_index_components", executor.get_index_components, TEST_INDEX)))
results.append(("get_index_list", test_and_print("get_index_list", executor.get_index_list)))
results.append(("get_industry_list", test_and_print("get_industry_list", executor.get_industry_list)))
results.append(("get_industry_classification", test_and_print("get_industry_classification", executor.get_industry_classification, TEST_STOCKS)))
results.append(("get_industry_stocks", test_and_print("get_industry_stocks", executor.get_industry_stocks, 'sw_l1_银行')))

# 第五类：宏观与情绪
print("\n" + "=" * 60)
print("第五类：宏观与情绪")
print("=" * 60)
results.append(("get_market_spot", test_and_print("get_market_spot", executor.get_market_spot, TEST_DATE)))
results.append(("get_money_flow", test_and_print("get_money_flow", executor.get_money_flow, TEST_STOCK, TEST_DATE, TEST_END_DATE)))
results.append(("get_analyst_forecast", test_and_print("get_analyst_forecast", executor.get_analyst_forecast, TEST_STOCK)))
results.append(("get_shareholder_data", test_and_print("get_shareholder_data", executor.get_shareholder_data, TEST_STOCK)))

# 第六类：辅助数据
print("\n" + "=" * 60)
print("第六类：辅助数据")
print("=" * 60)
results.append(("get_trading_calendar", test_and_print("get_trading_calendar", executor.get_trading_calendar, '2024-01-01', '2024-01-10')))
results.append(("get_stock_info", test_and_print("get_stock_info", executor.get_stock_info, TEST_STOCK)))
results.append(("get_security_info", test_and_print("get_security_info", executor.get_security_info, TEST_STOCK)))
results.append(("get_extras", test_and_print("get_extras", executor.get_extras, TEST_STOCK, count=5)))
results.append(("get_all_trade_days", test_and_print("get_all_trade_days", executor.get_all_trade_days)))

# 第七类：交易事件
print("\n" + "=" * 60)
print("第七类：交易事件")
print("=" * 60)
results.append(("get_dragon_tiger_list", test_and_print("get_dragon_tiger_list", executor.get_dragon_tiger_list, TEST_DATE)))
results.append(("get_limit_up_pool", test_and_print("get_limit_up_pool", executor.get_limit_up_pool, TEST_DATE)))
results.append(("get_limit_down_pool", test_and_print("get_limit_down_pool", executor.get_limit_down_pool, TEST_DATE)))
results.append(("get_limit_stats", test_and_print("get_limit_stats", executor.get_limit_stats, TEST_DATE)))
results.append(("get_restricted_release", test_and_print("get_restricted_release", executor.get_restricted_release, '2024-01-01', '2024-03-01')))
results.append(("get_restricted_release_detail", test_and_print("get_restricted_release_detail", executor.get_restricted_release_detail, TEST_STOCK)))

# 第八类：融资融券
print("\n" + "=" * 60)
print("第八类：融资融券与沪深港通")
print("=" * 60)
results.append(("get_margin_trading", test_and_print("get_margin_trading", executor.get_margin_trading, start_date='2024-01-02', end_date='2024-01-05')))
results.append(("get_mtss", test_and_print("get_mtss", executor.get_mtss, TEST_STOCK, '2024-01-02', '2024-01-05')))
results.append(("get_margincash_stocks", test_and_print("get_margincash_stocks", executor.get_margincash_stocks)))
results.append(("get_marginsec_stocks", test_and_print("get_marginsec_stocks", executor.get_marginsec_stocks)))
results.append(("get_ah_premium", test_and_print("get_ah_premium", executor.get_ah_premium, symbol='000002.XSHE')))
results.append(("get_north_money", test_and_print("get_north_money", executor.get_north_money, '2024-01-02', '2024-01-05')))
results.append(("get_north_money_holdings", test_and_print("get_north_money_holdings", executor.get_north_money_holdings, start_date='2024-01-02', end_date='2024-01-05')))

# 第十类：板块与概念
print("\n" + "=" * 60)
print("第十类：板块与概念")
print("=" * 60)
results.append(("get_concept_list", test_and_print("get_concept_list", executor.get_concept_list)))
results.append(("get_stock_industry", test_and_print("get_stock_industry", executor.get_stock_industry, TEST_STOCK)))
results.append(("get_st_stocks", test_and_print("get_st_stocks", executor.get_st_stocks)))
results.append(("get_status_change", test_and_print("get_status_change", executor.get_status_change, symbol=TEST_STOCK)))

# 第十一类：基金与可转债
print("\n" + "=" * 60)
print("第十一类：基金与可转债")
print("=" * 60)
results.append(("get_etf_list", test_and_print("get_etf_list", executor.get_etf_list)))
results.append(("get_etf_hist", test_and_print("get_etf_hist", executor.get_etf_hist, TEST_FUND, count=5)))
results.append(("get_lof_list", test_and_print("get_lof_list", executor.get_lof_list)))
results.append(("get_fund_nav", test_and_print("get_fund_nav", executor.get_fund_nav, '000001', '2024-01-01', '2024-01-10')))
results.append(("get_fund_portfolio", test_and_print("get_fund_portfolio", executor.get_fund_portfolio, '150016')))
results.append(("get_convert_bond_list", test_and_print("get_convert_bond_list", executor.get_convert_bond_list)))
results.append(("get_convert_bond_hist", test_and_print("get_convert_bond_hist", executor.get_convert_bond_hist, '113009.XSHG', count=5)))

# 第十二类：因子数据
print("\n" + "=" * 60)
print("第十二类：因子数据")
print("=" * 60)
results.append(("get_all_factors", test_and_print("get_all_factors", executor.get_all_factors)))
results.append(("get_factor_kanban_values", test_and_print("get_factor_kanban_values", executor.get_factor_kanban_values, 'hs300', 'month_3', 'long_only', ['quality', 'basics'])))

# 第十三类：公司事件
print("\n" + "=" * 60)
print("第十三类：公司事件")
print("=" * 60)
results.append(("get_performance_forecast", test_and_print("get_performance_forecast", executor.get_performance_forecast, symbol=TEST_STOCK)))
results.append(("get_performance_express", test_and_print("get_performance_express", executor.get_performance_express, symbol=TEST_STOCK)))
results.append(("get_equity_pledge", test_and_print("get_equity_pledge", executor.get_equity_pledge, symbol=TEST_STOCK)))
results.append(("get_name_history", test_and_print("get_name_history", executor.get_name_history, symbol=TEST_STOCK)))
results.append(("get_top_shareholders", test_and_print("get_top_shareholders", executor.get_top_shareholders, symbol=TEST_STOCK)))
results.append(("get_top10_float_shareholders", test_and_print("get_top10_float_shareholders", executor.get_top10_float_shareholders, symbol=TEST_STOCK)))
results.append(("get_shareholder_changes", test_and_print("get_shareholder_changes", executor.get_shareholder_changes, symbol=TEST_STOCK)))
results.append(("get_capital_change", test_and_print("get_capital_change", executor.get_capital_change, TEST_STOCK)))
results.append(("get_employee_info", test_and_print("get_employee_info", executor.get_employee_info, TEST_STOCK)))

# 其他
print("\n" + "=" * 60)
print("其他常用API")
print("=" * 60)
results.append(("get_all_securities", test_and_print("get_all_securities", executor.get_all_securities, ['stock'], TEST_DATE)))
results.append(("get_trade_days", test_and_print("get_trade_days", executor.get_trade_days, '2024-01-01', '2024-01-10')))

# 结果汇总
print("\n" + "=" * 60)
print("测试结果汇总")
print("=" * 60)
success = sum(1 for _, (s, _) in results if s == 'success')
error = sum(1 for _, (s, _) in results if s == 'error')
print(f"\n总计: {len(results)} 个测试")
print(f"成功: {success}, 失败: {error}")
print("\n详细结果:")
for name, (status, msg) in results:
    icon = '✓' if status == 'success' else '✗'
    print(f"  {icon} {name}: {msg}")
print(f"\n完成时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
