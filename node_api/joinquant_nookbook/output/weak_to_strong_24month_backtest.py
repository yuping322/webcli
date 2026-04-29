#!/usr/bin/env python3
"""弱转强竞价策略 - 24个月历史数据回测"""

from jqdata import *
from jqfactor import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

print("=" * 70)
print("弱转强竞价策略 - 24个月历史数据回测")
print("回测周期: 2024-01-01 至 2026-03-31 (样本外)")
print("=" * 70)

BACKTEST_START = "2024-01-01"
BACKTEST_END = "2026-03-31"

# ============ 辅助函数 ============
def transform_date(date, date_type):
    if isinstance(date, str):
        dt_date = datetime.strptime(date, '%Y-%m-%d')
        d_date = dt_date.date()
    elif isinstance(date, datetime):
        d_date = date.date()
    elif isinstance(date, pd.Timestamp):
        d_date = date.date()
    else:
        d_date = date
    return d_date

def get_shifted_date(date, days, days_type='T'):
    d_date = transform_date(date, 'd')
    yesterday = d_date + timedelta(-1)
    if days_type == 'T':
        all_trade_days = [i.strftime('%Y-%m-%d') for i in list(get_all_trade_days())]
        if str(yesterday) in all_trade_days:
            shifted_date = all_trade_days[all_trade_days.index(str(yesterday)) + days + 1]
        else:
            for i in range(100):
                last_trade_date = yesterday - timedelta(i)
                if str(last_trade_date) in all_trade_days:
                    shifted_date = all_trade_days[all_trade_days.index(str(last_trade_date)) + days + 1]
                    break
    return shifted_date

def filter_kcbj_stock(initial_list):
    return [stock for stock in initial_list if stock[0] not in ['4', '8'] and stock[:2] != '68']]

def filter_new_stock(initial_list, date, days=50):
    d_date = transform_date(date, 'd')
    return [stock for stock in initial_list if d_date - get_security_info(stock).start_date > timedelta(days=days)]

def filter_st_stock(initial_list, date):
    str_date = transform_date(date, 'd').strftime('%Y-%m-%d')
    try:
        df = get_extras('is_st', initial_list, start_date=str_date, end_date=str_date, df=True)
        df = df.T
        df.columns = ['is_st']
        df = df[df['is_st'] == False]
        return list(df.index)
    except:
        return initial_list

def filter_paused_stock(initial_list, date):
    try:
        df = get_price(initial_list, end_date=date, frequency='daily', fields=['paused'], count=1, panel=False, fill_paused=True)
        df = df[df['paused'] == 0]
        return list(df.code)
    except:
        return initial_list

def prepare_stock_list(date):
    date_str = transform_date(date, 'd').strftime('%Y-%m-%d')
    initial_list = get_all_securities('stock', date_str).index.tolist()
    initial_list = filter_kcbj_stock(initial_list)
    initial_list = filter_new_stock(initial_list, date_str)
    initial_list = filter_st_stock(initial_list, date_str)
    initial_list = filter_paused_stock(initial_list, date_str)
    return initial_list

def get_hl_stock(initial_list, date):
    date_str = transform_date(date, 'd').strftime('%Y-%m-%d')
    df = get_price(initial_list, end_date=date_str, frequency='daily', fields=['close', 'high_limit'], count=1, panel=False, fill_paused=False, skip_paused=False)
    df = df.dropna()
    df = df[df['close'] == df['high_limit']]
    return list(df.code)

def get_ever_hl_stock(initial_list, date):
    date_str = transform_date(date, 'd').strftime('%Y-%m-%d')
    df = get_price(initial_list, end_date=date_str, frequency='daily', fields=['high', 'high_limit'], count=1, panel=False, fill_paused=False, skip_paused=False)
    df = df.dropna()
    df = df[df['high'] == df['high_limit']]
    return list(df.code)

# ============ 1. 获取交易日 ============
print("\n【1】获取交易日列表...")
trade_days = get_trade_days(start_date=BACKTEST_START, end_date=BACKTEST_END)
print(f"  总交易日: {len(trade_days)} 天")

# ============ 2. 统计每日选股池 ============
print("\n【2】统计每日选股池...")

daily_stats = []
for i, day in enumerate(trade_days[:100]):  # 取前100天
    try:
        date_str = day.strftime('%Y-%m-%d')
        prev_date = trade_days[max(0, i-1)]
        prev_date_str = prev_date.strftime('%Y-%m-%d')
        
        initial_list = prepare_stock_list(prev_date_str)
        hl_list = get_hl_stock(initial_list, prev_date_str)
        
        # 排除前两日曾涨停
        date_1 = get_shifted_date(prev_date_str, -1, 'T')
        date_2 = get_shifted_date(prev_date_str, -2, 'T')
        hl1_list = get_ever_hl_stock(initial_list, date_1)
        hl2_list = get_ever_hl_stock(initial_list, date_2)
        
        elements_to_remove = set(hl1_list + hl2_list)
        qualified_list = [s for s in hl_list if s not in elements_to_remove]
        
        daily_stats.append({
            'date': date_str,
            'hl_count': len(hl_list),
            'qualified_count': len(qualified_list)
        })
        
    except Exception as e:
        continue

