"""
二板策略最近日期测试 - JoinQuant Notebook
测试时间：2025-01-01 至 2026-03-31
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 80)
print("二板策略最近日期测试（JoinQuant）")
print("测试时间：2025-01-01 至 2026-03-31")
print("=" * 80)

def get_zt_stocks(date):
    """获取涨停股票"""
    all_stocks = get_all_securities("stock", date).index.tolist()
    # 过滤科创板、北交所
    all_stocks = [s for s in all_stocks if not (s.startswith('68') or s.startswith('4') or s.startswith('8') or s.startswith('3'))]
    
    try:
        df = get_price(all_stocks[:500], end_date=date, count=1, 
                       fields=['close', 'high_limit'], panel=False, fill_paused=False)
        df = df.dropna()
        zt_df = df[df['close'] == df['high_limit']]
        return list(zt_df['code'])
    except:
        return []

def get_prev_date(date):
    """获取前一交易日"""
    all_days = [d.strftime('%Y-%m-%d') for d in get_all_trade_days()]
    if date in all_days:
        idx = all_days.index(date)
        if idx > 0:
            return all_days[idx - 1]
    return None

def filter_yzb(stock_list, date):
    """过滤一字板"""
    result = []
    for s in stock_list[:50]:
        try:
            df = get_price(s, end_date=date, count=1, fields=['low', 'high'])
            if df['low'].iloc[0] != df['high'].iloc[0]:
                result.append(s)
        except:
            continue
    return result

def get_turnover_ratio(stock, date):
    """获取换手率"""
    try:
        hsl = HSL([stock], date)
        if stock in hsl[0]:
            return hsl[0][stock]
        return 0
    except:
        return 0

def get_free_cap(stock, date):
    """获取流通市值"""
    try:
        q = query(valuation.circulating_market_cap).filter(valuation.code == stock)
        df = get_fundamentals(q, date=date)
        if len(df) > 0:
            return df['circulating_market_cap'].iloc[0]
        return 0
    except:
        return 0

def check_volume_shrink(stock, date, threshold=1.875):
    """检查缩量条件"""
    try:
        prev_date = get_prev_date(date)
        prev2_date = get_prev_date(prev_date)
        
        if prev_date and prev2_date:
            df = get_price(stock, end_date=prev_date, count=2, fields=['volume'], panel=False)
            if len(df) >= 2:
                yesterday_vol = df.iloc[-1]['volume']
                prev2_vol = df.iloc[-2]['volume']
                if prev2_vol > 0:
                    ratio = yesterday_vol / prev2_vol
                    return ratio <= threshold
        return True
    except:
        return True

def backtest_second_board_recent(start_date, end_date, sentiment_threshold=10):
    """回测二板策略（最近日期）"""
    print(f"\n回测区间: {start_date} 至 {end_date}")
    print(f"情绪阈值: 涨停家数 >= {sentiment_threshold}")
    
    trade_days = get_trade_days(start_date=start_date, end_date=end_date)
    print(f"交易日数: {len(trade_days)}")
    
    results = []
    monthly_results = {}
    
    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime('%Y-%m-%d')
        next_date = trade_days[i + 1].strftime('%Y-%m-%d')
        
        if i % 20 == 0:
            print(f"处理进度: {i}/{len(trade_days)} - {date}")
        
        # 情绪开关
        zt_count = len(get_zt_stocks(date))
        if zt_count < sentiment_threshold:
            continue
        
        prev_date = get_prev_date(date)
        if prev_date is None:
            continue
        
        prev2_date = get_prev_date(prev_date)
        if prev2_date is None:
            continue
        
        # 获取涨停股
        hl_today = get_zt_stocks(date)
        hl_prev = get_zt_stocks(prev_date)
        hl_prev2 = get_zt_stocks(prev2_date)
        
        # 非一字板过滤
        non_yzb = filter_yzb(hl_today, date)
        
        # 二板筛选：今日涨停 + 昨日涨停 - 前日涨停
        candidates = list(set(non_yzb) & set(hl_prev) - set(hl_prev2))
        
        # 换手率过滤
        low_hsl = [s for s in candidates if get_turnover_ratio(s, date) < 30]
        
        # 缩量条件过滤
        low_hsl = [s for s in low_hsl if check_volume_shrink(s, date, 1.875)]
        
        if len(low_hsl) == 0:
            continue
        
        # 按市值排序取最小
        caps = [(s, get_free_cap(s, date)) for s in low_hsl]
        caps.sort(key=lambda x: x[1])
        target = caps[0][0] if len(caps) > 0 else None
        
        if target is None:
            continue
        
        # 模拟交易
        try:
            next_prices = get_price(target, end_date=next_date, count=1, 
                                    fields=['open', 'high', 'close', 'high_limit'], 
                                    panel=False)
            
            open_price = next_prices.iloc[0]['open']
            high_price = next_prices.iloc[0]['high']
            close_price = next_prices.iloc[0]['close']
            high_limit = next_prices.iloc[0]['high_limit']
            
            # 排除涨停开盘
            if open_price == high_limit:
                continue
            
            # 买入价格（滑点+0.5%）
            buy_price = open_price * 1.005
            
            # 卖出价格：取最高价和收盘价的较大值
            sell_price = max(high_price, close_price)
            
            profit_pct = (sell_price / buy_price - 1) * 100
            
            results.append({
                'date': next_date,
                'stock': target,
                'profit': profit_pct,
                'buy_price': buy_price,
                'sell_price': sell_price,
                'zt_count': zt_count
            })
            
            # 月度统计
            month = next_date[:7]
            if month not in monthly_results:
                monthly_results[month] = []
            monthly_results[month].append(profit_pct)
            
        except:
            continue
    
    return results, monthly_results

# 执行测试
print("\n开始测试...")
results, monthly_results = backtest_second_board_recent("2025-01-01", "2026-03-31", sentiment_threshold=10)

# 统计结果
if results:
    df = pd.DataFrame(results)
    
    print("\n" + "=" * 80)
    print("统计结果:")
    print("=" * 80)
    
    total_trades = len(df)
    win_count = (df['profit'] > 0).sum()
    win_rate = win_count / total_trades * 100 if total_trades > 0 else 0
    
    avg_profit = df['profit'].mean()
    cumulative_return = df['profit'].sum()
    
    # 最大回撤
    cumulative = df['profit'].cumsum()
    peak = cumulative.cummax()
    drawdown = peak - cumulative
    max_drawdown = drawdown.max()
    
    # 盈亏比
    wins = df[df['profit'] > 0]['profit']
    losses = df[df['profit'] <= 0]['profit']
    avg_win = wins.mean() if len(wins) > 0 else 0
    avg_loss = abs(losses.mean()) if len(losses) > 0 else 0
    profit_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 0
    
    print(f"总交易次数: {total_trades}")
    print(f"盈利次数: {win_count}")
    print(f"胜率: {win_rate:.2f}%")
    print(f"盈亏比: {profit_loss_ratio:.2f}")
    print(f"平均收益: {avg_profit:.2f}%")
    print(f"累计收益: {cumulative_return:.2f}%")
    print(f"最大回撤: {max_drawdown:.2f}%")
    
    # 月度分布
    print("\n月度收益分布:")
    print("-" * 60)
    for month in sorted(monthly_results.keys()):
        month_trades = len(monthly_results[month])
        month_return = sum(monthly_results[month])
        month_win_rate = sum(1 for r in monthly_results[month] if r > 0) / month_trades * 100
        print(f"{month}: {month_trades}笔, 收益{month_return:+.2f}%, 胜率{month_win_rate:.1f}%")
    
    # 详细交易记录（前20条）
    print("\n详细交易记录（前20条）:")
    print("-" * 80)
    for idx, row in df.head(20).iterrows():
        print(f"{row['date']}: {row['stock']} 买入{row['buy_price']:.2f} 卖出{row['sell_price']:.2f} 收益{row['profit']:+.2f}% 涨停数{row['zt_count']}")
    
    # 保存结果
    result_file = "/Users/fengzhi/Downloads/git/testlixingren/output/task08_joinquant_recent_result.json"
    import json
    
    result_data = {
        'test_period': '2025-01-01 至 2026-03-31',
        'sentiment_threshold': 10,
        'total_trades': total_trades,
        'win_rate': win_rate,
        'profit_loss_ratio': profit_loss_ratio,
        'avg_profit': avg_profit,
        'cumulative_return': cumulative_return,
        'max_drawdown': max_drawdown,
        'monthly_results': monthly_results,
        'trades': df.to_dict('records')
    }
    
    try:
        with open(result_file, 'w') as f:
            json.dump(result_data, f, indent=2)
        print(f"\n结果已保存至: {result_file}")
    except:
        print("\n无法保存结果到本地文件")
    
else:
    print("\n未找到符合条件的二板股票")

print("\n" + "=" * 80)
print("测试完成")
print("=" * 80)
