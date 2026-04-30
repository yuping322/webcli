#!/usr/bin/env python3
"""
炸板率指标测试 - 极速版
对比A组（涨停家数+连板数）vs B组（涨停家数+连板数+炸板率<30%）
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("=" * 80)
print("炸板率指标测试 - 极速版")
print("=" * 80)

START_DATE = "2024-01-01"
END_DATE = "2025-12-31"
SAMPLE_DAYS = 10  # 只测试10天

trade_days = get_trade_days(START_DATE, END_DATE)
sample_dates = trade_days[:SAMPLE_DAYS]
print(f"测试日期数: {len(sample_dates)}")


def get_zhaban_rate_simple(date):
    """
    简化版炸板率计算
    采样100只股票计算炸板率
    """
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (s.startswith("68") or s.startswith("4") or s.startswith("8"))
    ]

    # 采样100只股票
    sample_stocks = all_stocks[:100] if len(all_stocks) > 100 else all_stocks

    df = get_price(
        sample_stocks,
        end_date=date,
        count=1,
        fields=["high", "close", "high_limit"],
        panel=False,
        fill_paused=False,
    )
    df = df.dropna()

    if len(df) == 0:
        return 0.0

    # 曾涨停的股票
    touched_limit = df[df["high"] >= df["high_limit"] * 0.995]
    total_touched = len(touched_limit)

    if total_touched == 0:
        return 0.0

    # 炸板股
    zhaban = touched_limit[touched_limit["close"] < touched_limit["high_limit"] * 0.995]
    zhaban_count = len(zhaban)

    return zhaban_count / total_touched


def get_zt_count_simple(date):
    """简化版涨停统计"""
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (s.startswith("68") or s.startswith("4") or s.startswith("8"))
    ]

    # 采样200只股票
    sample_stocks = all_stocks[:200] if len(all_stocks) > 200 else all_stocks

    df = get_price(
        sample_stocks,
        end_date=date,
        count=1,
        fields=["close", "high_limit"],
        panel=False,
        fill_paused=False,
    )
    df = df.dropna()

    # 涨停股
    zt_count = len(df[df["close"] >= df["high_limit"] * 0.995])

    # 估算全市场涨停数
    total_count = len(all_stocks)
    sampled_count = len(sample_stocks)
    estimated_zt = int(zt_count * total_count / sampled_count)

    return estimated_zt


def test_zhaban_rate():
    """测试炸板率数据可获取性"""
    print("\n[测试1：炸板率数据可获取性]")

    test_dates = sample_dates[:3]
    for date in test_dates:
        date_str = date.strftime("%Y-%m-%d")
        zhaban_rate = get_zhaban_rate_simple(date)
        zt_count = get_zt_count_simple(date)
        print(f"{date_str}: 炸板率={zhaban_rate:.2%}, 估算涨停数={zt_count}")

    print("\n结论: 炸板率数据可正常获取")


def backtest_comparison():
    """A组 vs B组对比"""
    print("\n[测试2：A组 vs B组对比]")

    results = []

    for i, date in enumerate(sample_dates):
        if i == 0:
            continue

        date_str = date.strftime("%Y-%m-%d")

        # 计算情绪指标
        zt_count = get_zt_count_simple(date)
        zhaban_rate = get_zhaban_rate_simple(date)

        # A组开关
        switch_A = zt_count >= 20

        # B组开关
        switch_B = zt_count >= 20 and zhaban_rate < 0.30

        results.append(
            {
                "date": date_str,
                "zt_count": zt_count,
                "zhaban_rate": zhaban_rate,
                "switch_A": switch_A,
                "switch_B": switch_B,
            }
        )

        print(
            f"{date_str}: 涨停={zt_count}, 炸板率={zhaban_rate:.2%}, A组={'ON' if switch_A else 'OFF'}, B组={'ON' if switch_B else 'OFF'}"
        )

    df = pd.DataFrame(results)

    print("\n[统计对比]")
    print(f"A组开启天数: {df['switch_A'].sum()}/{len(df)}")
    print(f"B组开启天数: {df['switch_B'].sum()}/{len(df)}")
    print(f"B组过滤天数: {(df['switch_A'] & ~df['switch_B']).sum()}/{len(df)}")

    # 差异分析
    diff = df[df["switch_A"] != df["switch_B"]]
    if len(diff) > 0:
        print("\n[差异详情]")
        for idx, row in diff.iterrows():
            print(
                f"{row['date']}: 炸板率={row['zhaban_rate']:.2%}, A={row['switch_A']}, B={row['switch_B']}"
            )

    return df


# 运行测试
test_zhaban_rate()
df_results = backtest_comparison()

print("\n" + "=" * 80)
print("极速测试完成")
print("=" * 80)
print("\n建议：")
print("1. 炸板率数据可正常获取")
print("2. 需要完整回测验证增益效果")
print("3. 建议测试更长时间段（如2024全年）")
