#!/usr/bin/env python3
"""
炸板率指标完整回测
对比A组 vs B组，接入首板低开策略
时间：2024-01-01 至 2025-12-31
"""

from jqdata import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("=" * 80)
print("炸板率指标完整回测")
print("=" * 80)

START_DATE = "2024-01-01"
END_DATE = "2025-12-31"
INITIAL_CAPITAL = 100000

trade_days = get_trade_days(START_DATE, END_DATE)
print(f"回测区间: {START_DATE} ~ {END_DATE}")
print(f"总交易日: {len(trade_days)}")


def get_zhaban_rate_accurate(date):
    """
    准确计算炸板率
    方法：获取所有曾涨停的股票（最高价触及涨停价），统计收盘未封住的比例
    """
    all_stocks = get_all_securities("stock", date).index.tolist()
    all_stocks = [
        s
        for s in all_stocks
        if not (s.startswith("68") or s.startswith("4") or s.startswith("8"))
    ]

    # 分批获取，每批500只
    batch_size = 500
    touched_total = 0
    zhaban_total = 0

    for i in range(0, len(all_stocks), batch_size):
        batch = all_stocks[i : i + batch_size]

        try:
            df = get_price(
                batch,
                end_date=date,
                count=1,
                fields=["high", "close", "high_limit"],
                panel=False,
                fill_paused=False,
            )
            df = df.dropna()

            if len(df) == 0:
                continue

            # 曾涨停（最高价触及涨停价）
            touched = df[df["high"] >= df["high_limit"] * 0.995]
            touched_count = len(touched)

            if touched_count == 0:
                continue

            # 炸板（收盘未封住）
            zhaban_count = len(
                touched[touched["close"] < touched["high_limit"] * 0.995]
            )

            touched_total += touched_count
            zhaban_total += zhaban_count

        except Exception as e:
            continue

    if touched_total == 0:
        return 0.0, 0, 0

    return zhaban_total / touched_total, zhaban_total, touched_total


def get_zt_stocks(date):
    """获取涨停股"""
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
    )
    df = df.dropna()
    zt_df = df[df["close"] >= df["high_limit"] * 0.995]
    return list(zt_df["code"])


def calc_lianban_count(stock, date, max_days=10):
    """计算连板数"""
    try:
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
            if df.iloc[i]["close"] >= df.iloc[i]["high_limit"] * 0.995:
                count += 1
            else:
                break
        return count
    except:
        return 0


def select_first_board_low_open(date, prev_date):
    """首板低开选股"""
    prev_zt = get_zt_stocks(prev_date)
    if len(prev_zt) == 0:
        return []

    selected = []
    for stock in prev_zt[:50]:  # 最多检查50只
        try:
            prev_price = get_price(
                stock, end_date=prev_date, count=1, fields=["close"], panel=False
            )
            today_price = get_price(
                stock, end_date=date, count=1, fields=["open", "low_limit"], panel=False
            )

            if len(prev_price) == 0 or len(today_price) == 0:
                continue

            prev_close = prev_price.iloc[0]["close"]
            today_open = today_price.iloc[0]["open"]

            if prev_close <= 0:
                continue

            open_ratio = today_open / prev_close - 1
            # 首板低开：-5% ~ -1%
            if -0.05 <= open_ratio <= -0.01:
                if today_open > today_price.iloc[0]["low_limit"] * 1.005:
                    selected.append(
                        {
                            "stock": stock,
                            "open_price": today_open,
                            "open_ratio": open_ratio,
                        }
                    )
        except:
            continue

    return selected


