#!/usr/bin/env python3
"""任务09：二板与情绪层联动测试 - 精确版
测试2024全年数据，使用精确的涨停判断
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 70)
print("任务09：二板与情绪层联动测试（精确版）")
print("测试时间：2024-01-01 至 2024-12-31")
print("=" * 70)

START_DATE = "2024-01-01"
END_DATE = "2024-12-31"

print("\n获取交易日列表...")
trade_days = get_trade_days(start_date=START_DATE, end_date=END_DATE)
print(f"交易日数: {len(trade_days)}")

print("\n预计算涨停数据...")
zt_data_cache = {}
for date_dt in trade_days:
    date = date_dt.strftime("%Y-%m-%d")
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (
            s.startswith("68")
            or s.startswith("4")
            or s.startswith("8")
            or s.startswith("3")
        )
    ]

    try:
        df = get_price(
            all_stocks[:200],
            end_date=date,
            count=1,
            fields=["close", "high_limit"],
            panel=False,
        )
        if df is not None and len(df) > 0:
            df = df.dropna()
            zt_df = df[df["close"] == df["high_limit"]]
            zt_data_cache[date] = list(zt_df["code"])
            print(f"{date}: {len(zt_df)}只涨停")
        else:
            zt_data_cache[date] = []
    except Exception as e:
        zt_data_cache[date] = []
        print(f"{date}: 获取失败 - {e}")

print(f"\n涨停数据缓存完成，共{len(zt_data_cache)}天")


def get_prev_date(date):
    all_days = [d.strftime("%Y-%m-%d") for d in get_all_trade_days()]
    if date in all_days:
        idx = all_days.index(date)
        if idx > 0:
            return all_days[idx - 1]
    return None


def backtest_group(sentiment_mode="none", sentiment_threshold=None):
    """回测"""
    mode_name = {
        "none": "无情绪过滤",
        "hard_switch": f"硬开关(涨停≥{sentiment_threshold})",
        "position_adjust": "仓位调节",
    }

    print(f"\n{mode_name[sentiment_mode]}:")
    print("-" * 60)

    results = []
    skipped = 0

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_date(date)
        prev2_date = get_prev_date(prev_date) if prev_date else None

        if not prev_date or not prev2_date:
            continue

        zt_count = len(zt_data_cache.get(date, []))

        position = 1.0

        if sentiment_mode == "hard_switch":
            if zt_count < sentiment_threshold:
                skipped += 1
                continue
        elif sentiment_mode == "position_adjust":
            if zt_count < 10:
                skipped += 1
                continue
            elif zt_count < 20:
                position = 0.5
            elif zt_count < 30:
                position = 0.8

        hl_today = zt_data_cache.get(date, [])
        hl_prev = zt_data_cache.get(prev_date, [])
        hl_prev2 = zt_data_cache.get(prev2_date, [])

        # 二板：今日涨停 + 昨日涨停 - 前日涨停
        candidates = list(set(hl_today) & set(hl_prev) - set(hl_prev2))

        if not candidates:
            continue

        # 非一字板过滤
        non_yzb = []
        for s in candidates[:10]:
            try:
                df = get_price(
                    s, end_date=date, count=1, fields=["low", "high"], panel=False
                )
                if df is not None and len(df) > 0:
                    if df["low"].iloc[-1] != df["high"].iloc[-1]:
                        non_yzb.append(s)
            except:
                continue

        if not non_yzb:
            continue

        # 换手率过滤
        low_hsl = []
        for s in non_yzb:
            try:
                hsl_data = HSL([s], date)
                if s in hsl_data[0] and hsl_data[0][s] < 30:
                    low_hsl.append(s)
            except:
                continue

        if not low_hsl:
            continue

        target = low_hsl[0]

        try:
            next_prices = get_price(
                target,
                end_date=next_date,
                count=1,
                fields=["open", "high", "close", "high_limit"],
                panel=False,
            )
            if next_prices is None or len(next_prices) == 0:
                continue

            open_p = float(next_prices["open"].iloc[-1])
            high_p = float(next_prices["high"].iloc[-1])
            close_p = float(next_prices["close"].iloc[-1])
            limit_p = float(next_prices["high_limit"].iloc[-1])

            # 涨停开盘跳过
            if open_p >= limit_p * 0.995:
                continue

            buy_p = open_p * 1.005
            sell_p = max(high_p, close_p)
            profit = (sell_p / buy_p - 1) * 100 * position

            results.append(
                {
                    "date": next_date,
                    "stock": target,
                    "profit": profit,
                    "zt_count": zt_count,
                }
            )
        except:
            continue

    if not results:
        print("  无交易")
        return None

    df = pd.DataFrame(results)

    total = len(df)
    wins = len(df[df["profit"] > 0])
    win_rate = wins / total * 100
    avg = df["profit"].mean()
    cum = df["profit"].cumsum().iloc[-1]

    peak = df["profit"].cumsum().cummax()
    dd = peak - df["profit"].cumsum()
    max_dd = dd.max()

    print(f"  交易次数: {total}")
    print(f"  胜率: {win_rate:.2f}%")
    print(f"  平均收益: {avg:.2f}%")
    print(f"  累计收益: {cum:.2f}%")
    print(f"  最大回撤: {max_dd:.2f}%")
    print(f"  跳过天数: {skipped}")

    return {
        "mode": mode_name[sentiment_mode],
        "trades": total,
        "win_rate": win_rate,
        "avg": avg,
        "cum": cum,
        "dd": max_dd,
        "skipped": skipped,
    }


print("\n" + "=" * 70)
print("开始三组测试")
print("=" * 70)

r1 = backtest_group("none")
r2 = backtest_group("hard_switch", 10)
r3 = backtest_group("position_adjust")

print("\n" + "=" * 70)
print("结果对比")
print("=" * 70)

all_r = [r for r in [r1, r2, r3] if r]
print(f"\n{'模式':<25} {'交易':<8} {'胜率':<8} {'收益':<12} {'回撤':<10} {'跳过':<8}")
print("-" * 75)
for r in all_r:
    print(
        f"{r['mode']:<25} {r['trades']:<8} {r['win_rate']:<8.2f} {r['cum']:<12.2f} {r['dd']:<10.2f} {r['skipped']:<8}"
    )

if r1:
    print("\n对比分析:")
    base = r1
    for r in [r2, r3]:
        if r:
            ret_ch = r["cum"] / base["cum"] * 100 - 100
            dd_ch = r["dd"] / base["dd"] * 100 - 100 if base["dd"] > 0 else 0
            print(f"\n{r['mode']}:")
            print(f"  收益变化: {ret_ch:.1f}%")
            print(f"  回撤变化: {dd_ch:.1f}%")

print("\n完成!")
