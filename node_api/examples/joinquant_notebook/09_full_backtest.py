#!/usr/bin/env python3
"""任务09：二板与情绪层联动测试 - 完整回测
测试三组对比，使用最近日期数据
"""

from jqdata import *
import pandas as pd
import numpy as np
import json

print("=" * 70)
print("任务09：二板与情绪层联动测试（完整回测）")
print("测试时间：2024-01-01 至 2025-03-31")
print("=" * 70)

START_DATE = "2024-01-01"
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
    for s in stock_list[:50]:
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
    """检查缩量条件：昨日量 <= 前日量 * threshold"""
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
    """回测函数

    Args:
        sentiment_mode: 'none'（无情绪过滤），'hard_switch'（硬开关），'position_adjust'（仓位调节）
        sentiment_threshold: 涨停家数阈值（硬开关模式）
        volume_shrink: 是否添加缩量条件
    """
    mode_str = {
        "none": "无情绪过滤",
        "hard_switch": f"情绪硬开关（涨停≥{sentiment_threshold})",
        "position_adjust": "情绪仓位调节",
    }

    print(f"\n测试组：{mode_str[sentiment_mode]}")
    print("-" * 70)

    trade_days = get_trade_days(start_date=start_date, end_date=end_date)
    results = []
    zt_distribution = {"low": 0, "medium": 0, "high": 0, "very_high": 0}

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_date(date)
        if prev_date is None:
            continue

        prev2_date = get_prev_date(prev_date)

        # 获取涨停股票数量
        zt_count = len(get_zt_stocks(date))

        # 统计涨停家数分布
        if zt_count < 10:
            zt_distribution["low"] += 1
        elif zt_count < 20:
            zt_distribution["medium"] += 1
        elif zt_count < 30:
            zt_distribution["high"] += 1
        else:
            zt_distribution["very_high"] += 1

        # 情绪处理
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

        # 获取涨停股
        hl_today = get_zt_stocks(date)
        hl_prev = get_zt_stocks(prev_date)
        hl_prev2 = get_zt_stocks(prev2_date) if prev2_date else []

        # 非一字板过滤
        non_yzb = filter_yzb(hl_today, date)

        # 二板筛选
        candidates = list(set(non_yzb) & set(hl_prev) - set(hl_prev2))

        # 换手率过滤
        low_hsl = [s for s in candidates if get_turnover_ratio(s, date) < 30]

        # 缩量条件过滤
        if volume_shrink:
            low_hsl = [s for s in low_hsl if check_volume_shrink(s, date, 1.875)]

        if len(low_hsl) == 0:
            continue

        # 按市值排序取最小
        caps = [(s, get_free_cap(s, date)) for s in low_hsl]
        caps.sort(key=lambda x: x[1])
        target = caps[0][0] if len(caps) > 0 else None

        if target is None:
            continue

        # 模拟交易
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

            is_zt_open = open_price == high_limit
            if is_zt_open:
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
        weighted_profit = df["profit"] * df["position_size"]
        cumulative = weighted_profit.cumsum()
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

    # 按涨停家数区间统计（仓位调节模式）
    position_stats = {}
    if sentiment_mode == "position_adjust":
        for range_name, range_min, range_max, pos in [
            ("10-20", 10, 20, 0.5),
            ("20-30", 20, 30, 0.8),
            (">=30", 30, 100, 1.0),
        ]:
            subset = df[(df["zt_count"] >= range_min) & (df["zt_count"] < range_max)]
            if len(subset) > 0:
                position_stats[range_name] = {
                    "trades": len(subset),
                    "avg_profit": subset["profit"].mean(),
                    "win_rate": len(subset[subset["profit"] > 0]) / len(subset) * 100,
                    "position": pos,
                }

    print(f"  交易次数: {total_trades}")
    print(f"  胜率: {win_rate:.2f}%")
    print(f"  盈亏比: {profit_loss_ratio:.2f}")
    print(f"  平均收益: {avg_profit:.2f}%")
    print(f"  累计收益: {cumulative.iloc[-1]:.2f}%")
    print(f"  年化收益: {annual_return:.2f}%")
    print(f"  最大回撤: {max_drawdown:.2f}%")

    print(f"\n  涨停家数分布:")
    print(f"    <10（跳过）: {zt_distribution['low']}天")
    print(f"    10-20（50%仓）: {zt_distribution['medium']}天")
    print(f"    20-30（80%仓）: {zt_distribution['high']}天")
    print(f"    >=30（满仓）: {zt_distribution['very_high']}天")

    if position_stats:
        print(f"\n  按涨停区间收益统计:")
        for range_name, stats in position_stats.items():
            print(
                f"    {range_name}: {stats['trades']}次, 平均收益{stats['avg_profit']:.2f}%, 胜率{stats['win_rate']:.2f}%"
            )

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
        "zt_distribution": zt_distribution,
        "position_stats": position_stats,
    }


