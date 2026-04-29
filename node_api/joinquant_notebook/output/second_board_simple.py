print("=" * 70)
print("二板策略测试 - JoinQuant")
print("测试期间: 2024-07-01 至 2025-03-31")
print("=" * 70)

from jqdata import *
import pandas as pd
import numpy as np

START = "2024-07-01"
END = "2025-03-28"

trade_days = get_trade_days(START, END)
print(f"交易日数: {len(trade_days)}")


def get_zt_count(date):
    all_stocks = list(get_all_securities(["stock"], date).index)
    all_stocks = [
        s for s in all_stocks if not s.startswith("688") and not s.startswith("4")
    ]

    count = 0
    for stock in all_stocks[:300]:
        try:
            df = get_price(stock, end_date=date, count=1, fields=["close", "high"])
            if df is not None and len(df) > 0:
                if df.iloc[-1]["close"] >= df.iloc[-1]["high"] * 0.995:
                    count += 1
        except:
            continue
    return count * 5


results = []
count = 0

for i in range(2, min(len(trade_days) - 1, 50)):
    t1 = trade_days[i]
    t2 = trade_days[i - 1]
    t3 = trade_days[i - 2]
    next_date = trade_days[i + 1]

    try:
        zt_count = get_zt_count(t2)

        if zt_count < 10:
            continue

        all_stocks = list(get_all_securities(["stock"], t1).index)
        all_stocks = [
            s for s in all_stocks if not s.startswith("688") and not s.startswith("4")
        ]

        for stock in all_stocks[:80]:
            try:
                df = get_price(stock, end_date=t1, count=3, fields=["close", "high"])
                if df is None or len(df) < 3:
                    continue

                c1 = df.iloc[-1]["close"]
                h1 = df.iloc[-1]["high"]
                c2 = df.iloc[-2]["close"]
                h2 = df.iloc[-2]["high"]
                c3 = df.iloc[-3]["close"]
                h3 = df.iloc[-3]["high"]

                zt1 = c1 >= h1 * 0.995
                zt2 = c2 >= h2 * 0.995
                not_zt3 = c3 < h3 * 0.99

                if zt1 and zt2 and not_zt3:
                    today_df = get_price(
                        stock, end_date=t1, count=1, fields=["open", "limit_up"]
                    )
                    if today_df is None:
                        continue

                    today_open = today_df.iloc[-1]["open"]
                    limit_up = today_df.iloc[-1]["limit_up"]

                    if today_open < limit_up * 0.99:
                        buy_price = today_open * 1.005

                        next_df = get_price(
                            stock, end_date=next_date, count=1, fields=["close"]
                        )
                        if next_df is not None and len(next_df) > 0:
                            sell_price = next_df.iloc[-1]["close"]
                            profit = (sell_price / buy_price - 1) * 100
                            results.append(
                                {
                                    "date": t1,
                                    "stock": stock,
                                    "profit": profit,
                                    "zt_count": zt_count,
                                }
                            )
                            count += 1

                            if count % 3 == 0:
                                print(f"已处理 {count} 笔交易, ZT={zt_count}")
                            break
            except:
                continue
    except:
        continue

print("\n" + "=" * 70)
print("结果汇总")
print("=" * 70)

if len(results) > 0:
    df = pd.DataFrame(results)
    arr = df["profit"].values

    print(f"交易次数: {len(arr)}")
    print(f"胜率: {(arr > 0).sum() / len(arr) * 100:.1f}%")
    print(f"平均收益: {arr.mean():.2f}%")
    print(f"累计收益: {arr.sum():.1f}%")
    print(f"最大亏损: {arr.min():.2f}%")
    print(f"最大盈利: {arr.max():.2f}%")
    print(f"平均涨停家数: {df['zt_count'].mean():.0f}")
else:
    print("无交易记录")

print("\n测试完成!")
