#!/usr/bin/env python3
"""任务09：二板与情绪层联动测试 - 修正版
测试2024全年数据，使用更大的股票池
"""

from jqdata import *
import pandas as pd

print("=" * 70)
print("任务09：二板与情绪层联动测试（修正版）")
print("测试时间：2024-01-01 至 2024-12-31")
print("=" * 70)

START_DATE = "2024-01-01"
END_DATE = "2024-12-31"

trade_days = get_trade_days(start_date=START_DATE, end_date=END_DATE)


def get_zt_count(date):
    """获取涨停家数（全市场）"""
    try:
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

        total_zt = 0
        batch_size = 500

        for i in range(0, len(all_stocks), batch_size):
            batch = all_stocks[i : i + batch_size]
            try:
                df = get_price(
                    batch,
                    end_date=date,
                    count=1,
                    fields=["close", "high_limit"],
                    panel=False,
                )
                if df is not None and len(df) > 0:
                    df = df.dropna()
                    zt_df = df[df["close"] == df["high_limit"]]
                    total_zt += len(zt_df)
            except:
                continue

        return total_zt
    except:
        return 0


def get_zt_stocks(date):
    """获取涨停股票列表"""
    try:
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

        zt_stocks = []
        batch_size = 500

        for i in range(0, len(all_stocks), batch_size):
            batch = all_stocks[i : i + batch_size]
            try:
                df = get_price(
                    batch,
                    end_date=date,
                    count=1,
                    fields=["close", "high_limit"],
                    panel=False,
                )
                if df is not None and len(df) > 0:
                    df = df.dropna()
                    zt_df = df[df["close"] == df["high_limit"]]
                    zt_stocks.extend(list(zt_df["code"]))
            except:
                continue

        return zt_stocks
    except:
        return []


def get_prev_date(date):
    all_days = [d.strftime("%Y-%m-%d") for d in get_all_trade_days()]
    if date in all_days:
        idx = all_days.index(date)
        if idx > 0:
            return all_days[idx - 1]
    return None


def backtest(sentiment_mode="none", threshold=10):
    """简化回测"""
    name = (
        "无情绪"
        if sentiment_mode == "none"
        else (f"硬开关≥{threshold}" if sentiment_mode == "hard" else "仓位调节")
    )
    print(f"\n{name}:")

    results = []
    skip_count = 0

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_date(date)
        prev2_date = get_prev_date(prev_date) if prev_date else None

        if not prev_date or not prev2_date:
            continue

        # 获取涨停家数
        zt_count = get_zt_count(date)

        position = 1.0

        if sentiment_mode == "hard":
            if zt_count < threshold:
                skip_count += 1
                continue
        elif sentiment_mode == "position":
            if zt_count < 10:
                skip_count += 1
                continue
            elif zt_count < 20:
                position = 0.5
            elif zt_count < 30:
                position = 0.8

        # 获取涨停股票
        hl_today = get_zt_stocks(date)
        hl_prev = get_zt_stocks(prev_date)
        hl_prev2 = get_zt_stocks(prev2_date)

        # 二板筛选
        candidates = list(set(hl_today) & set(hl_prev) - set(hl_prev2))

        if not candidates:
            continue

        # 简单过滤：取第一个
        target = candidates[0]

        try:
            prices = get_price(
                target,
                end_date=next_date,
                count=1,
                fields=["open", "high", "close", "high_limit"],
                panel=False,
            )
            if prices is None or len(prices) == 0:
                continue

            open_p = float(prices["open"].iloc[-1])
            high_p = float(prices["high"].iloc[-1])
            close_p = float(prices["close"].iloc[-1])
            limit_p = float(prices["high_limit"].iloc[-1])

            # 涨停开盘跳过
            if open_p >= limit_p * 0.995:
                continue

            buy_p = open_p * 1.005
            sell_p = max(high_p, close_p)
            profit = (sell_p / buy_p - 1) * 100 * position

            results.append(
                {
                    "date": next_date,
                    "profit": profit,
                    "zt": zt_count,
                }
            )

            if len(results) % 10 == 0:
                print(f"  已处理{len(results)}笔交易...")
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
    print(f"  胜率: {win_rate:.1f}%")
    print(f"  平均收益: {avg:.2f}%")
    print(f"  累计收益: {cum:.1f}%")
    print(f"  最大回撤: {max_dd:.2f}%")
    print(f"  跳过天数: {skip_count}")

    return {
        "name": name,
        "trades": total,
        "win_rate": win_rate,
        "avg": avg,
        "cum": cum,
        "dd": max_dd,
        "skip": skip_count,
    }


print("\n开始测试（每处理10笔交易打印进度）...")
print("=" * 70)

r1 = backtest("none")
r2 = backtest("hard", 10)
r3 = backtest("position")

print("\n" + "=" * 70)
print("结果对比")
print("=" * 70)

all_r = [r for r in [r1, r2, r3] if r]
print(f"\n{'模式':<15} {'交易':<8} {'胜率':<10} {'收益':<12} {'回撤':<10}")
print("-" * 60)
for r in all_r:
    print(
        f"{r['name']:<15} {r['trades']:<8} {r['win_rate']:<10.1f} {r['cum']:<12.1f} {r['dd']:<10.2f}"
    )

print("\n完成!")