def backtest_group_A():
    """A组回测：涨停家数+连板数"""
    print("\n" + "=" * 80)
    print("A组回测：涨停家数+连板数")
    print("=" * 80)

    portfolio_value = INITIAL_CAPITAL
    positions = {}  # {stock: buy_price, buy_date}
    results = []
    trade_log = []

    for i, date in enumerate(trade_days):
        if i == 0:
            continue

        prev_date = trade_days[i - 1]
        date_str = date.strftime("%Y-%m-%d")

        # 计算情绪指标
        zt_list = get_zt_stocks(date)
        zt_count = len(zt_list)
        max_lianban = 0
        if len(zt_list) > 0:
            for stock in zt_list[:30]:
                lb = calc_lianban_count(stock, date)
                max_lianban = max(max_lianban, lb)

        # A组开关：涨停>=20 且 连板>=2
        switch_on = zt_count >= 20 and max_lianban >= 2

        # 卖出持仓
        sell_positions = []
        for stock in list(positions.keys()):
            buy_price = positions[stock]["price"]
            buy_date = positions[stock]["date"]

            # 持有1天后卖出
            hold_days = (date - pd.to_datetime(buy_date).date()).days
            if hold_days >= 1:
                try:
                    df_sell = get_price(
                        stock,
                        end_date=date_str,
                        count=1,
                        fields=["high", "close"],
                        panel=False,
                    )
                    if len(df_sell) > 0:
                        sell_price = min(df_sell["high"].iloc[0], buy_price * 1.1)
                        portfolio_value += (sell_price - buy_price) * positions[stock][
                            "shares"
                        ]
                        pnl_pct = (sell_price / buy_price - 1) * 100
                        trade_log.append(
                            {
                                "date": date_str,
                                "stock": stock,
                                "buy_price": buy_price,
                                "sell_price": sell_price,
                                "pnl_pct": pnl_pct,
                            }
                        )
                        sell_positions.append(stock)
                except:
                    pass

        for stock in sell_positions:
            del positions[stock]

        # 买入
        if switch_on and portfolio_value > 10000:
            selected = select_first_board_low_open(date, prev_date)
            if len(selected) > 0:
                cash_per_stock = (
                    portfolio_value * 0.2 / min(len(selected), 3)
                )  # 最多买3只，每只20%仓位
                for item in selected[:3]:
                    stock = item["stock"]
                    buy_price = item["open_price"]
                    shares = int(cash_per_stock / buy_price / 100) * 100
                    if shares >= 100:
                        cost = shares * buy_price
                        if cost <= portfolio_value:
                            positions[stock] = {
                                "price": buy_price,
                                "date": date_str,
                                "shares": shares,
                            }
                            portfolio_value -= cost

        # 记录净值
        results.append(
            {
                "date": date_str,
                "portfolio_value": portfolio_value,
                "zt_count": zt_count,
                "max_lianban": max_lianban,
                "switch_on": switch_on,
            }
        )

        if i % 50 == 0:
            print(
                f"{date_str}: 涨停={zt_count}, 连板={max_lianban}, 开关={'ON' if switch_on else 'OFF'}, 净值={portfolio_value:.0f}"
            )

    return pd.DataFrame(results), trade_log