stats_df = pd.DataFrame(daily_stats)
print(f"  涨停日均: {stats_df['hl_count'].mean():.1f} 只")
print(f"  符合条件日均: {stats_df['qualified_count'].mean():.1f} 只")
print(f"  最小: {stats_df['qualified_count'].min()}, 最大: {stats_df['qualified_count'].max()}")

# ============ 3. 模拟回测 - 简化版 ============
print("\n【3】简化版模拟回测...")

INITIAL_CAPITAL = 100000
capital = INITIAL_CAPITAL
positions = {}
trade_log = []

for i, day in enumerate(trade_days):
    if i < 1:
        continue
    
    try:
        prev_date = trade_days[i-1]
        prev_date_str = prev_date.strftime('%Y-%m-%d')
        current_date_str = day.strftime('%Y-%m-%d')
        
        # 选股
        initial_list = prepare_stock_list(prev_date_str)
        hl_list = get_hl_stock(initial_list, prev_date_str)
        
        date_1 = get_shifted_date(prev_date_str, -1, 'T')
        date_2 = get_shifted_date(prev_date_str, -2, 'T')
        hl1_list = get_ever_hl_stock(initial_list, date_1)
        hl2_list = get_ever_hl_stock(initial_list, date_2)
        
        elements_to_remove = set(hl1_list + hl2_list)
        qualified_list = [s for s in hl_list if s not in elements_to_remove]
        
        # 筛选条件
        stocks_to_buy = []
        for s in qualified_list[:20]:  # 限制数量
            try:
                # 成交额门槛
                prev_data = attribute_history(s, 1, '1d', fields=['close', 'volume', 'money'], skip_paused=True)
                if len(prev_data) == 0:
                    continue
                
                if prev_data['money'][0] < 5e8:  # 降至5亿
                    continue
                
                # 均价涨幅
                avg_increase = prev_data['money'][0] / prev_data['volume'][0] / prev_data['close'][0] * 1.1 - 1
                if avg_increase < 0.07:
                    continue
                
                # 市值门槛
                val_data = get_valuation(s, start_date=prev_date, end_date=prev_date, fields=['market_cap'])
                if val_data.empty or val_data['market_cap'][0] < 30:  # 降至30亿
                    continue
                
                stocks_to_buy.append(s)
                
            except:
                continue
        
        # 买入
        if len(stocks_to_buy) > 0 and capital > 1000:
            buy_value = capital / len(stocks_to_buy)
            for s in stocks_to_buy:
                try:
                    current_data = get_current_data()
                    if s in current_data:
                        price = current_data[s].last_price
                        if price > 0:
                            amount = int(buy_value / price / 100) * 100
                            if amount >= 100:
                                capital -= amount * price
                                positions[s] = {'cost': price, 'amount': amount}
                                trade_log.append({'date': current_date_str, 'action': 'buy', 'stock': s, 'price': price})
                except:
                    continue
        
        # 卖出 - 尾盘统一卖
        current_data = get_current_data()
        stocks_to_sell = []
        for s in list(positions.keys()):
            if s in current_data:
                price = current_data[s].last_price
                high_limit = current_data[s].high_limit
                
                if price == high_limit:
                    continue  # 涨停持有
                
                stocks_to_sell.append(s)
        
        for s in stocks_to_sell:
            if s in positions and s in current_data:
                price = current_data[s].last_price
                value = positions[s]['amount'] * price
                ret = (price / positions[s]['cost'] - 1)
                capital += value * 0.999
                trade_log.append({'date': current_date_str, 'action': 'sell', 'stock': s, 'price': price, 'return': ret})
                del positions[s]
        
    except Exception as e:
        continue

# ============ 4. 绩效统计 ============
print("\n【4】绩效统计...")

sell_trades = [t for t in trade_log if t['action'] == 'sell']
returns = [t['return'] for t in sell_trades if 'return' in t]

if len(returns) > 0:
    total_return = (capital - INITIAL_CAPITAL) / INITIAL_CAPITAL
    annual_return = (1 + total_return) ** (252 / len(trade_days)) - 1
    
    returns_series = pd.Series(returns)
    max_drawdown = (returns_series.cummax() - returns_series).max()
    win_rate = len([r for r in returns if r > 0]) / len(returns)
    
    avg_win = returns_series[returns_series > 0].mean() if len(returns_series[returns_series > 0]) > 0 else 0
    avg_loss = returns_series[returns_series < 0].mean() if len(returns_series[returns_series < 0]) > 0 else 0
    profit_loss_ratio = abs(avg_win / avg_loss) if avg_loss != 0 else 0
    
    print(f"  总交易次数: {len(returns)}")
    print(f"  胜率: {win_rate*100:.1f}%")
    print(f"  总收益率: {total_return*100:.1f}%")
    print(f"  年化收益率: {annual_return*100:.1f}%")
    print(f"  最大回撤: {max_drawdown*100:.1f}%")
    print(f"  平均盈利: {avg_win*100:.2f}%")
    print(f"  平均亏损: {avg_loss*100:.2f}%")
    print(f"  盈亏比: {profit_loss_ratio:.2f}")
else:
    print("  无有效交易")

print("\n" + "=" * 70)
print("【回测完成】")
print("=" * 70)
