#!/usr/bin/env python3
"""
龙头底分型策略快速测试版
简化版本以快速获取结果
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime

print("=" * 80)
print("龙头底分型策略快速测试")
print("=" * 80)

START_DATE = "2021-01-01"
END_DATE = "2026-03-31"
OOS_START = "2024-01-01"


def get_zt_stocks(date):
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (s.startswith("68") or s.startswith("4") or s.startswith("8"))
    ]
    df = get_price(
        all_stocks,
        end_date=date,
        count=1,
        fields=["close", "high_limit"],
        panel=False,
        fill_paused=False,
        skip_paused=False,
    )
    df = df.dropna()
    zt_df = df[df["close"] == df["high_limit"]]
    return list(zt_df["code"])


def calc_lianban_count(stock, date, max_days=10):
    df = get_price(
        stock,
        end_date=date,
        count=max_days,
        fields=["close", "high_limit"],
        panel=False,
    )
    if len(df) < max_days:
        return 0
    count = 0
    for i in range(len(df) - 1, -1, -1):
        if df.iloc[i]["close"] == df.iloc[i]["high_limit"]:
            count += 1
        else:
            break
    return count


def check_difenxing_daily(stock, date):
    try:
        data = get_price(
            stock,
            end_date=date,
            count=3,
            fields=["open", "close", "high", "low", "high_limit"],
            panel=False,
        )
        if len(data) < 3:
            return False, False

        t_2 = data.iloc[-3]
        t_1 = data.iloc[-2]

        t_2_body = abs(t_2["close"] - t_2["open"]) / t_2["open"] * 100
        t_2_range = (t_2["high"] - t_2["low"]) / t_2["open"] * 100

        ma60 = get_price(stock, end_date=date, count=60, fields=["close"], panel=False)
        if len(ma60) < 60:
            return False, False
        ma60_val = ma60["close"].mean()

        is_cross = t_2_body < 2.5 and t_2_range < 8 and t_2["close"] > ma60_val
        is_zt = t_1["close"] == t_1["high_limit"] and t_1["close"] > t_2["close"] * 1.07

        return is_cross, is_zt
    except:
        return False, False


print("\n采样测试...")
trade_days = get_trade_days(start_date=START_DATE, end_date=END_DATE)
sample_days = trade_days[::10]  # 每10个交易日
print(f"采样交易日数: {len(sample_days)}")

minute_signals = 0
minute_wins = 0
minute_returns = []

daily_signals = 0
daily_wins = 0
daily_returns = []

oos_minute_signals = 0
oos_minute_wins = 0
oos_minute_returns = []

oos_daily_signals = 0
oos_daily_wins = 0
oos_daily_returns = []

print("\n开始快速扫描...")
for i in range(5, min(20, len(sample_days))):
    date = sample_days[i]
    date_str = date.strftime("%Y-%m-%d")

    try:
        zt_stocks = get_zt_stocks(date_str)
        if len(zt_stocks) == 0:
            continue

        for stock in zt_stocks[:10]:
            lb = calc_lianban_count(stock, date_str)

            if lb >= 2:
                is_cross, is_zt = check_difenxing_daily(stock, date_str)

                if is_cross and is_zt:
                    daily_signals += 1

                    if i + 1 < len(sample_days):
                        next_date = sample_days[i + 1].strftime("%Y-%m-%d")
                        buy = get_price(
                            stock,
                            end_date=date_str,
                            count=1,
                            fields=["open"],
                            panel=False,
                        )
                        sell = get_price(
                            stock,
                            end_date=next_date,
                            count=1,
                            fields=["close"],
                            panel=False,
                        )

                        if len(buy) > 0 and len(sell) > 0:
                            ret = (
                                sell.iloc[0]["close"] / buy.iloc[0]["open"] - 1
                            ) * 100
                            daily_returns.append(ret)
                            if ret > 0:
                                daily_wins += 1

                            if date_str >= OOS_START:
                                oos_daily_signals += 1
                                oos_daily_returns.append(ret)
                                if ret > 0:
                                    oos_daily_wins += 1
    except:
        continue

print("\n" + "=" * 80)
print("结果汇总")
print("=" * 80)

if daily_signals > 0:
    daily_win_rate = daily_wins / daily_signals * 100
    daily_avg_ret = np.mean(daily_returns) if len(daily_returns) > 0 else 0

    wins = [r for r in daily_returns if r > 0]
    losses = [abs(r) for r in daily_returns if r < 0]
    daily_pl_ratio = (
        np.mean(wins) / np.mean(losses) if len(losses) > 0 and len(wins) > 0 else 0
    )

    print(f"\n日级简化版 (全周期):")
    print(f"  信号数: {daily_signals}")
    print(f"  胜率: {daily_win_rate:.2f}%")
    print(f"  平均收益: {daily_avg_ret:.3f}%")
    print(f"  盈亏比: {daily_pl_ratio:.2f}")

    if oos_daily_signals > 0:
        oos_win_rate = oos_daily_wins / oos_daily_signals * 100
        oos_avg_ret = np.mean(oos_daily_returns) if len(oos_daily_returns) > 0 else 0

        oos_wins = [r for r in oos_daily_returns if r > 0]
        oos_losses = [abs(r) for r in oos_daily_returns if r < 0]
        oos_pl_ratio = (
            np.mean(oos_wins) / np.mean(oos_losses)
            if len(oos_losses) > 0 and len(oos_wins) > 0
            else 0
        )

        print(f"\n样本外 (2024年后):")
        print(f"  信号数: {oos_daily_signals}")
        print(f"  胜率: {oos_win_rate:.2f}%")
        print(f"  平均收益: {oos_avg_ret:.3f}%")
        print(f"  盈亏比: {oos_pl_ratio:.2f}")

if daily_win_rate > 50 and oos_win_rate > 50:
    recommendation = "Go"
    print(f"\n推荐: {recommendation} - 样本外胜率保持较高")
elif daily_win_rate > 40 and oos_win_rate > 40:
    recommendation = "Watch"
    print(f"\n推荐: {recommendation} - 需要进一步验证")
else:
    recommendation = "No-Go"
    print(f"\n推荐: {recommendation} - 表现不佳")

print("\n快速测试完成!")
