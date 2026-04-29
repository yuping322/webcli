#!/usr/bin/env python3
"""
炸板率指标测试
对比A组（涨停家数+连板数）vs B组（涨停家数+连板数+炸板率<30%）
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("=" * 80)
print("炸板率指标测试")
print("=" * 80)

START_DATE = "2024-01-01"
END_DATE = "2025-12-31"
SAMPLE_DAYS = 20  # 测试20个交易日，快速验证

# 获取交易日
trade_days = get_trade_days(START_DATE, END_DATE)
sample_dates = trade_days[:SAMPLE_DAYS]
print(f"测试日期数: {len(sample_dates)}")


def get_zhaban_rate(date):
    """
    计算炸板率
    炸板率 = 曾涨停但收盘未涨停的股票数 / 曾涨停的股票总数

    实现方法：
    1. 获取当日最高价触及涨停价的股票（曾涨停）
    2. 统计收盘价不等于涨停价的股票（炸板）
    3. 炸板率 = 炸板股数 / 曾涨停股数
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
        fields=["high", "close", "high_limit", "low_limit"],
        panel=False,
        fill_paused=False,
        skip_paused=False,
    )
    df = df.dropna()

    if len(df) == 0:
        return 0.0, 0, 0

    # 曾涨停的股票（最高价触及涨停价）
    touched_limit = df[df["high"] >= df["high_limit"] * 0.995]  # 容忍0.5%误差
    total_touched = len(touched_limit)

    if total_touched == 0:
        return 0.0, 0, 0

    # 炸板股（收盘未封住涨停）
    zhaban = touched_limit[touched_limit["close"] < touched_limit["high_limit"] * 0.995]
    zhaban_count = len(zhaban)

    zhaban_rate = zhaban_count / total_touched

    return zhaban_rate, zhaban_count, total_touched


def get_zt_stocks(date):
    """获取涨停股（收盘封住涨停）"""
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
    zt_df = df[df["close"] >= df["high_limit"] * 0.995]  # 容忍0.5%误差
    return list(zt_df["code"])


def calc_lianban_count(stock, date, max_days=10):
    """计算连板数"""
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
        if df.iloc[i]["close"] >= df.iloc[i]["high_limit"] * 0.995:
            count += 1
        else:
            break
    return count


def calc_sentiment_A(date, prev_date):
    """A组情绪指标：涨停家数+连板数"""
    zt_list = get_zt_stocks(date)
    max_lianban = 0
    if len(zt_list) > 0:
        for stock in zt_list[:30]:
            lb = calc_lianban_count(stock, date)
            max_lianban = max(max_lianban, lb)
    return {
        "zt_count": len(zt_list),
        "max_lianban": max_lianban,
    }


def calc_sentiment_B(date, prev_date):
    """B组情绪指标：涨停家数+连板数+炸板率"""
    sentiment_A = calc_sentiment_A(date, prev_date)
    zhaban_rate, zhaban_count, total_touched = get_zhaban_rate(date)
    sentiment_A["zhaban_rate"] = zhaban_rate
    sentiment_A["zhaban_count"] = zhaban_count
    sentiment_A["total_touched"] = total_touched
    return sentiment_A


def sentiment_switch_A(sentiment):
    """A组开关：涨停>=20 且 连板>=2"""
    return sentiment["zt_count"] >= 20 and sentiment["max_lianban"] >= 2


def sentiment_switch_B(sentiment):
    """B组开关：涨停>=20 且 连板>=2 且 炸板率<30%"""
    return (
        sentiment["zt_count"] >= 20
        and sentiment["max_lianban"] >= 2
        and sentiment["zhaban_rate"] < 0.30
    )


def select_first_board_low_open(date, prev_date):
    """首板低开选股"""
    prev_zt = get_zt_stocks(prev_date)
    if len(prev_zt) == 0:
        return []

    selected = []
    for stock in prev_zt[:30]:
        try:
            prev_price = get_price(
                stock, end_date=prev_date, count=1, fields=["close"], panel=False
            )
            today_price = get_price(
                stock, end_date=date, count=1, fields=["open", "low_limit"], panel=False
            )

            if len(prev_price) == 0 or len(today_price) == 0:
                continue

            prev_close = prev_price.iloc[0]["close"]
            today_open = today_price.iloc[0]["open"]

            open_ratio = today_open / prev_close - 1
            # 首板低开：-5% ~ -1%
            if -0.05 <= open_ratio <= -0.01:
                if today_open > today_price.iloc[0]["low_limit"]:
                    selected.append(stock)
        except:
            continue

    return selected


