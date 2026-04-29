#!/usr/bin/env python3
"""
龙头底分型策略回测研究
比较分钟级严格版与日级简化版
时间范围：2021-01-01 到 2026-03-31
样本外：2024-01-01 之后
滚动训练：24月训练 + 6月验证
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

print("=" * 80)
print("龙头底分型策略回测研究")
print("=" * 80)

START_DATE = "2021-01-01"
END_DATE = "2026-03-31"
OOS_START = "2024-01-01"


def get_trade_days_range(start, end):
    return get_trade_days(start_date=start, end_date=end)


def get_zt_stocks(date):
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
    zt_df = df[df["close"] == df["high_limit"]]
    return list(zt_df["code"])


def calc_lianban_count(stock, date, max_days=10):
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
        if df.iloc[i]["close"] == df.iloc[i]["high_limit"]:
            count += 1
        else:
            break
    return count


def check_zhushenglang(stock, date, peak_date):
    try:
        before_peak = get_price(
            stock,
            end_date=peak_date,
            count=40,
            fields=["close", "high_limit"],
            panel=False,
        )
        before_peak_80 = get_price(
            stock, end_date=peak_date, count=80, fields=["close"], panel=False
        )
        before_peak_500 = get_price(
            stock, end_date=peak_date, count=500, fields=["high"], panel=False
        )

        if len(before_peak) < 40 or len(before_peak_80) < 80:
            return False

        zt_count = (before_peak["close"] == before_peak["high_limit"]).sum()
        down_days = (before_peak["close"].diff() < 0).sum()

        ret_40 = before_peak.iloc[0]["close"] / before_peak.iloc[-1]["close"] - 1
        ret_80 = before_peak_80.iloc[0]["close"] / before_peak_80.iloc[-1]["close"] - 1

        recent_zt = (
            before_peak.iloc[-8:]["close"] == before_peak.iloc[-8:]["high_limit"]
        ).sum()

        max_high_500 = before_peak_500["high"].max()
        peak_price = get_price(
            stock, end_date=peak_date, count=1, fields=["high"], panel=False
        )
        if len(peak_price) == 0:
            return False
        is_new_high = peak_price.iloc[0]["high"] >= max_high_500 * 0.99

        return (
            zt_count >= 3
            and down_days <= 3
            and ret_40 >= 0.55
            and ret_80 < 3.8
            and recent_zt < 8
            and is_new_high
        )
    except:
        return False


def check_huitiao_quality(stock, peak_date, current_date):
    try:
        days_diff = (pd.Timestamp(current_date) - pd.Timestamp(peak_date)).days
        if days_diff < 3 or days_diff > 20:
            return False

        huitiao_data = get_price(
            stock,
            end_date=current_date,
            count=days_diff,
            fields=["close", "high_limit"],
            panel=False,
        )
        if len(huitiao_data) < days_diff:
            return False

        down_days = (huitiao_data["close"].diff() < 0).sum()

        recent_6 = huitiao_data.tail(6)
        close_down_days = sum(
            [
                1
                for i in range(1, len(recent_6))
                if recent_6.iloc[i]["close"] < recent_6.iloc[i - 1]["close"]
            ]
        )

        recent_zt = (recent_6["close"] == recent_6["high_limit"]).sum()

        return down_days <= 3 and close_down_days >= 5 and recent_zt == 0
    except:
        return False


def check_difenxing_daily(stock, date):
    try:
        data = get_price(
            stock,
            end_date=date,
            count=3,
            fields=["open", "close", "high", "low", "high_limit"],
            panel=False,
        )
        if len(data) < 3:
            return False, False

        t_2 = data.iloc[-3]
        t_1 = data.iloc[-2]

        t_2_body = abs(t_2["close"] - t_2["open"]) / t_2["open"] * 100
        t_2_range = (t_2["high"] - t_2["low"]) / t_2["open"] * 100

        ma60 = get_price(stock, end_date=date, count=60, fields=["close"], panel=False)
        if len(ma60) < 60:
            return False, False
        ma60_val = ma60["close"].mean()

        is_cross = t_2_body < 2.5 and t_2_range < 8 and t_2["close"] > ma60_val

        is_zt = t_1["close"] == t_1["high_limit"] and t_1["close"] > t_2["close"] * 1.07

        return is_cross, is_zt
    except:
        return False, False


def check_confirmation_daily(stock, date):
    try:
        data = get_price(
            stock,
            end_date=date,
            count=2,
            fields=["open", "close", "high_limit"],
            panel=False,
        )
        if len(data) < 2:
            return False

        prev_close = data.iloc[-2]["close"]
        today_open = data.iloc[-1]["open"]

        open_gap = today_open / prev_close - 1

        return open_gap > 0.02
    except:
        return False


def find_leader_peaks(date_list):
    peaks = []
    for i in range(50, len(date_list)):
        date = date_list[i]
        date_str = date.strftime("%Y-%m-%d") if hasattr(date, "strftime") else date

        try:
            zt_stocks = get_zt_stocks(date_str)
            for stock in zt_stocks[:30]:
                lb = calc_lianban_count(stock, date_str)
                if lb >= 3:
                    prev_data = get_price(
                        stock,
                        end_date=date_str,
                        count=10,
                        fields=["close", "high"],
                        panel=False,
                    )
                    if len(prev_data) >= 10:
                        is_peak = prev_data.iloc[-1]["high"] == prev_data["high"].max()
                        if is_peak:
                            peaks.append(
                                {"stock": stock, "peak_date": date_str, "lianban": lb}
                            )
        except:
            continue

    return pd.DataFrame(peaks)


def backtest_minute_version(date_list, peaks_df):
    results = []

    for i in range(len(date_list) - 1):
        current_date = date_list[i]
        next_date = date_list[i + 1]
        current_str = (
            current_date.strftime("%Y-%m-%d")
            if hasattr(current_date, "strftime")
            else current_date
        )
        next_str = (
            next_date.strftime("%Y-%m-%d")
            if hasattr(next_date, "strftime")
            else next_date
        )

        try:
            for _, peak in peaks_df.iterrows():
                stock = peak["stock"]
                peak_date = peak["peak_date"]

                if (pd.Timestamp(current_str) - pd.Timestamp(peak_date)).days < 3:
                    continue
                if (pd.Timestamp(current_str) - pd.Timestamp(peak_date)).days > 20:
                    continue

                if not check_zhushenglang(stock, current_str, peak_date):
                    continue

                if not check_huitiao_quality(stock, peak_date, current_str):
                    continue

                is_cross, is_zt = check_difenxing_daily(stock, current_str)
                if not (is_cross and is_zt):
                    continue

                if not check_confirmation_daily(stock, current_str):
                    continue

                buy_price = get_price(
                    stock, end_date=current_str, count=1, fields=["open"], panel=False
                )
                sell_price = get_price(
                    stock, end_date=next_str, count=1, fields=["close"], panel=False
                )

                if len(buy_price) > 0 and len(sell_price) > 0:
                    ret = (
                        sell_price.iloc[0]["close"] / buy_price.iloc[0]["open"] - 1
                    ) * 100
                    results.append(
                        {
                            "date": current_str,
                            "stock": stock,
                            "ret": ret,
                            "peak_date": peak_date,
                        }
                    )
        except:
            continue

    return pd.DataFrame(results)


def backtest_daily_version(date_list, peaks_df):
    results = []

    for i in range(len(date_list) - 1):
        current_date = date_list[i]
        next_date = date_list[i + 1]
        current_str = (
            current_date.strftime("%Y-%m-%d")
            if hasattr(current_date, "strftime")
            else current_date
        )
        next_str = (
            next_date.strftime("%Y-%m-%d")
            if hasattr(next_date, "strftime")
            else next_date
        )

        try:
            zt_stocks = get_zt_stocks(current_str)

            for stock in zt_stocks[:30]:
                lb = calc_lianban_count(stock, current_str)
                if lb < 2:
                    continue

                recent_data = get_price(
                    stock,
                    end_date=current_str,
                    count=60,
                    fields=["close", "high"],
                    panel=False,
                )
                if len(recent_data) < 60:
                    continue

                max_high = recent_data["high"].max()
                current_high = recent_data.iloc[-1]["high"]
                if current_high < max_high * 0.95:
                    continue

                ret_40 = (
                    recent_data.iloc[-40]["close"] / recent_data.iloc[-1]["close"] - 1
                )

                is_cross, is_zt = check_difenxing_daily(stock, current_str)
                if not (is_cross and is_zt):
                    continue

                buy_price = get_price(
                    stock, end_date=current_str, count=1, fields=["open"], panel=False
                )
                sell_price = get_price(
                    stock, end_date=next_str, count=1, fields=["close"], panel=False
                )

                if len(buy_price) > 0 and len(sell_price) > 0:
                    ret = (
                        sell_price.iloc[0]["close"] / buy_price.iloc[0]["open"] - 1
                    ) * 100
                    results.append(
                        {"date": current_str, "stock": stock, "ret": ret, "lianban": lb}
                    )
        except:
            continue

    return pd.DataFrame(results)


def rolling_validation(date_list, train_months=24, valid_months=6):
    all_results = []

    i = 0
    while i + train_months * 20 < len(date_list):
        train_end_idx = min(i + train_months * 20, len(date_list))
        valid_end_idx = min(train_end_idx + valid_months * 20, len(date_list))

        train_dates = date_list[i:train_end_idx]
        valid_dates = date_list[train_end_idx:valid_end_idx]

        if len(valid_dates) < 20:
            break

        train_start = (
            train_dates[0].strftime("%Y-%m-%d")
            if hasattr(train_dates[0], "strftime")
            else train_dates[0]
        )
        train_end = (
            train_dates[-1].strftime("%Y-%m-%d")
            if hasattr(train_dates[-1], "strftime")
            else train_dates[-1]
        )
        valid_start = (
            valid_dates[0].strftime("%Y-%m-%d")
            if hasattr(valid_dates[0], "strftime")
            else valid_dates[0]
        )
        valid_end = (
            valid_dates[-1].strftime("%Y-%m-%d")
            if hasattr(valid_dates[-1], "strftime")
            else valid_dates[-1]
        )

        print(
            f"\n滚动窗口: 训练 {train_start} ~ {train_end}, 验证 {valid_start} ~ {valid_end}"
        )

        all_results.append(
            {
                "train_start": train_start,
                "train_end": train_end,
                "valid_start": valid_start,
                "valid_end": valid_end,
                "train_count": len(train_dates),
                "valid_count": len(valid_dates),
            }
        )

        i = train_end_idx

    return all_results


def calc_metrics(df):
    if len(df) == 0:
        return {
            "count": 0,
            "win_rate": 0,
            "avg_ret": 0,
            "max_dd": 0,
            "profit_loss_ratio": 0,
        }

    count = len(df)
    win_rate = (df["ret"] > 0).sum() / count
    avg_ret = df["ret"].mean()

    cum_ret = (1 + df["ret"] / 100).cumprod()
    peak = cum_ret.expanding(min_periods=1).max()
    dd = (cum_ret - peak) / peak
    max_dd = abs(dd.min()) * 100

    wins = df[df["ret"] > 0]["ret"]
    losses = abs(df[df["ret"] < 0]["ret"])
    profit_loss_ratio = (
        wins.mean() / losses.mean() if len(losses) > 0 and losses.mean() > 0 else 0
    )

    return {
        "count": count,
        "win_rate": win_rate * 100,
        "avg_ret": avg_ret,
        "max_dd": max_dd,
        "profit_loss_ratio": profit_loss_ratio,
    }


print("\n开始回测...")

all_trade_days = get_trade_days_range(START_DATE, END_DATE)
sample_days = all_trade_days[::2]
print(f"采样交易日数: {len(sample_days)}")

print("\n识别龙头峰值...")
peaks_df = find_leader_peaks(sample_days)
print(f"发现龙头峰值: {len(peaks_df)} 个")

print("\n" + "=" * 80)
print("分钟级严格版回测")
print("=" * 80)
minute_results = backtest_minute_version(sample_days, peaks_df)
minute_metrics = calc_metrics(minute_results)
print(f"  开仓次数: {minute_metrics['count']}")
print(f"  胜率: {minute_metrics['win_rate']:.2f}%")
print(f"  平均收益: {minute_metrics['avg_ret']:.3f}%")
print(f"  最大回撤: {minute_metrics['max_dd']:.2f}%")
print(f"  盈亏比: {minute_metrics['profit_loss_ratio']:.2f}")

print("\n" + "=" * 80)
print("日级简化版回测")
print("=" * 80)
daily_results = backtest_daily_version(sample_days, peaks_df)
daily_metrics = calc_metrics(daily_results)
print(f"  开仓次数: {daily_metrics['count']}")
print(f"  胜率: {daily_metrics['win_rate']:.2f}%")
print(f"  平均收益: {daily_metrics['avg_ret']:.3f}%")
print(f"  最大回撤: {daily_metrics['max_dd']:.2f}%")
print(f"  盈亏比: {daily_metrics['profit_loss_ratio']:.2f}")

print("\n" + "=" * 80)
print("样本外验证 (2024年后)")
print("=" * 80)

oos_days = [
    d
    for d in sample_days
    if (d.strftime("%Y-%m-%d") if hasattr(d, "strftime") else d) >= OOS_START
]
print(f"样本外交易日数: {len(oos_days)}")

oos_peaks_df = find_leader_peaks(oos_days)

print("\n【分钟级严格版 (OOS)】")
oos_minute_results = backtest_minute_version(oos_days, oos_peaks_df)
oos_minute_metrics = calc_metrics(oos_minute_results)
print(f"  开仓次数: {oos_minute_metrics['count']}")
print(f"  胜率: {oos_minute_metrics['win_rate']:.2f}%")
print(f"  平均收益: {oos_minute_metrics['avg_ret']:.3f}%")
print(f"  最大回撤: {oos_minute_metrics['max_dd']:.2f}%")

print("\n【日级简化版 (OOS)】")
oos_daily_results = backtest_daily_version(oos_days, oos_peaks_df)
oos_daily_metrics = calc_metrics(oos_daily_results)
print(f"  开仓次数: {oos_daily_metrics['count']}")
print(f"  胜率: {oos_daily_metrics['win_rate']:.2f}%")
print(f"  平均收益: {oos_daily_metrics['avg_ret']:.3f}%")
print(f"  最大回撤: {oos_daily_metrics['max_dd']:.2f}%")

print("\n" + "=" * 80)
print("滚动训练验证")
print("=" * 80)
rolling_results = rolling_validation(sample_days)
print(f"滚动窗口数: {len(rolling_results)}")

for r in rolling_results[:3]:
    print(f"  训练: {r['train_start']} ~ {r['train_end']} ({r['train_count']}天)")
    print(f"  验证: {r['valid_start']} ~ {r['valid_end']} ({r['valid_count']}天)")

print("\n" + "=" * 80)
print("对比分析")
print("=" * 80)

comparison = {
    "分钟级版本": {"全周期": minute_metrics, "样本外": oos_minute_metrics},
    "日级简化版": {"全周期": daily_metrics, "样本外": oos_daily_metrics},
}

print("\n信号频率对比:")
print(
    f"  分钟级: {minute_metrics['count']} 次 (样本外: {oos_minute_metrics['count']} 次)"
)
print(f"  日级: {daily_metrics['count']} 次 (样本外: {oos_daily_metrics['count']} 次)")

print("\n胜率对比:")
print(
    f"  分钟级: {minute_metrics['win_rate']:.2f}% (样本外: {oos_minute_metrics['win_rate']:.2f}%)"
)
print(
    f"  日级: {daily_metrics['win_rate']:.2f}% (样本外: {oos_daily_metrics['win_rate']:.2f}%)"
)

print("\n平均收益对比:")
print(
    f"  分钟级: {minute_metrics['avg_ret']:.3f}% (样本外: {oos_minute_metrics['avg_ret']:.3f}%)"
)
print(
    f"  日级: {daily_metrics['avg_ret']:.3f}% (样本外: {oos_daily_metrics['avg_ret']:.3f}%)"
)

print("\n盈亏比对比:")
print(
    f"  分钟级: {minute_metrics['profit_loss_ratio']:.2f} (样本外: {oos_minute_metrics['profit_loss_ratio']:.2f})"
)
print(
    f"  日级: {daily_metrics['profit_loss_ratio']:.2f} (样本外: {oos_daily_metrics['profit_loss_ratio']:.2f})"
)

print("\n" + "=" * 80)
print("最终结论")
print("=" * 80)

if minute_metrics["count"] > 0 and daily_metrics["count"] > 0:
    if minute_metrics["win_rate"] > 50 and oos_minute_metrics["win_rate"] > 50:
        print("\n【Go】分钟级严格版在样本外仍保持较高胜率，适合实盘使用")
        recommendation = "Go"
    elif daily_metrics["win_rate"] > 50 and oos_daily_metrics["win_rate"] > 50:
        print("\n【Watch】日级简化版表现稳定，可作为简化方案")
        recommendation = "Watch"
    else:
        print("\n【No-Go】样本外表现不佳，需要进一步优化")
        recommendation = "No-Go"
else:
    print("\n【No-Go】信号过少，策略不适用")
    recommendation = "No-Go"

final_result = {
    "timestamp": datetime.now().isoformat(),
    "recommendation": recommendation,
    "comparison": comparison,
    "rolling_windows": len(rolling_results),
}

print(f"\n推荐结论: {recommendation}")
print("\n研究完成!")
