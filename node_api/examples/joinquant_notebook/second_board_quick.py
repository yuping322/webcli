print("=" * 60)
print("二板策略快速测试")
print("=" * 60)

from jqdata import *
import numpy as np

START = "2024-07-01"
END = "2025-03-28"

trade_days = get_trade_days(START, END)
print(f"交易日: {len(trade_days)}")

results = []

for i in range(5, min(len(trade_days) - 1, 30)):
    today = trade_days[i]
    next_day = trade_days[i + 1]

    hs300 = get_index_stocks("000300.XSHG", date=today)

    for stock in hs300[:50]:
        try:
            df = get_price(stock, end_date=today, count=3, fields=["close", "high"])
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
                    stock, end_date=today, count=1, fields=["open", "limit_up"]
                )
                if today_df is None:
                    continue

                open_price = today_df.iloc[-1]["open"]
                limit_up = today_df.iloc[-1]["limit_up"]

                if open_price < limit_up * 0.99:
                    buy_price = open_price * 1.005

                    next_df = get_price(
                        stock, end_date=next_day, count=1, fields=["close"]
                    )
                    if next_df is not None:
                        sell_price = next_df.iloc[-1]["close"]
                        profit = (sell_price / buy_price - 1) * 100
                        results.append(profit)
                        print(f"{today} {stock}: {profit:+.1f}%")
                        break
        except:
            continue

print("\n" + "=" * 60)
print("汇总")
print("=" * 60)

if len(results) > 0:
    arr = np.array(results)
    print(f"交易: {len(arr)}")
    print(f"胜率: {(arr > 0).sum() / len(arr) * 100:.1f}%")
    print(f"平均: {arr.mean():.2f}%")
    print(f"累计: {arr.sum():.1f}%")
else:
    print("无交易")

print("完成!")
