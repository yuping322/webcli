#!/usr/bin/env python3
"""
RFScore7 策略回测 (2023-01-01 ~ 2025-12-31)
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 70)
print("RFScore7 策略回测 (2023-01-01 ~ 2025-12-31)")
print("=" * 70)

START = "2023-01-01"
END = "2025-12-31"
HOLD_N = 20
COST = 0.001


def get_monthly_dates(start, end):
    days = get_trade_days(start, end)
    result, last_m = [], None
    for d in days:
        if d.month != last_m:
            result.append(d)
            last_m = d.month
    return result


def filter_basic(stocks, date):
    try:
        is_st = get_extras("is_st", stocks, end_date=date, count=1).iloc[-1]
        return is_st[is_st == False].index.tolist()
    except:
        return stocks


def select_rfscore7(date_str, n=HOLD_N):
    try:
        hs300 = set(get_index_stocks("000300.XSHG", date=date_str))
        zz500 = set(get_index_stocks("000905.XSHG", date=date_str))
        stocks = list(hs300 | zz500)
        stocks = [s for s in stocks if not s.startswith("688")]

        q = query(
            valuation.code,
            valuation.pb_ratio,
            valuation.pe_ratio,
            indicator.roe,
            indicator.roa,
            indicator.gross_profit_margin,
            indicator.inc_net_profit_year_on_year,
            indicator.inc_revenue_year_on_year,
        ).filter(valuation.code.in_(stocks))

        df = get_fundamentals(q, date=date_str)
        if df is None or df.empty:
            return []

        df = df.set_index("code")

        df["fscore"] = 0
        df.loc[df["roe"] > 0, "fscore"] += 1
        df.loc[df["roa"] > 0, "fscore"] += 1
        df.loc[df["gross_profit_margin"] > 30, "fscore"] += 1
        df.loc[df["inc_net_profit_year_on_year"] > 0, "fscore"] += 1
        df.loc[df["inc_revenue_year_on_year"] > 0, "fscore"] += 1
        df.loc[(df["pe_ratio"] > 0) & (df["pe_ratio"] < 30), "fscore"] += 1
        df.loc[df["pb_ratio"] < 5, "fscore"] += 1

        df = df.dropna(subset=["fscore", "pb_ratio"])
        df["pb_group"] = (
            pd.qcut(
                df["pb_ratio"].rank(method="first"), 10, labels=False, duplicates="drop"
            )
            + 1
        )

        primary = df[(df["fscore"] >= 6) & (df["pb_group"] <= 2)].copy()
        primary = primary.sort_values(
            ["fscore", "roe", "pb_ratio"], ascending=[False, False, True]
        )
        picks = primary.index.tolist()

        if len(picks) < n:
            secondary = df[(df["fscore"] >= 5) & (df["pb_group"] <= 3)].copy()
            secondary = secondary.sort_values(
                ["fscore", "roe", "pb_ratio"], ascending=[False, False, True]
            )
            for code in secondary.index.tolist():
                if code not in picks:
                    picks.append(code)
                if len(picks) >= n:
                    break

        return picks[:n]
    except Exception as e:
        print(f"选股出错 {date_str}: {e}")
        return []


def run_backtest(dates):
    rets, prev = [], []

    for i, d in enumerate(dates[:-1]):
        d_str = str(d)
        next_d = dates[i + 1]
        next_d_str = str(next_d)

        try:
            selected = select_rfscore7(d_str, HOLD_N)
            if not selected:
                continue

            p0 = get_price(
                selected, end_date=d_str, count=1, fields=["close"], panel=False
            )
            p1 = get_price(
                selected, end_date=next_d_str, count=1, fields=["close"], panel=False
            )
            if len(p0) == 0 or len(p1) == 0:
                continue

            p0 = p0.pivot(index="time", columns="code", values="close").iloc[-1]
            p1 = p1.pivot(index="time", columns="code", values="close").iloc[-1]
            gross = ((p1 / p0) - 1).dropna().mean()
            turnover = len(set(selected) - set(prev)) / len(selected) if prev else 0
            rets.append(gross - turnover * COST * 2)
            print(f"  {d_str} -> 持有{len(selected)}股 收益: {gross * 100:.2f}%")
            prev = selected
        except Exception as e:
            print(f"回测出错 {d_str}: {e}")
            continue

    if not rets:
        print("无有效数据")
        return

    s = pd.Series(rets)
    cum = (1 + s).cumprod()
    ann = cum.iloc[-1] ** (12 / len(s)) - 1
    dd = (cum / cum.cummax() - 1).min()
    sharpe = s.mean() / s.std() * (12**0.5) if s.std() > 0 else 0
    win = (s > 0).mean()

    print("\n" + "=" * 70)
    print("【RFScore7 策略收益汇总】")
    print("=" * 70)
    print(f"累计收益: {cum.iloc[-1] - 1:.2%}")
    print(f"年化收益: {ann:.2%}")
    print(f"月胜率: {win:.1%} ({int(win * len(s))}/{len(s)}月)")
    print(f"最大回撤: {dd:.2%}")
    print(f"夏普比率: {sharpe:.2f}")
    print(f"样本月数: {len(s)}")


dates = get_monthly_dates(START, END)
print(f"回测区间: {START} 至 {END}")
print(f"调仓次数: {len(dates) - 1}")

print("\n运行RFScore7策略...")
run_backtest(dates)

print("\n回测完成!")
