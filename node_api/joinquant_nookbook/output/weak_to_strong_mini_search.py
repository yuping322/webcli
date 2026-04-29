#!/usr/bin/env python3
"""弱转强 - 简化网格搜索"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("=" * 60)
print("弱转强策略 - 简化网格搜索")
print("=" * 60)

# 参数网格
PARAM_GRID = [
    {"high_open": (0, 2), "volume_ratio": 3, "market_cap": 30, "money": 5e8},
    {"high_open": (0, 2), "volume_ratio": 5, "market_cap": 30, "money": 5e8},
    {"high_open": (2, 4), "volume_ratio": 3, "market_cap": 30, "money": 5e8},
    {"high_open": (2, 4), "volume_ratio": 5, "market_cap": 50, "money": 5e8},
    {"high_open": (4, 6), "volume_ratio": 3, "market_cap": 70, "money": 7e8},
]


def get_shifted_date(date, days):
    d = datetime.strptime(date, "%Y-%m-%d")
    all_days = [i.strftime("%Y-%m-%d") for i in list(get_all_trade_days())]
    idx = all_days.index(date) + days + 1
    if idx < len(all_days):
        return all_days[idx]
    return date


def test_params(params, start_date, end_date):
    high_min, high_max = params["high_open"]
    vol_ratio = params["volume_ratio"]
    cap_min = params["market_cap"]
    money_min = params["money"]

    trades = []
    trade_days = get_trade_days(start_date=start_date, end_date=end_date)

    for i, date in enumerate(trade_days[:-1]):
        if i % 20 != 0:
            continue

        try:
            date_str = date.strftime("%Y-%m-%d")
            prev_date = get_shifted_date(date_str, -1)

            # 基础过滤
            all_stocks = get_all_securities("stock", date_str).index.tolist()
            all_stocks = [
                s for s in all_stocks if s[0] not in ["4", "8", "3"] and s[:2] != "68"
            ]

            # 昨日涨停
            prices = get_price(
                all_stocks,
                end_date=date_str,
                frequency="daily",
                fields=["close", "high_limit"],
                count=1,
                panel=False,
            )
            if prices.empty:
                continue
            prices = prices.dropna()
            hl_stocks = list(prices[prices["close"] == prices["high_limit"]]["code"])

            if len(hl_stocks) == 0:
                continue

            # 筛选
            for s in hl_stocks[:30]:
                try:
                    prev = get_price(
                        s,
                        end_date=date_str,
                        frequency="daily",
                        fields=["close", "volume", "money"],
                        count=1,
                        panel=False,
                    )
                    if prev.empty:
                        continue

                    if prev["money"].iloc[-1] < money_min:
                        continue

                    val = get_valuation(
                        s, start_date=date, end_date=date, fields=["market_cap"]
                    )
                    if val.empty or val["market_cap"].iloc[-1] < cap_min:
                        continue

                    # 开盘数据
                    next_date = trade_days[i + 1].strftime("%Y-%m-%d")
                    next_data = get_price(
                        s,
                        end_date=next_date,
                        frequency="daily",
                        fields=["open", "close", "high_limit"],
                        count=1,
                        panel=False,
                    )
                    if next_data.empty:
                        continue

                    high_limit = next_data["high_limit"].iloc[-1]
                    open_price = next_data["open"].iloc[-1]
                    close_price = next_data["close"].iloc[-1]

                    open_pct = (open_price / (high_limit / 1.1) - 1) * 100

                    if not (high_min <= open_pct < high_max):
                        continue

                    ret = (close_price - open_price) / open_price * 100
                    trades.append({"date": next_date, "stock": s, "return": ret})

                except:
                    continue

        except:
            continue

    return trades


def calc_metrics(trades):
    if len(trades) == 0:
        return None
    df = pd.DataFrame(trades)
    wins = df[df["return"] > 0]
    losses = df[df["return"] <= 0]

    return {
        "trades": len(trades),
        "win_rate": len(wins) / len(trades) * 100 if len(trades) > 0 else 0,
        "avg_return": df["return"].mean(),
        "total_return": df["return"].sum(),
    }


# 运行测试
print("\n【运行参数测试】")
start = "2024-01-01"
end = "2026-03-31"

for idx, params in enumerate(PARAM_GRID):
    print(
        f"\n测试 {idx + 1}/{len(PARAM_GRID)}: 高开{params['high_open']}, 量比>{params['volume_ratio']}, 市值>{params['market_cap']}"
    )

    trades = test_params(params, start, end)
    metrics = calc_metrics(trades)

    if metrics:
        print(f"  交易次数: {metrics['trades']}")
        print(f"  胜率: {metrics['win_rate']:.1f}%")
        print(f"  平均收益: {metrics['avg_return']:.2f}%")
        print(f"  总收益: {metrics['total_return']:.1f}%")
    else:
        print("  无交易")

print("\n完成!")