def backtest_group_B():
    """B组回测：涨停家数+连板数+炸板率<30%"""
    print("\n" + "=" * 80)
    print("B组回测：涨停家数+连板数+炸板率<30%")
    print("=" * 80)

    portfolio_value = INITIAL_CAPITAL
    positions = {}
    results = []
    trade_log = []

    for i, date in enumerate(trade_days):
        if i == 0:
            continue

        prev_date = trade_days[i - 1]
        date_str = date.strftime("%Y-%m-%d")

        # 计算情绪指标
        zt_list = get_zt_stocks(date)
        zt_count = len(zt_list)
        max_lianban = 0
        if len(zt_list) > 0:
            for stock in zt_list[:30]:
                lb = calc_lianban_count(stock, date)
                max_lianban = max(max_lianban, lb)

        # 计算炸板率
        zhaban_rate, zhaban_count, touched_count = get_zhaban_rate_accurate(date)

        # B组开关：涨停>=20 且 连板>=2 且 炸板率<30%
        switch_on = zt_count >= 20 and max_lianban >= 2 and zhaban_rate < 0.30

        # 卖出持仓
        sell_positions = []
        for stock in list(positions.keys()):
            buy_price = positions[stock]["price"]
            buy_date = positions[stock]["date"]

            hold_days = (date - pd.to_datetime(buy_date).date()).days
            if hold_days >= 1:
                try:
                    df_sell = get_price(
                        stock,
                        end_date=date_str,
                        count=1,
                        fields=["high", "close"],
                        panel=False,
                    )
                    if len(df_sell) > 0:
                        sell_price = min(df_sell["high"].iloc[0], buy_price * 1.1)
                        portfolio_value += (sell_price - buy_price) * positions[stock][
                            "shares"
                        ]
                        pnl_pct = (sell_price / buy_price - 1) * 100
                        trade_log.append(
                            {
                                "date": date_str,
                                "stock": stock,
                                "buy_price": buy_price,
                                "sell_price": sell_price,
                                "pnl_pct": pnl_pct,
                            }
                        )
                        sell_positions.append(stock)
                except:
                    pass

        for stock in sell_positions:
            del positions[stock]

        # 买入
        if switch_on and portfolio_value > 10000:
            selected = select_first_board_low_open(date, prev_date)
            if len(selected) > 0:
                cash_per_stock = portfolio_value * 0.2 / min(len(selected), 3)
                for item in selected[:3]:
                    stock = item["stock"]
                    buy_price = item["open_price"]
                    shares = int(cash_per_stock / buy_price / 100) * 100
                    if shares >= 100:
                        cost = shares * buy_price
                        if cost <= portfolio_value:
                            positions[stock] = {
                                "price": buy_price,
                                "date": date_str,
                                "shares": shares,
                            }
                            portfolio_value -= cost

        # 记录净值
        results.append(
            {
                "date": date_str,
                "portfolio_value": portfolio_value,
                "zt_count": zt_count,
                "max_lianban": max_lianban,
                "zhaban_rate": zhaban_rate,
                "zhaban_count": zhaban_count,
                "touched_count": touched_count,
                "switch_on": switch_on,
            }
        )

        if i % 50 == 0:
            print(
                f"{date_str}: 涨停={zt_count}, 连板={max_lianban}, 炸板率={zhaban_rate:.1%}, 开关={'ON' if switch_on else 'OFF'}, 净值={portfolio_value:.0f}"
            )

    return pd.DataFrame(results), trade_log


# 运行回测
print("\n[开始A组回测]")
results_A, trades_A = backtest_group_A()

print("\n[开始B组回测]")
results_B, trades_B = backtest_group_B()


# 计算指标
def calc_metrics(results_df, trades_list, initial_capital):
    """计算回测指标"""
    results_df["return"] = results_df["portfolio_value"].pct_change()
    results_df["cum_return"] = (1 + results_df["return"]).cumprod()

    total_return = (results_df["portfolio_value"].iloc[-1] / initial_capital - 1) * 100
    annual_return = (
        (results_df["portfolio_value"].iloc[-1] / initial_capital)
        ** (252 / len(results_df))
        - 1
    ) * 100
    max_drawdown = (
        (results_df["cum_return"].cummax() - results_df["cum_return"])
        / results_df["cum_return"].cummax()
    ).max() * 100

    # 夏普比率
    excess_returns = results_df["return"] - 0.03 / 252  # 无风险利率3%
    sharpe = (
        np.sqrt(252) * excess_returns.mean() / excess_returns.std()
        if excess_returns.std() > 0
        else 0
    )

    # 交易统计
    trades_df = pd.DataFrame(trades_list)
    if len(trades_df) > 0:
        win_rate = (trades_df["pnl_pct"] > 0).sum() / len(trades_df) * 100
        avg_pnl = trades_df["pnl_pct"].mean()
    else:
        win_rate = 0
        avg_pnl = 0

    return {
        "total_return": total_return,
        "annual_return": annual_return,
        "max_drawdown": max_drawdown,
        "sharpe_ratio": sharpe,
        "trade_count": len(trades_list),
        "win_rate": win_rate,
        "avg_pnl": avg_pnl,
        "final_value": results_df["portfolio_value"].iloc[-1],
    }


