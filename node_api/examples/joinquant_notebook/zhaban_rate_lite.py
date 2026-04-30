#!/usr/bin/env python3
"""
炸板率指标简化回测 - 高效版
对比A组 vs B组，使用简化收益计算
时间：2024-01-01 至 2025-12-31
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime

print("=" * 80)
print("炸板率指标简化回测 - 高效版")
print("=" * 80)

START_DATE = "2024-01-01"
END_DATE = "2025-12-31"

trade_days = get_trade_days(START_DATE, END_DATE)
print(f"回测区间: {START_DATE} ~ {END_DATE}")
print(f"总交易日: {len(trade_days)}")


def get_zhaban_rate_batch(date):
    """
    高效计算炸板率（批量处理）
    """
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
        fields=["high", "close", "high_limit"],
        panel=False,
        fill_paused=False,
    )
    df = df.dropna()

    if len(df) == 0:
        return 0.0

    # 曾涨停
    touched = df[df["high"] >= df["high_limit"] * 0.995]
    touched_count = len(touched)

    if touched_count == 0:
        return 0.0

    # 炸板
    zhaban_count = len(touched[touched["close"] < touched["high_limit"] * 0.995])

    return zhaban_count / touched_count


def get_zt_count(date):
    """获取涨停数"""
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
    )
    df = df.dropna()

    return len(df[df["close"] >= df["high_limit"] * 0.995])


def get_max_lianban(date):
    """获取最大连板数"""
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
    )
    df = df.dropna()

    zt_stocks = list(df[df["close"] >= df["high_limit"] * 0.995]["code"])

    if len(zt_stocks) == 0:
        return 0

    max_lb = 0
    for stock in zt_stocks[:50]:  # 只检查50只
        try:
            hist = get_price(
                stock,
                end_date=date,
                count=10,
                fields=["close", "high_limit"],
                panel=False,
            )
            if len(hist) == 0:
                continue

            lb_count = 0
            for i in range(len(hist) - 1, -1, -1):
                if hist.iloc[i]["close"] >= hist.iloc[i]["high_limit"] * 0.995:
                    lb_count += 1
                else:
                    break
            max_lb = max(max_lb, lb_count)
        except:
            continue

    return max_lb


def estimate_return_simple(date, prev_date):
    """
    简化收益估算：
    假设买入首板低开股票，持有到次日收盘的平均收益
    """
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (s.startswith("68") or s.startswith("4") or s.startswith("8"))
    ]

    # 获取昨日涨停股
    prev_df = get_price(
        all_stocks,
        end_date=prev_date,
        count=1,
        fields=["close", "high_limit"],
        panel=False,
        fill_paused=False,
    )
    prev_df = prev_df.dropna()
    prev_zt = list(prev_df[prev_df["close"] >= prev_df["high_limit"] * 0.995]["code"])

    if len(prev_zt) == 0:
        return 0.0, 0

    # 获取今日开盘和次日收盘
    returns = []
    for stock in prev_zt[:30]:  # 只检查30只
        try:
            prev_close = get_price(
                stock, end_date=prev_date, count=1, fields=["close"], panel=False
            ).iloc[0]["close"]
            today_open = get_price(
                stock, end_date=date, count=1, fields=["open"], panel=False
            ).iloc[0]["open"]

            # 首板低开：-5% ~ -1%
            open_ratio = today_open / prev_close - 1
            if -0.05 <= open_ratio <= -0.01:
                # 估算次日收益（假设持有到当日最高价）
                today_df = get_price(
                    stock, end_date=date, count=1, fields=["high"], panel=False
                )
                if len(today_df) > 0:
                    sell_price = min(today_df["high"].iloc[0], today_open * 1.1)
                    ret = sell_price / today_open - 1
                    returns.append(ret)
        except:
            continue

    if len(returns) == 0:
        return 0.0, 0

    return np.mean(returns), len(returns)


# 主回测流程
print("\n[开始回测]")
results = []

for i, date in enumerate(trade_days):
    if i == 0:
        continue

    prev_date = trade_days[i - 1]
    date_str = date.strftime("%Y-%m-%d")

    # 计算情绪指标
    zt_count = get_zt_count(date)
    max_lb = get_max_lianban(date)
    zhaban_rate = get_zhaban_rate_batch(date)

    # A组开关
    switch_A = zt_count >= 20 and max_lb >= 2

    # B组开关
    switch_B = zt_count >= 20 and max_lb >= 2 and zhaban_rate < 0.30

    # 简化收益估算
    avg_ret_A = 0.0
    avg_ret_B = 0.0

    if switch_A:
        avg_ret_A, signal_count_A = estimate_return_simple(date, prev_date)

    if switch_B:
        avg_ret_B, signal_count_B = estimate_return_simple(date, prev_date)

    results.append(
        {
            "date": date_str,
            "zt_count": zt_count,
            "max_lianban": max_lb,
            "zhaban_rate": zhaban_rate,
            "switch_A": switch_A,
            "switch_B": switch_B,
            "return_A": avg_ret_A if switch_A else 0.0,
            "return_B": avg_ret_B if switch_B else 0.0,
        }
    )

    if i % 100 == 0:
        print(
            f"{date_str}: 涨停={zt_count}, 连板={max_lb}, 炸板率={zhaban_rate:.1%}, A={'ON' if switch_A else 'OFF'}, B={'ON' if switch_B else 'OFF'}"
        )

df_results = pd.DataFrame(results)

print("\n" + "=" * 80)
print("回测结果统计")
print("=" * 80)

# A组统计
print("\n[A组：涨停家数+连板数]")
days_on_A = df_results[df_results["switch_A"] == True]
print(f"开关开启天数: {len(days_on_A)}/{len(df_results)}")
print(f"累计收益（简化估算）: {df_results['return_A'].sum():.2%}")
print(f"平均单日收益: {df_results[df_results['return_A'] > 0]['return_A'].mean():.2%}")

# B组统计
print("\n[B组：涨停家数+连板数+炸板率<30%]")
days_on_B = df_results[df_results["switch_B"] == True]
print(f"开关开启天数: {len(days_on_B)}/{len(df_results)}")
print(f"累计收益（简化估算）: {df_results['return_B'].sum():.2%}")
print(f"平均单日收益: {df_results[df_results['return_B'] > 0]['return_B'].mean():.2%}")

# 炸板率统计
print("\n[炸板率统计]")
print(f"平均炸板率: {df_results['zhaban_rate'].mean():.2%}")
print(f"炸板率<30%天数: {(df_results['zhaban_rate'] < 0.30).sum()}")
print(f"炸板率>=30%天数: {(df_results['zhaban_rate'] >= 0.30).sum()}")

# 差异分析
print("\n[差异分析]")
diff_days = df_results[df_results["switch_A"] != df_results["switch_B"]]
print(f"开关状态不同天数: {len(diff_days)}")
print(
    f"B组过滤掉的天数: {len(df_results[df_results['switch_A'] & ~df_results['switch_B']])}"
)

if len(diff_days) > 0:
    print("\n过滤掉的典型日期:")
    filtered = df_results[df_results["switch_A"] & ~df_results["switch_B"]].head(10)
    for idx, row in filtered.iterrows():
        print(
            f"{row['date']}: 炸板率={row['zhaban_rate']:.1%}, A收益={row['return_A']:.2%}"
        )

# 收益对比
print("\n[收益对比（简化估算）]")
total_ret_A = df_results["return_A"].sum()
total_ret_B = df_results["return_B"].sum()
diff_ret = total_ret_B - total_ret_A

print(f"A组累计收益: {total_ret_A:.2%}")
print(f"B组累计收益: {total_ret_B:.2%}")
print(f"收益差异: {diff_ret:+.2%}")

if len(days_on_A) > 0 and len(days_on_B) > 0:
    avg_ret_A = days_on_A["return_A"].mean()
    avg_ret_B = days_on_B["return_B"].mean()
    print(f"A组平均单日收益: {avg_ret_A:.2%}")
    print(f"B组平均单日收益: {avg_ret_B:.2%}")
    print(f"平均收益差异: {avg_ret_B - avg_ret_A:+.2%}")

# 结论
print("\n" + "=" * 80)
print("结论")
print("=" * 80)

if diff_ret > 0.05 and len(days_on_B) > 0:
    print("炸板率指标有正向增益")
    print(f"- 收益提升 {diff_ret:+.2%}")
    print(f"- 过滤了 {len(diff_days)} 个高风险交易日")
    print("\n评级: Go")
elif diff_ret > 0.02:
    print("炸板率指标有一定增益，但效果有限")
    print("\n评级: Watch")
else:
    print("炸板率指标无明显增益")
    print("\n评级: No-Go")

print("=" * 80)
print("\n注意：这是简化估算，实际收益需要完整回测验证")
print("建议：使用策略编辑器进行完整回测以获得准确数值")
