"""
主线策略测试 - JoinQuant Notebook
首板低开/假弱高开策略
测试期间: 2024-07-01 至 2025-03-31
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 70)
print("主线策略最近日期测试 - JoinQuant")
print("测试期间: 2024-07-01 至 2025-03-31")
print("=" * 70)

START_DATE = "2024-07-01"
END_DATE = "2025-03-31"


def get_limit_up_stocks(date):
    """获取涨停股票列表"""
    all_stocks = list(get_all_securities(["stock"], date).index)
    all_stocks = [
        s
        for s in all_stocks
        if not s.startswith("688") and not s.startswith("4") and not s.startswith("8")
    ]

    limit_up_stocks = []
    for stock in all_stocks[:500]:
        try:
            df = get_price(
                stock, end_date=date, count=2, fields=["close", "high", "limit_up"]
            )
            if df is None or len(df) < 2:
                continue

            prev_close = df.iloc[-2]["close"]
            prev_high = df.iloc[-2]["high"]
            limit_up = df.iloc[-1]["limit_up"]

            if (
                prev_close >= prev_high * 0.995
                and limit_up
                and prev_close >= limit_up * 0.99
            ):
                limit_up_stocks.append(stock)
        except:
            continue

    return limit_up_stocks


def select_stocks(date, prev_date):
    """选股: 首板低开/假弱高开"""
    yesterday_zt = get_limit_up_stocks(prev_date)

    if len(yesterday_zt) == 0:
        return []

    selected = []
    for stock in yesterday_zt[:30]:
        try:
            df = get_price(
                stock, end_date=date, count=2, fields=["close", "open", "limit_up"]
            )
            if df is None or len(df) < 2:
                continue

            prev_close = df.iloc[-2]["close"]
            today_open = df.iloc[-1]["open"]
            limit_up = df.iloc[-1]["limit_up"]

            if today_open is None or limit_up is None:
                continue

            open_pct = (today_open / prev_close - 1) * 100

            if 0.5 <= open_pct <= 1.5 and today_open < limit_up * 0.99:
                selected.append(
                    {"stock": stock, "open_pct": open_pct, "open_price": today_open}
                )
        except:
            continue

    return selected


def backtest_mainline():
    """回测主线策略"""
    print(f"\n回测期间: {START_DATE} 至 {END_DATE}")

    trade_dates = get_trade_days(START_DATE, END_DATE)
    print(f"交易日数: {len(trade_dates)}")

    results = []

    for i in range(1, len(trade_dates) - 1):
        prev_date = trade_dates[i - 1]
        curr_date = trade_dates[i]
        next_date = trade_dates[i + 1]

        try:
            selected = select_stocks(curr_date, prev_date)

            if len(selected) == 0:
                continue

            target = selected[0]
            stock = target["stock"]
            buy_price = target["open_price"] * 1.005  # 滑点

            # 次日卖出
            next_df = get_price(
                stock, end_date=next_date, count=1, fields=["close", "high"]
            )
            if next_df is None or len(next_df) == 0:
                continue

            sell_price = next_df.iloc[-1]["close"]
            max_price = next_df.iloc[-1]["high"]

            profit = (sell_price / buy_price - 1) * 100
            max_profit = (max_price / buy_price - 1) * 100

            results.append(
                {
                    "date": curr_date,
                    "stock": stock,
                    "buy_price": buy_price,
                    "sell_price": sell_price,
                    "profit": profit,
                    "max_profit": max_profit,
                }
            )

        except Exception as e:
            continue

    return results


print("\n开始回测...")
results = backtest_mainline()

if len(results) > 0:
    df = pd.DataFrame(results)

    print("\n" + "=" * 70)
    print("回测结果")
    print("=" * 70)

    total_trades = len(df)
    win_trades = len(df[df["profit"] > 0])
    win_rate = win_trades / total_trades * 100 if total_trades > 0 else 0

    avg_profit = df["profit"].mean()
    total_profit = df["profit"].sum()

    wins = df[df["profit"] > 0]["profit"]
    losses = df[df["profit"] <= 0]["profit"]
    avg_win = wins.mean() if len(wins) > 0 else 0
    avg_loss = abs(losses.mean()) if len(losses) > 0 else 0
    pl_ratio = avg_win / avg_loss if avg_loss > 0 else 0

    cum = df["profit"].cumsum()
    peak = cum.cummax()
    dd = peak - cum
    max_dd = dd.max()

    print(f"总交易次数: {total_trades}")
    print(f"盈利次数: {win_trades}")
    print(f"胜率: {win_rate:.2f}%")
    print(f"平均收益: {avg_profit:.2f}%")
    print(f"累计收益: {total_profit:.2f}%")
    print(f"盈亏比: {pl_ratio:.2f}")
    print(f"最大回撤: {max_dd:.2f}%")

    print("\n前10笔交易:")
    for idx, row in df.head(10).iterrows():
        print(
            f"  {row['date']}: {row['stock']} 买入{row['buy_price']:.2f} 卖出{row['sell_price']:.2f} 收益{row['profit']:+.2f}%"
        )
else:
    print("未找到符合条件的交易")

print("\n" + "=" * 70)
print("测试完成")
print("=" * 70)
