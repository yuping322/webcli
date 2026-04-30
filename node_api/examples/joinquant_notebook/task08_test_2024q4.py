"""
二板策略测试 - 2024-Q4（年末行情）
测试情绪高涨时段
"""

from jqdata import *

print("=" * 70)
print("二板策略测试 - 2024-Q4（年末行情）")
print("=" * 70)

trade_days = get_trade_days(start_date="2024-10-01", end_date="2024-12-31")
test_dates = [d.strftime('%Y-%m-%d') for d in trade_days[:30]]
print(f"测试日期数: {len(test_dates)}")

results = []

for i, date in enumerate(test_dates[:-1]):
    print(f"\n{i+1}/{len(test_dates)-1}: {date}")
    
    try:
        all_stocks = get_all_securities("stock", date).index.tolist()[:200]
        
        df = get_price(all_stocks, end_date=date, count=1, 
                       fields=['close', 'high_limit'], panel=False)
        df = df.dropna()
        zt_df = df[df['close'] == df['high_limit']]
        zt_stocks = list(zt_df['code'])
        
        print(f"涨停: {len(zt_stocks)}家")
        
        if len(zt_stocks) < 10:
            continue
        
        prev_date = test_dates[i-1] if i > 0 else None
        if not prev_date:
            continue
        
        prev_zt_df = get_price(all_stocks, end_date=prev_date, count=1, 
                               fields=['close', 'high_limit'], panel=False)
        prev_zt_df = prev_zt_df.dropna()
        prev_zt_stocks = list(prev_zt_df[prev_zt_df['close'] == prev_zt_df['high_limit']]['code'])
        
        candidates = list(set(zt_stocks) & set(prev_zt_stocks))
        
        if len(candidates) == 0:
            continue
        
        test_stock = candidates[0]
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
                'profit': profit,
                'zt_count': len(zt_stocks)
            })
            
            print(f"找到: {test_stock}, 收益{profit:+.2f}%")
    
    except Exception as e:
        continue

print("\n" + "=" * 70)
print("结果:")
print("=" * 70)

if results:
    for r in results:
        print(f"{r['date']}: {r['stock']} 涨停{r['zt_count']}家 收益{r['profit']:+.2f}%")
    
    total = sum([r['profit'] for r in results])
    avg = total / len(results)
    win_rate = sum(1 for r in results if r['profit'] > 0) / len(results) * 100
    
    print(f"\n交易: {len(results)}笔, 胜率{win_rate:.1f}%, 平均{avg:.2f}%, 累计{total:.2f}%")
else:
    print("未找到股票")

print("\n=" * 70)
