print("=" * 60)
print("快速测试 - 仅5天数据")
print("=" * 60)

from jqdata import *
import numpy as np

trade_days = get_trade_days("2025-03-01", "2025-03-28")
print(f"交易日: {len(trade_days)}")

results = []

for i in range(1, min(len(trade_days) - 1, 5)):
    today = trade_days[i]
    next_day = trade_days[i + 1]

    print(f"\n处理: {today}")

    hs300 = get_index_stocks("000300.XSHG", date=today)[:30]

    for stock in hs300:
        try:
            df = get_price(stock, end_date=today, count=2, fields=["close", "high"])
            if df is None or len(df) < 2:
                continue

            close = df.iloc[-1]["close"]
            high = df.iloc[-1]["high"]

            if close >= high * 0.995:
                next_df = get_price(stock, end_date=next_day, count=1, fields=["close"])
                if next_df is not None:
                    profit = (next_df.iloc[-1]["close"] / close - 1) * 100
                    results.append(profit)
                    print(f"  {stock}: 涨停后次日{profit:+.1f}%")
        except:
            continue

print("\n" + "=" * 60)
if len(results) > 0:
    arr = np.array(results)
    print(f"样本: {len(arr)}")
    print(f"平均: {arr.mean():.2f}%")
    print(f"胜率: {(arr > 0).sum() / len(arr) * 100:.1f}%")
print("=" * 60)