print("\n" + "=" * 80)
print("回测结果对比")
print("=" * 80)

metrics_A = calc_metrics(results_A, trades_A, INITIAL_CAPITAL)
metrics_B = calc_metrics(results_B, trades_B, INITIAL_CAPITAL)

print("\n[A组：涨停家数+连板数]")
print(f"总收益: {metrics_A['total_return']:.2f}%")
print(f"年化收益: {metrics_A['annual_return']:.2f}%")
print(f"最大回撤: {metrics_A['max_drawdown']:.2f}%")
print(f"夏普比率: {metrics_A['sharpe_ratio']:.2f}")
print(f"交易次数: {metrics_A['trade_count']}")
print(f"胜率: {metrics_A['win_rate']:.2f}%")
print(f"平均单次收益: {metrics_A['avg_pnl']:.2f}%")
print(f"最终净值: {metrics_A['final_value']:.0f}")

print("\n[B组：涨停家数+连板数+炸板率<30%]")
print(f"总收益: {metrics_B['total_return']:.2f}%")
print(f"年化收益: {metrics_B['annual_return']:.2f}%")
print(f"最大回撤: {metrics_B['max_drawdown']:.2f}%")
print(f"夏普比率: {metrics_B['sharpe_ratio']:.2f}")
print(f"交易次数: {metrics_B['trade_count']}")
print(f"胜率: {metrics_B['win_rate']:.2f}%")
print(f"平均单次收益: {metrics_B['avg_pnl']:.2f}%")
print(f"最终净值: {metrics_B['final_value']:.0f}")

print("\n[差异分析]")
diff_return = metrics_B["total_return"] - metrics_A["total_return"]
diff_dd = metrics_B["max_drawdown"] - metrics_A["max_drawdown"]
diff_sharpe = metrics_B["sharpe_ratio"] - metrics_A["sharpe_ratio"]

print(f"收益差异: {diff_return:+.2f}%")
print(f"回撤差异: {diff_dd:+.2f}% (负值表示回撤更小)")
print(f"夏普差异: {diff_sharpe:+.2f}")

# 开关统计
print("\n[开关统计]")
print(f"A组开启天数: {results_A['switch_on'].sum()}/{len(results_A)}")
print(f"B组开启天数: {results_B['switch_on'].sum()}/{len(results_B)}")
print(f"B组过滤天数: {(results_A['switch_on'] & ~results_B['switch_on']).sum()}")

# 炸板率统计
print("\n[炸板率统计]")
print(f"平均炸板率: {results_B['zhaban_rate'].mean():.2%}")
print(f"炸板率<30%天数: {(results_B['zhaban_rate'] < 0.30).sum()}")
print(f"炸板率>=30%天数: {(results_B['zhaban_rate'] >= 0.30).sum()}")

# 结论
print("\n" + "=" * 80)
print("结论")
print("=" * 80)

if diff_sharpe > 0.1 and diff_dd < 0:
    conclusion = "Go"
    print("炸板率指标有显著正向增益")
    print(f"- 夏普比率提升 {diff_sharpe:+.2f}")
    print(f"- 最大回撤降低 {abs(diff_dd):.2f}%")
elif diff_sharpe > 0 or diff_dd < -2:
    conclusion = "Watch"
    print("炸板率指标有一定增益，但效果有限")
    print("建议：继续观察，可在实盘中测试")
else:
    conclusion = "No-Go"
    print("炸板率指标无明显增益或产生负贡献")
    print("建议：不采用炸板率指标")

print(f"\n最终评级: {conclusion}")
print("=" * 80)