print("\n" + "=" * 70)
print("测试时间段：2024-01-01 至 2025-03-31")
print("=" * 70)

# 组1：无情绪过滤
r1 = backtest_group(START_DATE, END_DATE, sentiment_mode="none", volume_shrink=True)

# 组2：情绪硬开关（涨停≥10）
r2 = backtest_group(
    START_DATE,
    END_DATE,
    sentiment_mode="hard_switch",
    sentiment_threshold=10,
    volume_shrink=True,
)

# 组2b：情绪硬开关（涨停≥15）
r2b = backtest_group(
    START_DATE,
    END_DATE,
    sentiment_mode="hard_switch",
    sentiment_threshold=15,
    volume_shrink=True,
)

# 组3：情绪仓位调节
r3 = backtest_group(
    START_DATE, END_DATE, sentiment_mode="position_adjust", volume_shrink=True
)

print("\n" + "=" * 70)
print("最终结果对比")
print("=" * 70)

all_results = [r for r in [r1, r2, r2b, r3] if r]

print(
    f"\n{'模式':<30} {'交易次数':<10} {'胜率':<10} {'盈亏比':<10} {'累计收益':<12} {'最大回撤':<12}"
)
print("-" * 100)
for r in all_results:
    print(
        f"{r['mode_str']:<30} {r['total_trades']:<10} {r['win_rate']:<10.2f} {r['profit_loss_ratio']:<10.2f} {r['total_return']:<12.2f} {r['max_drawdown']:<12.2f}"
    )

# 对比分析
if all_results and r1:
    print("\n" + "=" * 70)
    print("对比分析")
    print("=" * 70)

    base = r1

    for r in [r2, r2b, r3]:
        if r:
            print(f"\n{r['mode_str']} vs 无情绪过滤:")

            return_pct_change = r["total_return"] / base["total_return"] * 100 - 100
            print(
                f"  收益变化: {r['total_return'] - base['total_return']:.2f}% ({return_pct_change:.1f}%)"
            )

            drawdown_pct_change = r["max_drawdown"] / base["max_drawdown"] * 100 - 100
            print(
                f"  回撤变化: {r['max_drawdown'] - base['max_drawdown']:.2f}% ({drawdown_pct_change:.1f}%)"
            )

            trades_pct_change = r["total_trades"] / base["total_trades"] * 100 - 100
            print(
                f"  交易次数变化: {r['total_trades'] - base['total_trades']} ({trades_pct_change:.1f}%)"
            )

            print(f"  胜率变化: {r['win_rate'] - base['win_rate']:.2f}%")

# 保存结果到JSON
result_data = {
    "test_period": f"{START_DATE} to {END_DATE}",
    "results": all_results,
    "comparison": {
        "base": r1,
        "hard_switch_10": r2,
        "hard_switch_15": r2b,
        "position_adjust": r3,
    },
}

result_file = "/Users/fengzhi/Downloads/git/testlixingren/output/task09_sentiment_linkage_result.json"
with open(result_file, "w") as f:
    json.dump(result_data, f, indent=2)

print(f"\n结果已保存至: {result_file}")

print("\n回测完成!")
