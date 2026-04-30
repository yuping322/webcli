"""
二板策略简化测试 - JoinQuant
测试 2025-Q1 数据（减少处理量）
"""

from jqdata import *

print("=" * 70)
print("二板策略简化测试 - 2025-Q1")
print("=" * 70)

# 获取 2025-Q1 交易日
trade_days = get_trade_days(start_date="2025-01-01", end_date="2025-03-31")
print(f"2025-Q1交易日数: {len(trade_days)}")

# 测试前 10 个交易日
test_dates = [d.strftime('%Y-%m-%d') for d in trade_days[:10]]
print(f"测试日期数: {len(test_dates)}")

results = []

for i, date in enumerate(test_dates[:-1]):
    print(f"\n处理 {i+1}/{len(test_dates)-1}: {date}")
    
    try:
        # 获取涨停股票（限制数量）
        all_stocks = get_all_securities("stock", date).index.tolist()[:200]
        
        df = get_price(all_stocks, end_date=date, count=1, 
                       fields=['close', 'high_limit'], panel=False, fill_paused=False)
        df = df.dropna()
        zt_df = df[df['close'] == df['high_limit']]
        zt_stocks = list(zt_df['code'])
        
        print(f"涨停家数: {len(zt_stocks)}")
        
        if len(zt_stocks) < 10:
            print("情绪开关未触发，跳过")
            continue
        
        # 获取前一日涨停
        prev_date = test_dates[i-1] if i > 0 else None
        if not prev_date:
            continue
        
        prev_zt_df = get_price(all_stocks, end_date=prev_date, count=1, 
                               fields=['close', 'high_limit'], panel=False)
        prev_zt_df = prev_zt_df.dropna()
        prev_zt_stocks = list(prev_zt_df[prev_zt_df['close'] == prev_zt_df['high_limit']]['code'])
        
        # 二板候选：今日涨停 + 昨日涨停
        candidates = list(set(zt_stocks) & set(prev_zt_stocks))
        print(f"二板候选: {len(candidates)}")
        
        if len(candidates) == 0:
            continue
        
        # 测试第一个候选
        test_stock = candidates[0]
        
        # 获取次日价格
        next_date = test_dates[i+1]
        next_prices = get_price(test_stock, end_date=next_date, count=1, 
                                fields=['open', 'close', 'high'], panel=False)
        
        if len(next_prices) > 0:
            buy_price = next_prices['open'].iloc[0] * 1.005
            sell_price = max(next_prices['high'].iloc[0], next_prices['close'].iloc[0])
            profit = (sell_price / buy_price - 1) * 100
            
            results.append({
                'date': next_date,
                'stock': test_stock,
                'profit': profit
            })
            
            print(f"测试股票: {test_stock}, 收益: {profit:+.2f}%")
    
    except Exception as e:
        print(f"错误: {e}")
        continue

print("\n" + "=" * 70)
print("测试结果:")
print("=" * 70)

if results:
    for r in results:
        print(f"{r['date']}: {r['stock']} 收益{r['profit']:+.2f}%")
    
    total_return = sum([r['profit'] for r in results])
    avg_return = total_return / len(results)
    win_count = sum(1 for r in results if r['profit'] > 0)
    win_rate = win_count / len(results) * 100
    
    print(f"\n总交易: {len(results)}笔")
    print(f"胜率: {win_rate:.1f}%")
    print(f"平均收益: {avg_return:.2f}%")
    print(f"累计收益: {total_return:.2f}%")
else:
    print("未找到符合条件的股票")

print("\n" + "=" * 70)
print("测试完成")
print("=" * 70)
