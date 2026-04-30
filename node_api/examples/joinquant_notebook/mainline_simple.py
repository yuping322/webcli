print("=" * 70)
print("主线策略测试 - JoinQuant")
print("测试期间: 2024-07-01 至 2025-03-31")
print("=" * 70)

from jqdata import *
import pandas as pd
import numpy as np

START = "2024-07-01"
END = "2025-03-28"

trade_days = get_trade_days(START, END)
print(f"交易日数: {len(trade_days)}")

results = []
count = 0

for i in range(1, min(len(trade_days) - 1, 50)):
    prev_date = trade_days[i - 1]
    curr_date = trade_days[i]
    next_date = trade_days[i + 1]

    try:
        all_stocks = list(get_all_securities(["stock"], curr_date).index)
        all_stocks = [
            s for s in all_stocks if not s.startswith("688") and not s.startswith("4")
        ]

        for stock in all_stocks[:100]:
            try:
                df = get_price(
                    stock, end_date=curr_date, count=2, fields=["close", "open"]
                )
                if df is None or len(df) < 2:
                    continue

                prev_close = df.iloc[-2]["close"]
                today_open = df.iloc[-1]["open"]

                if prev_close <= 0:
                    continue

                open_pct = (today_open / prev_close - 1) * 100

                if -3.0 <= open_pct <= -0.5:
                    buy_price = today_open * 1.005

                    next_df = get_price(
                        stock, end_date=next_date, count=1, fields=["close"]
                    )
                    if next_df is not None and len(next_df) > 0:
                        sell_price = next_df.iloc[-1]["close"]
                        profit = (sell_price / buy_price - 1) * 100
                        results.append(profit)
                        count += 1

                        if count % 5 == 0:
                            print(f"已处理 {count} 笔交易")
                        break
            except:
                continue
    except:
        continue

print("\n" + "=" * 70)
print("结果汇总")
print("=" * 70)

if len(results) > 0:
    arr = np.array(results)
    print(f"交易次数: {len(arr)}")
    print(f"胜率: {(arr > 0).sum() / len(arr) * 100:.1f}%")
    print(f"平均收益: {arr.mean():.2f}%")
    print(f"累计收益: {arr.sum():.1f}%")
    print(f"最大亏损: {arr.min():.2f}%")
    print(f"最大盈利: {arr.max():.2f}%")
else:
    print("无交易记录")

print("\n测试完成!")
