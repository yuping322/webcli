#!/usr/bin/env python3
"""
234板分板位回测 - 聚宽Notebook直接执行
严格分板位、分情绪、分成交率场景测试
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("=" * 80)
print("234板分板位回测 - Notebook执行")
print("测试范围: 2024-01-01 至 2024-12-31 (样本外重点)")
print("=" * 80)

START_DATE = "2024-01-01"
END_DATE = "2024-12-31"


def get_zt_stocks(date):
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
    except:
        return []


def get_prev_trade_date(date):
    all_days = get_all_trade_days()
    date_dt = pd.Timestamp(date)
    prev_idx = None
    for i, d in enumerate(all_days):
        if d >= date_dt:
            prev_idx = i - 1
            break
    if prev_idx >= 0:
        return all_days[prev_idx].strftime("%Y-%m-%d")
    return None


def get_max_lianban(date):
    zt_list = get_zt_stocks(date)
    max_count = 0
    for stock in zt_list[:30]:
        try:
            df = get_price(
                stock,
                end_date=date,
                count=10,
                fields=["close", "high_limit"],
                panel=False,
            )
            count = 0
            for i in range(len(df) - 1, -1, -1):
                if df.iloc[i]["close"] == df.iloc[i]["high_limit"]:
                    count += 1
                else:
                    break
            max_count = max(max_count, count)
        except:
            continue
    return max_count


def filter_yzb(stock_list, date):
    result = []
    for s in stock_list:
        try:
            df = get_price(s, end_date=date, count=1, fields=["low", "high"])
            if df["low"].iloc[0] != df["high"].iloc[0]:
                result.append(s)
        except:
            continue
    return result


def get_turnover_ratio(stock, date):
    try:
        hsl = HSL([stock], date)
        if stock in hsl[0]:
            return hsl[0][stock]
        return 0
    except:
        return 0


def get_free_cap(stock, date):
    try:
        q = query(valuation.circulating_market_cap).filter(valuation.code == stock)
        df = get_fundamentals(q, date=date)
        if len(df) > 0:
            return df["circulating_market_cap"].iloc[0]
        return 0
    except:
        return 0


def backtest_board(
    board_level, start_date, end_date, with_sentiment=False, fill_rate=None
):
    """
    board_level: 'two', 'three', 'four'
    with_sentiment: 是否启用情绪开关
    fill_rate: None=非涨停开盘, 30=涨停排板30%, 10=涨停排板10%
    """
    print(f"\n测试配置: {board_level}板 | 情绪={with_sentiment} | 成交率={fill_rate}")

    trade_days = get_trade_days(start_date=start_date, end_date=end_date)

    results = []

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_trade_date(date)
        if prev_date is None:
            continue

        prev2_date = get_prev_trade_date(prev_date)
        prev3_date = get_prev_trade_date(prev2_date) if prev2_date else None

        if with_sentiment:
            max_lianban = get_max_lianban(date)
            zt_count = len(get_zt_stocks(date))

            if board_level == "two" and (max_lianban < 3 or zt_count < 30):
                continue
            elif board_level == "three" and (max_lianban < 4 or zt_count < 40):
                continue
            elif board_level == "four" and (max_lianban < 5 or zt_count < 50):
                continue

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
            hl_today = get_zt_stocks(date)
            hl_prev = get_zt_stocks(prev_date)
            hl_prev2 = get_zt_stocks(prev2_date) if prev2_date else []
            hl_prev3 = get_zt_stocks(prev3_date) if prev3_date else []
        except:
            continue

        non_yzb = filter_yzb(hl_today, date)

        if board_level == "two":
            candidates = list(set(non_yzb) & set(hl_prev) - set(hl_prev2))
        elif board_level == "three":
            candidates = list(
                set(non_yzb) & set(hl_prev) & set(hl_prev2) - set(hl_prev3)
            )
        elif board_level == "four":
            candidates = list(
                set(non_yzb) & set(hl_prev) & set(hl_prev2) & set(hl_prev3)
            )
        else:
            continue

        candidates = [s for s in candidates if get_turnover_ratio(s, date) < 30]

        if len(candidates) == 0:
            continue

        caps = [(s, get_free_cap(s, date)) for s in candidates]
        caps.sort(key=lambda x: x[1])
        target = caps[0][0] if len(caps) > 0 else None

        if target is None:
            continue

        try:
            next_prices = get_price(
                target,
                end_date=next_date,
                count=1,
                fields=["open", "high", "close", "high_limit"],
                panel=False,
            )
            prev_close = get_price(
                target, end_date=date, count=1, fields=["close"], panel=False
            ).iloc[0]["close"]

            open_price = next_prices.iloc[0]["open"]
            high_price = next_prices.iloc[0]["high"]
            close_price = next_prices.iloc[0]["close"]
            high_limit = next_prices.iloc[0]["high_limit"]

            is_zt_open = open_price == high_limit

            if fill_rate is None:
                if is_zt_open:
                    continue
                buy_price = open_price * 1.005
            elif fill_rate == 30:
                if is_zt_open and np.random.random() > 0.3:
                    continue
                buy_price = open_price * 1.01
            elif fill_rate == 10:
                if is_zt_open and np.random.random() > 0.1:
                    continue
                buy_price = open_price * 1.015

            sell_price = max(high_price, close_price)

            profit_pct = (sell_price / buy_price - 1) * 100

            results.append(
                {
                    "date": next_date,
                    "stock": target,
                    "board": board_level,
                    "open_pct": (open_price / prev_close - 1) * 100,
                    "profit": profit_pct,
                    "is_zt_open": is_zt_open,
                    "fill_rate": fill_rate,
                }
            )

        except Exception as e:
            continue

    if len(results) == 0:
        print(f"  无交易记录")
        return None

    df = pd.DataFrame(results)

    total_trades = len(df)
    win_trades = len(df[df["profit"] > 0])
    win_rate = win_trades / total_trades * 100 if total_trades > 0 else 0
    avg_profit = df["profit"].mean()

    avg_win = df[df["profit"] > 0]["profit"].mean() if win_trades > 0 else 0
    avg_loss = (
        df[df["profit"] <= 0]["profit"].mean() if len(df[df["profit"] <= 0]) > 0 else 0
    )
    profit_loss_ratio = abs(avg_win / avg_loss) if avg_loss != 0 else 0

    cumulative = df["profit"].cumsum()
    peak = cumulative.cummax()
    drawdown = peak - cumulative
    max_drawdown = drawdown.max()

    annual_return = (
        cumulative.iloc[-1] * 250 / len(trade_days) if len(trade_days) > 0 else 0
    )
    calmar_ratio = annual_return / max_drawdown if max_drawdown > 0 else 0

    consecutive_losses = []
    count = 0
    for p in df["profit"]:
        if p <= 0:
            count += 1
        else:
            if count > 0:
                consecutive_losses.append(count)
            count = 0
    if count > 0:
        consecutive_losses.append(count)
    max_consecutive_losses = (
        max(consecutive_losses) if len(consecutive_losses) > 0 else 0
    )

    print(f"\n  交易次数: {total_trades}")
    print(f"  胜率: {win_rate:.2f}%")
    print(f"  盈亏比: {profit_loss_ratio:.2f}")
    print(f"  年化收益: {annual_return:.2f}%")
    print(f"  最大回撤: {max_drawdown:.2f}%")
    print(f"  卡玛比率: {calmar_ratio:.2f}")
    print(f"  连续亏损: {max_consecutive_losses}")

    return {
        "board": board_level,
        "sentiment": with_sentiment,
        "fill_rate": fill_rate,
        "total_trades": total_trades,
        "win_rate": win_rate,
        "profit_loss_ratio": profit_loss_ratio,
        "annual_return": annual_return,
        "max_drawdown": max_drawdown,
        "calmar_ratio": calmar_ratio,
        "max_consecutive_losses": max_consecutive_losses,
        "avg_profit": avg_profit,
        "trades": df,
    }


print("\n" + "=" * 80)
print("开始分板位、分情绪、分成交率测试")
print("=" * 80)

all_results = {}

for board_level in ["two", "three", "four"]:
    all_results[board_level] = {}

    for sentiment in [False, True]:
        key = "with_sentiment" if sentiment else "no_sentiment"
        all_results[board_level][key] = {}

        for fill_rate in [None, 30, 10]:
            fill_key = "normal" if fill_rate is None else f"zt_{fill_rate}%"

            result = backtest_board(
                board_level=board_level,
                start_date=START_DATE,
                end_date=END_DATE,
                with_sentiment=sentiment,
                fill_rate=fill_rate,
            )

            all_results[board_level][key][fill_key] = result

print("\n" + "=" * 80)
print("回测结果汇总表")
print("=" * 80)

print(
    f"\n{'板位':<8} {'情绪':<15} {'成交率':<12} {'交易次数':<10} {'胜率':<8} {'盈亏比':<8} {'年化收益':<10} {'最大回撤':<10} {'卡玛比率':<8} {'连续亏损':<8}"
)
print("-" * 100)

for board_level in ["two", "three", "four"]:
    for sentiment_key in ["no_sentiment", "with_sentiment"]:
        for fill_key in ["normal", "zt_30%", "zt_10%"]:
            r = all_results[board_level][sentiment_key][fill_key]
            if r:
                print(
                    f"{board_level}板{' ':<5} {sentiment_key:<15} {fill_key:<12} {r['total_trades']:<10} {r['win_rate']:<8.2f} {r['profit_loss_ratio']:<8.2f} {r['annual_return']:<10.2f} {r['max_drawdown']:<10.2f} {r['calmar_ratio']:<8.2f} {r['max_consecutive_losses']:<8}"
                )
            else:
                print(
                    f"{board_level}板{' ':<5} {sentiment_key:<15} {fill_key:<12} 无交易"
                )

print("\n" + "=" * 80)
print("滑点与买不到导致的收益折损")
print("=" * 80)

for board_level in ["two", "three", "four"]:
    r_normal = all_results[board_level]["with_sentiment"]["normal"]
    r_30 = all_results[board_level]["with_sentiment"]["zt_30%"]
    r_10 = all_results[board_level]["with_sentiment"]["zt_10%"]

    if r_normal and r_30:
        loss_30 = r_normal["annual_return"] - r_30["annual_return"]
        print(
            f"\n{board_level}板: 原始收益={r_normal['annual_return']:.2f}%, 30%成交后={r_30['annual_return']:.2f}%, 折损={loss_30:.2f}%"
        )
    else:
        print(f"\n{board_level}板: 数据不足，无法计算折损")

print("\n" + "=" * 80)
print("最终结论建议")
print("=" * 80)

valid_boards = []
for board_level in ["two", "three", "four"]:
    r = all_results[board_level]["with_sentiment"]["normal"]
    if r and r["annual_return"] > 0 and r["max_drawdown"] < 30:
        valid_boards.append(board_level)

if len(valid_boards) == 1:
    print(f"\n结论：只保留{valid_boards[0]}板")
elif len(valid_boards) == 2:
    print(f"\n结论：保留{valid_boards[0]}板+{valid_boards[1]}板")
elif len(valid_boards) == 0:
    print(f"\n结论：整体No-Go")
else:
    print(f"\n结论：保留二板+三板，砍掉四板")

print("\n回测完成!")
