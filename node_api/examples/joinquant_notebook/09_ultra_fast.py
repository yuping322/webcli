#!/usr/bin/env python3
"""任务09：二板与情绪层联动测试 - 超简化版
测试最近3个月：2025-01-01 至 2025-03-31
"""

from jqdata import *
import pandas as pd

print("=" * 70)
print("任务09：二板与情绪层联动测试（超简化版）")
print("测试时间：2025-01-01 至 2025-03-31")
print("=" * 70)

START_DATE = "2025-01-01"
END_DATE = "2025-03-31"


def get_zt_stocks_fast(date):
    """快速获取涨停股票"""
    try:
        zt_data = get_price(
            "000300.XSHG", end_date=date, count=1, fields=["close"], panel=False
        )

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
        ][:100]

        df = get_price(
            all_stocks,
            end_date=date,
            count=1,
            fields=["close", "high_limit"],
            panel=False,
        )

        if df is None or len(df) == 0:
            return []

        df = df.dropna()
        zt_df = df[df["close"] >= df["high_limit"] * 0.995]
        return list(zt_df["code"])
    except:
        return []


def get_prev_date(date):
    all_days = [d.strftime("%Y-%m-%d") for d in get_all_trade_days()]
    if date in all_days:
        idx = all_days.index(date)
        if idx > 0:
            return all_days[idx - 1]
    return None


def backtest_simple(
    start_date, end_date, sentiment_threshold=None, use_position_adjust=False
):
    """简化回测"""
    name = (
        "无情绪"
        if sentiment_threshold is None
        else (
            f"硬开关≥{sentiment_threshold}" if not use_position_adjust else "仓位调节"
        )
    )
    print(f"\n{name}:")

    trade_days = get_trade_days(start_date=start_date, end_date=end_date)
    results = []

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_date(date)
        if not prev_date:
            continue

        zt_count = len(get_zt_stocks_fast(date))

        if sentiment_threshold and zt_count < sentiment_threshold:
            continue

        position = 1.0
        if use_position_adjust:
            if zt_count < 10:
                continue
            elif zt_count < 20:
                position = 0.5
            elif zt_count < 30:
                position = 0.8

        hl_today = get_zt_stocks_fast(date)
        hl_prev = get_zt_stocks_fast(prev_date)

        candidates = [s for s in hl_today if s in hl_prev][:5]

        if not candidates:
            continue

        target = candidates[0]

        try:
            prices = get_price(
                target,
                end_date=next_date,
                count=1,
                fields=["open", "high", "close"],
                panel=False,
            )
            if prices is None or len(prices) == 0:
                continue

            open_p = prices["open"].iloc[0]
            high_p = prices["high"].iloc[0]
            close_p = prices["close"].iloc[0]

            buy_p = open_p * 1.005
            sell_p = max(high_p, close_p)
            profit = (sell_p / buy_p - 1) * 100 * position

            results.append(profit)
        except:
            continue

    if not results:
        print("  无交易")
        return None

    total = len(results)
    wins = len([r for r in results if r > 0])
    win_rate = wins / total * 100
    avg_profit = sum(results) / total
    cumsum = pd.Series(results).cumsum().iloc[-1]

    peak = pd.Series(results).cumsum().cummax()
    dd = peak - pd.Series(results).cumsum()
    max_dd = dd.max()

    print(
        f"  交易: {total}, 胜率: {win_rate:.1f}%, 收益: {cumsum:.1f}%, 回撤: {max_dd:.1f}%"
    )

    return {
        "name": name,
        "trades": total,
        "win_rate": win_rate,
        "return": cumsum,
        "dd": max_dd,
    }


print("\n开始测试...")
r1 = backtest_simple(START_DATE, END_DATE, sentiment_threshold=None)
r2 = backtest_simple(START_DATE, END_DATE, sentiment_threshold=10)
r3 = backtest_simple(START_DATE, END_DATE, use_position_adjust=True)

print("\n对比:")
print(f"{'模式':<20} {'交易':<6} {'胜率':<8} {'收益':<10} {'回撤':<8}")
print("-" * 55)
for r in [r1, r2, r3]:
    if r:
        print(
            f"{r['name']:<20} {r['trades']:<6} {r['win_rate']:<8.1f} {r['return']:<10.1f} {r['dd']:<8.1f}"
        )

print("\n完成!")
