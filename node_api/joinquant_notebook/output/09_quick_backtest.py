#!/usr/bin/env python3
"""任务09：二板与情绪层联动测试 - 快速回测
测试最近6个月：2024-10-01 至 2025-03-31
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 70)
print("任务09：二板与情绪层联动测试（快速回测）")
print("测试时间：2024-10-01 至 2025-03-31（最近6个月）")
print("=" * 70)

START_DATE = "2024-10-01"
END_DATE = "2025-03-31"


def get_zt_stocks(date):
    """获取涨停股票列表"""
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
            all_stocks[:500],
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


def get_prev_date(date):
    """获取前一交易日"""
    all_days = [d.strftime("%Y-%m-%d") for d in get_all_trade_days()]
    if date in all_days:
        idx = all_days.index(date)
        if idx > 0:
            return all_days[idx - 1]
    return None


def filter_yzb(stock_list, date):
    """过滤一字板"""
    result = []
    for s in stock_list[:30]:
        try:
            df = get_price(s, end_date=date, count=1, fields=["low", "high"])
            if df["low"].iloc[0] != df["high"].iloc[0]:
                result.append(s)
        except:
            continue
    return result


def get_turnover_ratio(stock, date):
    """获取换手率"""
    try:
        hsl = HSL([stock], date)
        if stock in hsl[0]:
            return hsl[0][stock]
        return 0
    except:
        return 0


def get_free_cap(stock, date):
    """获取流通市值"""
    try:
        q = query(valuation.circulating_market_cap).filter(valuation.code == stock)
        df = get_fundamentals(q, date=date)
        if len(df) > 0:
            return df["circulating_market_cap"].iloc[0]
        return 0
    except:
        return 0


def check_volume_shrink(stock, date, threshold=1.875):
    """检查缩量条件"""
    try:
        prev_date = get_prev_date(date)
        prev2_date = get_prev_date(prev_date)

        if prev_date and prev2_date:
            df = get_price(
                stock, end_date=prev_date, count=2, fields=["volume"], panel=False
            )
            if len(df) >= 2:
                yesterday_vol = df.iloc[-1]["volume"]
                prev2_vol = df.iloc[-2]["volume"]
                if prev2_vol > 0:
                    ratio = yesterday_vol / prev2_vol
                    return ratio <= threshold
        return True
    except:
        return True


def backtest_group(
    start_date,
    end_date,
    sentiment_mode="none",
    sentiment_threshold=10,
    volume_shrink=True,
):
    """回测函数"""
    mode_str = {
        "none": "无情绪过滤",
        "hard_switch": f"情绪硬开关（涨停≥{sentiment_threshold})",
        "position_adjust": "情绪仓位调节",
    }

    print(f"\n{mode_str[sentiment_mode]}")
    print("-" * 70)

    trade_days = get_trade_days(start_date=start_date, end_date=end_date)
    results = []
    zt_dist = {"low": 0, "medium": 0, "high": 0, "very_high": 0}

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_date(date)
        if prev_date is None:
            continue

        prev2_date = get_prev_date(prev_date)

        zt_count = len(get_zt_stocks(date))

        if zt_count < 10:
            zt_dist["low"] += 1
        elif zt_count < 20:
            zt_dist["medium"] += 1
        elif zt_count < 30:
            zt_dist["high"] += 1
        else:
            zt_dist["very_high"] += 1

        position_size = 1.0

        if sentiment_mode == "hard_switch":
            if zt_count < sentiment_threshold:
                continue

        elif sentiment_mode == "position_adjust":
            if zt_count < 10:
                continue
            elif zt_count < 20:
                position_size = 0.5
            elif zt_count < 30:
                position_size = 0.8
            else:
                position_size = 1.0

        hl_today = get_zt_stocks(date)
        hl_prev = get_zt_stocks(prev_date)
        hl_prev2 = get_zt_stocks(prev2_date) if prev2_date else []

        non_yzb = filter_yzb(hl_today, date)
        candidates = list(set(non_yzb) & set(hl_prev) - set(hl_prev2))

        low_hsl = [s for s in candidates if get_turnover_ratio(s, date) < 30]

        if volume_shrink:
            low_hsl = [s for s in low_hsl if check_volume_shrink(s, date, 1.875)]

        if len(low_hsl) == 0:
            continue

        caps = [(s, get_free_cap(s, date)) for s in low_hsl]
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

            open_price = next_prices.iloc[0]["open"]
            high_price = next_prices.iloc[0]["high"]
            high_limit = next_prices.iloc[0]["high_limit"]
            close_price = next_prices.iloc[0]["close"]

            if open_price == high_limit:
                continue

            buy_price = open_price * 1.005
            sell_price = max(high_price, close_price)
            profit_pct = (sell_price / buy_price - 1) * 100

            results.append(
                {
                    "date": next_date,
                    "stock": target,
                    "profit": profit_pct,
                    "position_size": position_size,
                    "zt_count": zt_count,
                }
            )
        except:
            continue

    if len(results) == 0:
        print("  无交易记录")
        return None

    df = pd.DataFrame(results)

    total_trades = len(df)
    win_trades = len(df[df["profit"] > 0])
    win_rate = win_trades / total_trades * 100 if total_trades > 0 else 0
    avg_profit = df["profit"].mean()

    if sentiment_mode == "position_adjust":
        cumulative = (df["profit"] * df["position_size"]).cumsum()
    else:
        cumulative = df["profit"].cumsum()

    peak = cumulative.cummax()
    drawdown = peak - cumulative
    max_drawdown = drawdown.max()

    annual_return = (
        cumulative.iloc[-1] * 250 / len(trade_days) if len(trade_days) > 0 else 0
    )

    wins = df[df["profit"] > 0]["profit"]
    losses = df[df["profit"] <= 0]["profit"]
    avg_win = wins.mean() if len(wins) > 0 else 0
    avg_loss = abs(losses.mean()) if len(losses) > 0 else 0
    profit_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 0

    print(f"  交易次数: {total_trades}")
    print(f"  胜率: {win_rate:.2f}%")
    print(f"  盈亏比: {profit_loss_ratio:.2f}")
    print(f"  平均收益: {avg_profit:.2f}%")
    print(f"  累计收益: {cumulative.iloc[-1]:.2f}%")
    print(f"  最大回撤: {max_drawdown:.2f}%")

    print(f"\n  涨停家数分布:")
    print(f"    <10: {zt_dist['low']}天")
    print(f"    10-20: {zt_dist['medium']}天")
    print(f"    20-30: {zt_dist['high']}天")
    print(f"    >=30: {zt_dist['very_high']}天")

    return {
        "mode": sentiment_mode,
        "mode_str": mode_str[sentiment_mode],
        "threshold": sentiment_threshold if sentiment_mode == "hard_switch" else None,
        "total_trades": total_trades,
        "win_rate": win_rate,
        "profit_loss_ratio": profit_loss_ratio,
        "avg_profit": avg_profit,
        "total_return": cumulative.iloc[-1],
        "annual_return": annual_return,
        "max_drawdown": max_drawdown,
        "zt_distribution": zt_dist,
    }


print("\n开始测试...")
print("=" * 70)

r1 = backtest_group(START_DATE, END_DATE, sentiment_mode="none", volume_shrink=True)
r2 = backtest_group(
    START_DATE,
    END_DATE,
    sentiment_mode="hard_switch",
    sentiment_threshold=10,
    volume_shrink=True,
)
r3 = backtest_group(
    START_DATE, END_DATE, sentiment_mode="position_adjust", volume_shrink=True
)

print("\n" + "=" * 70)
print("结果对比")
print("=" * 70)

all_results = [r for r in [r1, r2, r3] if r]

print(
    f"\n{'模式':<25} {'交易':<6} {'胜率':<8} {'盈亏比':<8} {'累计收益':<10} {'回撤':<8}"
)
print("-" * 70)
for r in all_results:
    print(
        f"{r['mode_str']:<25} {r['total_trades']:<6} {r['win_rate']:<8.2f} {r['profit_loss_ratio']:<8.2f} {r['total_return']:<10.2f} {r['max_drawdown']:<8.2f}"
    )

if all_results and r1:
    print("\n对比分析:")
    base = r1
    for r in [r2, r3]:
        if r:
            print(f"\n{r['mode_str']}:")
            ret_change = r["total_return"] / base["total_return"] * 100 - 100
            dd_change = r["max_drawdown"] / base["max_drawdown"] * 100 - 100
            print(f"  收益变化: {ret_change:.1f}%")
            print(f"  回撤变化: {dd_change:.1f}%")

print("\n回测完成!")
