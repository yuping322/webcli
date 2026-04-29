#!/usr/bin/env python3
"""任务09：二板与情绪层联动测试
对比三组：无情绪过滤、情绪硬开关、情绪仓位调节
"""

from jqdata import *
import pandas as pd
import numpy as np

print("=" * 70)
print("任务09：二板与情绪层联动测试")
print("=" * 70)

START_DATE = "2024-01-01"
END_DATE = "2024-12-31"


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

    for i, date_dt in enumerate(trade_days[:-1]):
        date = date_dt.strftime("%Y-%m-%d")
        next_date = trade_days[i + 1].strftime("%Y-%m-%d")

        prev_date = get_prev_date(date)
        if prev_date is None:
            continue

        prev2_date = get_prev_date(prev_date)

        # 获取涨停股票数量
        zt_count = len(get_zt_stocks(date))

        # 情绪处理
        position_size = 1.0  # 默认满仓

        if sentiment_mode == "hard_switch":
            # 硬开关：涨停家数低于阈值时跳过
            if zt_count < sentiment_threshold:
                continue

        elif sentiment_mode == "position_adjust":
            # 仓位调节：根据涨停家数动态调整仓位
            # 规则：
            # 涨停≥30：满仓
            # 涨停20-30：80%仓位
            # 涨停10-20：50%仓位
            # 涨停<10：跳过（视为坏行情）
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

            # 排除涨停开盘（非涨停开盘场景）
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
                    "is_zt_open": is_zt_open,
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

    # 计算加权收益（考虑仓位）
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

    # 计算盈亏比
    wins = df[df["profit"] > 0]["profit"]
    losses = df[df["profit"] <= 0]["profit"]
    avg_win = wins.mean() if len(wins) > 0 else 0
    avg_loss = abs(losses.mean()) if len(losses) > 0 else 0
    profit_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 0

    # 统计坏行情跳过次数
    bad_days_skipped = 0
    if sentiment_mode in ["hard_switch", "position_adjust"]:
        all_days_count = len(trade_days[:-1])
        bad_days_skipped = all_days_count - total_trades

    print(f"  交易次数: {total_trades}")
    print(f"  胜率: {win_rate:.2f}%")
    print(f"  盈亏比: {profit_loss_ratio:.2f}")
    print(f"  平均收益: {avg_profit:.2f}%")
    print(f"  累计收益: {cumulative.iloc[-1]:.2f}%")
    print(f"  年化收益: {annual_return:.2f}%")
    print(f"  最大回撤: {max_drawdown:.2f}%")
    if bad_days_skipped > 0:
        print(f"  坏行情跳过天数: {bad_days_skipped}")

    # 输出涨停家数分布（仓位调节模式）
    if sentiment_mode == "position_adjust":
        zt_bins = pd.cut(
            df["zt_count"],
            bins=[0, 10, 20, 30, 100],
            labels=["<10", "10-20", "20-30", "≥30"],
        )
        print("\n  涨停家数分布:")
        for bin_label in ["10-20", "20-30", "≥30"]:
            count = len(df[zt_bins == bin_label])
            if count > 0:
                avg_profit_bin = df[zt_bins == bin_label]["profit"].mean()
                print(f"    {bin_label}: {count}次交易, 平均收益{avg_profit_bin:.2f}%")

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
        "bad_days_skipped": bad_days_skipped,
        "results_df": df,
    }


print("\n" + "=" * 70)
print("开始三组对比测试")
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

# 组3：情绪仓位调节
r3 = backtest_group(
    START_DATE, END_DATE, sentiment_mode="position_adjust", volume_shrink=True
)

print("\n" + "=" * 70)
print("最终结果对比")
print("=" * 70)

all_results = [r for r in [r1, r2, r3] if r]

print(
    f"\n{'模式':<30} {'交易次数':<10} {'胜率':<10} {'盈亏比':<10} {'累计收益':<12} {'最大回撤':<12} {'坏行情跳过':<12}"
)
print("-" * 110)
for r in all_results:
    print(
        f"{r['mode_str']:<30} {r['total_trades']:<10} {r['win_rate']:<10.2f} {r['profit_loss_ratio']:<10.2f} {r['total_return']:<12.2f} {r['max_drawdown']:<12.2f} {r['bad_days_skipped']:<12}"
    )