def backtest_strategy_A(dates):
    """回测A组策略"""
    print("\n" + "=" * 80)
    print("回测A组：涨停家数+连板数")
    print("=" * 80)

    results = []
    for i, date in enumerate(dates):
        if i == 0:
            continue

        prev_date = dates[i - 1]
        date_str = date.strftime("%Y-%m-%d")

        # 计算情绪指标
        sentiment = calc_sentiment_A(date, prev_date)

        # 判断开关
        switch_on = sentiment_switch_A(sentiment)

        # 选股
        selected = select_first_board_low_open(date, prev_date) if switch_on else []

        results.append(
            {
                "date": date_str,
                "zt_count": sentiment["zt_count"],
                "max_lianban": sentiment["max_lianban"],
                "switch_on": switch_on,
                "selected_count": len(selected),
                "selected": selected,
            }
        )

        if i % 5 == 0:
            print(
                f"{date_str}: 涨停={sentiment['zt_count']}, 连板={sentiment['max_lianban']}, 开关={'ON' if switch_on else 'OFF'}, 选股={len(selected)}"
            )

    return pd.DataFrame(results)


def backtest_strategy_B(dates):
    """回测B组策略"""
    print("\n" + "=" * 80)
    print("回测B组：涨停家数+连板数+炸板率<30%")
    print("=" * 80)

    results = []
    for i, date in enumerate(dates):
        if i == 0:
            continue

        prev_date = dates[i - 1]
        date_str = date.strftime("%Y-%m-%d")

        # 计算情绪指标
        sentiment = calc_sentiment_B(date, prev_date)

        # 判断开关
        switch_on = sentiment_switch_B(sentiment)

        # 选股
        selected = select_first_board_low_open(date, prev_date) if switch_on else []

        results.append(
            {
                "date": date_str,
                "zt_count": sentiment["zt_count"],
                "max_lianban": sentiment["max_lianban"],
                "zhaban_rate": sentiment["zhaban_rate"],
                "zhaban_count": sentiment["zhaban_count"],
                "total_touched": sentiment["total_touched"],
                "switch_on": switch_on,
                "selected_count": len(selected),
                "selected": selected,
            }
        )

        if i % 5 == 0:
            print(
                f"{date_str}: 涨停={sentiment['zt_count']}, 连板={sentiment['max_lianban']}, 炸板率={sentiment['zhaban_rate']:.1%}, 开关={'ON' if switch_on else 'OFF'}, 选股={len(selected)}"
            )

    return pd.DataFrame(results)


# 运行回测
print("\n[第一步：A组回测]")
results_A = backtest_strategy_A(sample_dates)

print("\n[第二步：B组回测]")
results_B = backtest_strategy_B(sample_dates)

# 统计对比
print("\n" + "=" * 80)
print("对比统计")
print("=" * 80)

print("\n[A组统计]")
print(f"总交易日: {len(results_A)}")
print(f"开关开启天数: {results_A['switch_on'].sum()}")
print(f"开关关闭天数: {(~results_A['switch_on']).sum()}")
print(f"平均每日选股数: {results_A['selected_count'].mean():.2f}")
print(f"总选股数: {results_A['selected_count'].sum()}")

print("\n[B组统计]")
print(f"总交易日: {len(results_B)}")
print(f"开关开启天数: {results_B['switch_on'].sum()}")
print(f"开关关闭天数: {(~results_B['switch_on']).sum()}")
print(f"平均每日选股数: {results_B['selected_count'].mean():.2f}")
print(f"总选股数: {results_B['selected_count'].sum()}")

# 炸板率统计
print("\n[炸板率统计]")
print(f"平均炸板率: {results_B['zhaban_rate'].mean():.2%}")
print(f"最高炸板率: {results_B['zhaban_rate'].max():.2%}")
print(f"最低炸板率: {results_B['zhaban_rate'].min():.2%}")
print(f"炸板率<30%的天数: {(results_B['zhaban_rate'] < 0.30).sum()}")
print(f"炸板率>=30%的天数: {(results_B['zhaban_rate'] >= 0.30).sum()}")

# 差异分析
print("\n[差异分析]")
diff_dates = results_A[results_A["switch_on"] != results_B["switch_on"]]
print(f"开关状态不同的天数: {len(diff_dates)}")
if len(diff_dates) > 0:
    print("\n差异详情:")
    for idx, row in diff_dates.iterrows():
        print(
            f"{row['date']}: A组={row['switch_on']}, B组={results_B.loc[idx, 'switch_on']}, 炸板率={results_B.loc[idx, 'zhaban_rate']:.2%}"
        )

print("\n" + "=" * 80)
print("测试完成")
print("=" * 80)
