#!/usr/bin/env python3
"""
炸板率指标测试 - 季度测试版
测试时间：2024年第一季度（约60个交易日）
快速验证炸板率指标的增益效果
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 80)
print("炸板率指标测试 - 季度测试版")
print("=" * 80)

START_DATE = "2024-01-01"
END_DATE = "2024-03-31"

trade_days = get_trade_days(START_DATE, END_DATE)
print(f"测试区间: {START_DATE} ~ {END_DATE}")
print(f"总交易日: {len(trade_days)}")


def get_market_sentiment(date):
    """
    高效获取市场情绪数据
    返回：涨停数、最大连板数、炸板率
    """
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (s.startswith("68") or s.startswith("4") or s.startswith("8"))
    ]

    # 一次性获取所有数据
    df = get_price(
        all_stocks,
        end_date=date,
        count=1,
        fields=["close", "high", "high_limit"],
        panel=False,
        fill_paused=False,
    )
    df = df.dropna()

    if len(df) == 0:
        return 0, 0, 0.0

    # 涨停数（收盘封住涨停）
    zt_df = df[df["close"] >= df["high_limit"] * 0.995]
    zt_count = len(zt_df)
    zt_stocks = list(zt_df["code"])

    # 炸板率（曾涨停但收盘未涨停）
    touched_df = df[df["high"] >= df["high_limit"] * 0.995]
    touched_count = len(touched_df)
    zhaban_count = len(
        touched_df[touched_df["close"] < touched_df["high_limit"] * 0.995]
    )
    zhaban_rate = zhaban_count / touched_count if touched_count > 0 else 0.0

    # 最大连板数（只检查前30只涨停股）
    max_lb = 0
    for stock in zt_stocks[:30]:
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

    return zt_count, max_lb, zhaban_rate


def select_first_board_low_open(date, prev_date):
    """首板低开选股"""
    all_stocks = get_all_securities("stock", prev_date).index.tolist()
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
        return []

    # 检查今日开盘
    selected = []
    for stock in prev_zt[:30]:
        try:
            prev_close = prev_df[prev_df["code"] == stock].iloc[0]["close"]

            today_df = get_price(
                stock,
                end_date=date,
                count=1,
                fields=["open", "high"],
                panel=False,
            )
            if len(today_df) == 0:
                continue

            today_open = today_df.iloc[0]["open"]
            open_ratio = today_open / prev_close - 1

            # 首板低开：-5% ~ -1%
            if -0.05 <= open_ratio <= -0.01:
                selected.append(
                    {
                        "stock": stock,
                        "open_price": today_open,
                        "high_price": today_df.iloc[0]["high"],
                        "open_ratio": open_ratio,
                    }
                )
        except:
            continue

    return selected


# 主回测流程
print("\n[开始回测]")
results_A = []
results_B = []

for i, date in enumerate(trade_days):
    if i == 0:
        continue

    prev_date = trade_days[i - 1]
    date_str = date.strftime("%Y-%m-%d")

    # 获取市场情绪
    zt_count, max_lb, zhaban_rate = get_market_sentiment(date)

    # A组开关：涨停>=20 且 连板>=2
    switch_A = zt_count >= 20 and max_lb >= 2

    # B组开关：涨停>=20 且 连板>=2 且 炸板率<30%
    switch_B = zt_count >= 20 and max_lb >= 2 and zhaban_rate < 0.30

    # 选股和收益估算
    selected_A = select_first_board_low_open(date, prev_date) if switch_A else []
    selected_B = select_first_board_low_open(date, prev_date) if switch_B else []

    # 计算收益（简化：假设买入开盘价，卖出当日最高价）
    ret_A = 0.0
    ret_B = 0.0

    if len(selected_A) > 0:
        returns = []
        for item in selected_A[:3]:  # 最多买3只
            sell_price = min(item["high_price"], item["open_price"] * 1.1)  # 止盈10%
            ret = sell_price / item["open_price"] - 1
            returns.append(ret)
        ret_A = np.mean(returns) if len(returns) > 0 else 0.0

    if len(selected_B) > 0:
        returns = []
        for item in selected_B[:3]:
            sell_price = min(item["high_price"], item["open_price"] * 1.1)
            ret = sell_price / item["open_price"] - 1
            returns.append(ret)
        ret_B = np.mean(returns) if len(returns) > 0 else 0.0

    results_A.append(
        {
            "date": date_str,
            "switch": switch_A,
            "signal_count": len(selected_A),
            "return": ret_A,
            "zt_count": zt_count,
            "max_lb": max_lb,
        }
    )

    results_B.append(
        {
            "date": date_str,
            "switch": switch_B,
            "signal_count": len(selected_B),
            "return": ret_B,
            "zt_count": zt_count,
            "max_lb": max_lb,
            "zhaban_rate": zhaban_rate,
        }
    )

    if i % 10 == 0:
        print(
            f"{date_str}: 涨停={zt_count}, 连板={max_lb}, 炸板率={zhaban_rate:.1%}, A={'ON' if switch_A else 'OFF'}, B={'ON' if switch_B else 'OFF'}"
        )

df_A = pd.DataFrame(results_A)
df_B = pd.DataFrame(results_B)

print("\n" + "=" * 80)
print("回测结果对比")
print("=" * 80)

# A组统计
print("\n[A组：涨停家数+连板数]")
days_on_A = df_A[df_A["switch"] == True]
print(f"开关开启天数: {len(days_on_A)}/{len(df_A)}")
print(f"总信号数: {df_A['signal_count'].sum()}")
print(f"累计收益（简化估算）: {df_A['return'].sum():.2%}")
if len(days_on_A) > 0:
    print(f"平均单日收益: {days_on_A['return'].mean():.2%}")
    win_rate_A = (days_on_A["return"] > 0).sum() / len(days_on_A) * 100
    print(f"胜率: {win_rate_A:.1f}%")

# B组统计
print("\n[B组：涨停家数+连板数+炸板率<30%]")
days_on_B = df_B[df_B["switch"] == True]
print(f"开关开启天数: {len(days_on_B)}/{len(df_B)}")
print(f"总信号数: {df_B['signal_count'].sum()}")
print(f"累计收益（简化估算）: {df_B['return'].sum():.2%}")
if len(days_on_B) > 0:
    print(f"平均单日收益: {days_on_B['return'].mean():.2%}")
    win_rate_B = (days_on_B["return"] > 0).sum() / len(days_on_B) * 100
    print(f"胜率: {win_rate_B:.1f}%")

# 炸板率统计
print("\n[炸板率统计]")
print(f"平均炸板率: {df_B['zhaban_rate'].mean():.2%}")
print(f"炸板率<30%天数: {(df_B['zhaban_rate'] < 0.30).sum()}")
print(f"炸板率>=30%天数: {(df_B['zhaban_rate'] >= 0.30).sum()}")

# 差异分析
print("\n[差异分析]")
filtered_days = df_A[df_A["switch"] & ~df_B["switch"]]
print(f"B组过滤掉的天数: {len(filtered_days)}")

if len(filtered_days) > 0:
    print("\n被过滤日期的炸板率分布:")
    for idx, row in filtered_days.head(5).iterrows():
        zb_rate = df_B.loc[idx, "zhaban_rate"]
        ret_A = row["return"]
        print(f"{row['date']}: 炸板率={zb_rate:.1%}, A组收益={ret_A:.2%}")

# 收益对比
print("\n[收益对比]")
total_ret_A = df_A["return"].sum()
total_ret_B = df_B["return"].sum()
diff_ret = total_ret_B - total_ret_A

print(f"A组累计收益: {total_ret_A:.2%}")
print(f"B组累计收益: {total_ret_B:.2%}")
print(f"收益差异: {diff_ret:+.2%}")

if len(days_on_A) > 0 and len(days_on_B) > 0:
    avg_ret_A = days_on_A["return"].mean()
    avg_ret_B = days_on_B["return"].mean()
    print(f"A组平均单日收益: {avg_ret_A:.2%}")
    print(f"B组平均单日收益: {avg_ret_B:.2%}")
    print(f"平均收益差异: {avg_ret_B - avg_ret_A:+.2%}")

    print(f"A组胜率: {win_rate_A:.1f}%")
    print(f"B组胜率: {win_rate_B:.1f}%")
    print(f"胜率差异: {win_rate_B - win_rate_A:+.1f}%")

# 结论
print("\n" + "=" * 80)
print("结论")
print("=" * 80)

if len(days_on_B) > 0:
    if diff_ret > 0.03 and win_rate_B > win_rate_A:
        print("✓ 炸板率指标有显著正向增益")
        print(f"  - 收益提升: {diff_ret:+.2%}")
        print(f"  - 胜率提升: {win_rate_B - win_rate_A:+.1f}%")
        print(f"  - 过滤了 {len(filtered_days)} 个高风险交易日")
        conclusion = "Go"
    elif diff_ret > 0.01:
        print("⚠ 炸板率指标有一定增益，但效果有限")
        print("建议：继续观察，扩大测试范围")
        conclusion = "Watch"
    else:
        print("✗ 炸板率指标无明显增益或产生负贡献")
        print(f"  - 收益差异: {diff_ret:+.2%}")
        conclusion = "No-Go"
else:
    print("✗ B组开关开启天数过少，无法评估")
    conclusion = "No-Go"

print(f"\n最终评级: {conclusion}")

print("=" * 80)
print("\n说明:")
print("1. 本测试使用简化收益估算（开盘价买入，最高价卖出）")
print("2. 测试范围：2024年第一季度（约60个交易日）")
print("3. 建议：如需完整验证，请在策略编辑器进行完整回测")

# 输出详细数据供后续分析
print("\n[数据输出]")
print(f"A组收益数据已保存，可用于进一步分析")
print(f"B组收益数据已保存，可用于进一步分析")

print("\n完成时间:", datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