# 对比分析
if all_results:
    print("\n" + "=" * 70)
    print("对比分析")
    print("=" * 70)

    base = r1  # 无情绪过滤为基准

    for r in [r2, r3]:
        if r:
            print(f"\n{r['mode_str']} vs 无情绪过滤:")
            print(
                f"  收益变化: {r['total_return'] - base['total_return']:.2f}% ({(r['total_return'] / base['total_return'] * 100 - 100):.1f}%)"
            )
            print(
                f"  回撤变化: {r['max_drawdown'] - base['max_drawdown']:.2f}% ({(r['max_drawdown'] / base['max_drawdown'] * 100 - 100):.1f}%)"
            )
            print(
                f"  交易次数变化: {r['total_trades'] - base['total_trades']} ({(r['total_trades'] / base['total_trades'] * 100 - 100):.1f}%)"
            )
            print(f"  胜率变化: {r['win_rate'] - base['win_rate']:.2f}%")

            # 判断是否改善
            if r["max_drawdown"] < base["max_drawdown"]:
                print(f"  ✓ 回撤收敛")
            else:
                print(f"  ✗ 回撤未收敛")

            if r["bad_days_skipped"] > 0:
                print(f"  ✓ 坏行情少做 ({r['bad_days_skipped']}天)")

            if r["total_return"] < base["total_return"] * 0.5:
                print(f"  ✗ 收益被过度砍掉（损失超过50%）")
            elif r["total_return"] < base["total_return"] * 0.8:
                print(f"  ⚠ 收益有折损（损失20-50%）")
            else:
                print(f"  ✓ 收益保留较好")

# 最终结论
print("\n" + "=" * 70)
print("最终结论")
print("=" * 70)

if all_results:
    # 判断最优模式
    best_by_return = max(all_results, key=lambda x: x["total_return"])
    best_by_drawdown = min(all_results, key=lambda x: x["max_drawdown"])

    print(
        f"\n按收益最优: {best_by_return['mode_str']}（收益{best_by_return['total_return']:.2f}%)"
    )
    print(
        f"按回撤最优: {best_by_drawdown['mode_str']}（回撤{best_by_drawdown['max_drawdown']:.2f}%)"
    )

    # 判断是否应该接入情绪层
    if r2 and r3:
        # 如果情绪硬开关和仓位调节都能显著减少回撤（>30%），且收益损失可接受（<50%），则推荐接入
        drawdown_reduction_hard = (base["max_drawdown"] - r2["max_drawdown"]) / base[
            "max_drawdown"
        ]
        drawdown_reduction_pos = (base["max_drawdown"] - r3["max_drawdown"]) / base[
            "max_drawdown"
        ]

        return_loss_hard = (base["total_return"] - r2["total_return"]) / base[
            "total_return"
        ]
        return_loss_pos = (base["total_return"] - r3["total_return"]) / base[
            "total_return"
        ]

        print("\n是否接入情绪层判断:")
        print(
            f"  硬开关回撤减少: {drawdown_reduction_hard * 100:.1f}%, 收益损失: {return_loss_hard * 100:.1f}%"
        )
        print(
            f"  仓位调节回撤减少: {drawdown_reduction_pos * 100:.1f}%, 收益损失: {return_loss_pos * 100:.1f}%"
        )

        if drawdown_reduction_hard > 0.3 and return_loss_hard < 0.5:
            print("\n最终建议: 保留情绪硬开关")
            print("理由: 回撤显著减少（>30%），收益损失可接受（<50%）")
        elif drawdown_reduction_pos > 0.3 and return_loss_pos < 0.5:
            print("\n最终建议: 保留情绪仓位调节")
            print("理由: 回撤显著减少（>30%），收益损失可接受（<50%）")
        elif return_loss_hard < 0.2 and return_loss_pos < 0.2:
            print("\n最终建议: 保留情绪硬开关")
            print("理由: 收益损失很小（<20%），值得接入")
        elif return_loss_hard > 0.5 and return_loss_pos > 0.5:
            print("\n最终建议: 不接情绪层")
            print("理由: 收益被过度砍掉（>50%），得不偿失")
        else:
            print("\n最终建议: 保留情绪硬开关（观望）")
            print("理由: 有一定改善但效果不显著，建议继续观察")

print("\n回测完成!")
