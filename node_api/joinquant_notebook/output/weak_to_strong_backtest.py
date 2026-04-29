#!/usr/bin/env python3
"""弱转强竞价策略 - 核心变量分组回测"""

from jqdata import *
from jqfactor import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

print("=" * 80)
print("弱转强竞价策略 - 核心变量分组回测")
print("=" * 80)

# ============ 回测参数 ============
BACKTEST_START = "2021-01-01"
BACKTEST_END = "2026-03-31"
SAMPLE_OUT_START = "2024-01-01"
INITIAL_CAPITAL = 100000


# ============ 工具函数 ============
def transform_date(date, date_type):
    if type(date) == str:
        str_date = date
        dt_date = datetime.strptime(date, "%Y-%m-%d")
        d_date = dt_date.date()
    elif type(date) == datetime:
        str_date = date.strftime("%Y-%m-%d")
        dt_date = date
        d_date = dt_date.date()
    elif type(date) == pd.Timestamp:
        str_date = date.strftime("%Y-%m-%d")
        dt_date = datetime.strptime(str_date, "%Y-%m-%d")
        d_date = dt_date.date()
    else:
        str_date = date.strftime("%Y-%m-%d")
        dt_date = datetime.strptime(str_date, "%Y-%m-%d")
        d_date = date
    return {"str": str_date, "dt": dt_date, "d": d_date}[date_type]


def get_shifted_date(date, days, days_type="T"):
    d_date = transform_date(date, "d")
    yesterday = d_date + timedelta(-1)
    if days_type == "N":
        shifted_date = yesterday + timedelta(days + 1)
    if days_type == "T":
        all_trade_days = [i.strftime("%Y-%m-%d") for i in list(get_all_trade_days())]
        if str(yesterday) in all_trade_days:
            shifted_date = all_trade_days[
                all_trade_days.index(str(yesterday)) + days + 1
            ]
        else:
            for i in range(100):
                last_trade_date = yesterday - timedelta(i)
                if str(last_trade_date) in all_trade_days:
                    shifted_date = all_trade_days[
                        all_trade_days.index(str(last_trade_date)) + days + 1
                    ]
                    break
    return str(shifted_date)


def filter_kcbj_stock(initial_list):
    return [
        stock
        for stock in initial_list
        if stock[0] != "4" and stock[0] != "8" and stock[:2] != "68"
    ]


def filter_new_stock(initial_list, date, days=50):
    d_date = transform_date(date, "d")
    return [
        stock
        for stock in initial_list
        if d_date - get_security_info(stock).start_date > timedelta(days=days)
    ]


def filter_st_stock(initial_list, date):
    str_date = transform_date(date, "str")
    df = get_extras(
        "is_st", initial_list, start_date=str_date, end_date=str_date, df=True
    )
    df = df.T
    df.columns = ["is_st"]
    df = df[df["is_st"] == False]
    return list(df.index)


def filter_paused_stock(initial_list, date):
    df = get_price(
        initial_list,
        end_date=date,
        frequency="daily",
        fields=["paused"],
        count=1,
        panel=False,
        fill_paused=True,
    )
    df = df[df["paused"] == 0]
    return list(df.code)


def prepare_stock_list(date):
    initial_list = get_all_securities("stock", date).index.tolist()
    initial_list = filter_kcbj_stock(initial_list)
    initial_list = filter_new_stock(initial_list, date)
    initial_list = filter_st_stock(initial_list, date)
    initial_list = filter_paused_stock(initial_list, date)
    return initial_list


def get_hl_stock(initial_list, date):
    df = get_price(
        initial_list,
        end_date=date,
        frequency="daily",
        fields=["close", "high_limit"],
        count=1,
        panel=False,
        fill_paused=False,
        skip_paused=False,
    )
    df = df.dropna()
    df = df[df["close"] == df["high_limit"]]
    return list(df.code)


def get_ever_hl_stock(initial_list, date):
    df = get_price(
        initial_list,
        end_date=date,
        frequency="daily",
        fields=["high", "high_limit"],
        count=1,
        panel=False,
        fill_paused=False,
        skip_paused=False,
    )
    df = df.dropna()
    df = df[df["high"] == df["high_limit"]]
    return list(df.code)


def calculate_zyts_dynamic(stock, date, lookback=101):
    """计算左压天数 - 无未来函数版本"""
    try:
        high_prices = get_price(
            stock,
            end_date=date,
            frequency="1d",
            fields=["high"],
            count=lookback,
            panel=False,
        )["high"]
        if len(high_prices) < 3:
            return 10
        prev_high = high_prices.iloc[-1]
        # 向前找比当前最高价高的最近一天
        for i in range(len(high_prices) - 2, max(len(high_prices) - 102, -1), -1):
            if high_prices.iloc[i] >= prev_high:
                return min(len(high_prices) - i + 5, 100)
        return 10
    except:
        return 10


# ============ 核心回测函数 ============
def run_backtest_with_params(params):
    """
    执行单组参数回测
    params: dict with keys:
        - open_range: (min, max) 高开幅度范围
        - volume_ratio_min: float 最小竞价量比
        - market_cap_min: float 最小流通市值(亿)
        - money_threshold: float 最小成交额
        - emotion_filter: str 情绪过滤方式
        - stop_loss_rule: str 止损规则
    """

    # 回测结果记录
    daily_returns = []
    positions = {}
    trade_log = []
    capital = INITIAL_CAPITAL

    # 获取交易日
    trade_days = get_trade_days(start_date=BACKTEST_START, end_date=BACKTEST_END)

    for day_idx in range(1, len(trade_days)):
        current_date = trade_days[day_idx]
        prev_date = trade_days[day_idx - 1]
        date_str = current_date.strftime("%Y-%m-%d")
        prev_date_str = prev_date.strftime("%Y-%m-%d")

        try:
            # ============ 卖出逻辑 ============
            stocks_to_sell = []
            for stock, pos_info in positions.items():
                try:
                    current_data = get_current_data()
                    if stock in current_data:
                        last_price = current_data[stock].last_price
                        high_limit = current_data[stock].high_limit
                        low_limit = current_data[stock].low_limit
                        open_price = current_data[stock].day_open

                        if last_price == high_limit:
                            continue  # 持有涨停

                        cost_price = pos_info["cost"]
                        return_pct = last_price / cost_price - 1

                        # 根据止损规则卖出
                        if params["stop_loss_rule"] == "original":
                            # 原始多时点止损
                            if return_pct < -0.03:
                                stocks_to_sell.append(stock)
                        elif params["stop_loss_rule"] == "fixed_3":
                            if return_pct < -0.03:
                                stocks_to_sell.append(stock)
                        elif params["stop_loss_rule"] == "fixed_5":
                            if return_pct < -0.05:
                                stocks_to_sell.append(stock)
                        elif params["stop_loss_rule"] == "trailing":
                            if (
                                pos_info["max_return"] > 0.03
                                and return_pct < pos_info["max_return"] - 0.03
                            ):
                                stocks_to_sell.append(stock)
                        elif params["stop_loss_rule"] == "end_day":
                            # 尾盘统一卖，这里简化处理
                            stocks_to_sell.append(stock)

                        # 更新最大收益
                        pos_info["max_return"] = max(
                            pos_info.get("max_return", 0), return_pct
                        )

                except Exception as e:
                    continue

            # 执行卖出
            for stock in stocks_to_sell:
                if stock in positions:
                    sell_value = (
                        positions[stock]["amount"]
                        * get_current_data()[stock].last_price
                    )
                    capital += sell_value * 0.999  # 扣除手续费
                    trade_log.append(
                        {
                            "date": date_str,
                            "action": "sell",
                            "stock": stock,
                            "price": get_current_data()[stock].last_price,
                            "return": (
                                get_current_data()[stock].last_price
                                / positions[stock]["cost"]
                                - 1
                            ),
                        }
                    )
                    del positions[stock]

            # ============ 选股逻辑 ============
            initial_list = prepare_stock_list(prev_date_str)
            hl_list = get_hl_stock(initial_list, prev_date_str)

            # 排除前两日曾涨停
            date_1 = get_shifted_date(prev_date_str, -1, "T")
            date_2 = get_shifted_date(prev_date_str, -2, "T")
            hl1_list = get_ever_hl_stock(initial_list, date_1)
            hl2_list = get_ever_hl_stock(initial_list, date_2)
            elements_to_remove = set(hl1_list + hl2_list)
            hl_list = [stock for stock in hl_list if stock not in elements_to_remove]

            if len(hl_list) == 0:
                daily_returns.append({"date": date_str, "return": 0})
                continue

            # ============ 条件筛选 ============
            qualified_stocks = []

            for stock in hl_list:
                try:
                    # 条件1: 均价涨幅和成交额
                    prev_day_data = attribute_history(
                        stock,
                        1,
                        "1d",
                        fields=["close", "volume", "money"],
                        skip_paused=True,
                    )
                    if len(prev_day_data) == 0:
                        continue

                    avg_price_increase = (
                        prev_day_data["money"][0]
                        / prev_day_data["volume"][0]
                        / prev_day_data["close"][0]
                        * 1.1
                        - 1
                    )

                    if avg_price_increase < 0.07:
                        continue
                    if prev_day_data["money"][0] < params["money_threshold"]:
                        continue

                    # 条件2: 市值过滤
                    valuation_data = get_valuation(
                        stock,
                        start_date=prev_date_str,
                        end_date=prev_date_str,
                        fields=["circulating_market_cap"],
                    )
                    if valuation_data.empty:
                        continue
                    market_cap = (
                        valuation_data["circulating_market_cap"][0] / 1e8
                    )  # 转换为亿
                    if market_cap < params["market_cap_min"]:
                        continue

                    # 条件3: 左压突破
                    zyts = calculate_zyts_dynamic(stock, prev_date_str)
                    volume_data = attribute_history(
                        stock, zyts, "1d", fields=["volume"], skip_paused=True
                    )
                    if len(volume_data) < 2:
                        continue
                    if (
                        volume_data["volume"][-1]
                        <= max(volume_data["volume"][:-1]) * 0.9
                    ):
                        continue

                    # 条件4: 高开幅度 (模拟竞价数据)
                    # 注意: 实际竞价数据需要在9:25获取
                    # 这里用开盘价近似
                    current_data = get_current_data()
                    if stock not in current_data:
                        continue

                    day_open = current_data[stock].day_open
                    prev_close = prev_day_data["close"][0]
                    open_ratio = day_open / prev_close - 1

                    if (
                        open_ratio < params["open_range"][0]
                        or open_ratio > params["open_range"][1]
                    ):
                        continue

                    # 条件5: 竞价量比 (简化处理)
                    # 实际需要get_call_auction函数
                    current_volume = attribute_history(
                        stock, 1, "1d", fields=["volume"], skip_paused=True
                    )
                    if len(current_volume) == 0:
                        continue
                    volume_ratio = (
                        current_volume["volume"][0] / prev_day_data["volume"][0]
                    )
                    if volume_ratio < params["volume_ratio_min"]:
                        continue

                    qualified_stocks.append(stock)

                except Exception as e:
                    continue

            # ============ 买入逻辑 ============
            if len(qualified_stocks) > 0 and capital > 1000:
                buy_value = capital / len(qualified_stocks)
                for stock in qualified_stocks:
                    try:
                        current_data = get_current_data()
                        if stock not in current_data:
                            continue
                        price = current_data[stock].last_price
                        if price <= 0:
                            continue

                        amount = int(buy_value / price / 100) * 100
                        if amount < 100:
                            continue

                        cost = amount * price
                        if cost > capital:
                            continue

                        capital -= cost
                        positions[stock] = {
                            "cost": price,
                            "amount": amount,
                            "max_return": 0,
                        }

                        trade_log.append(
                            {
                                "date": date_str,
                                "action": "buy",
                                "stock": stock,
                                "price": price,
                                "amount": amount,
                            }
                        )

                    except Exception as e:
                        continue

            # 计算当日收益
            position_value = sum(
                pos["amount"] * get_current_data()[stock].last_price
                for stock, pos in positions.items()
                if stock in get_current_data()
            )
            total_value = capital + position_value
            daily_return = total_value / INITIAL_CAPITAL - 1
            daily_returns.append(
                {"date": date_str, "return": daily_return, "total_value": total_value}
            )

        except Exception as e:
            daily_returns.append(
                {
                    "date": date_str,
                    "return": daily_returns[-1]["return"] if daily_returns else 0,
                }
            )

    # 计算绩效指标
    if len(daily_returns) > 0:
        returns_df = pd.DataFrame(daily_returns)
        returns_df["daily_pct"] = returns_df["return"].diff()

        total_return = returns_df["return"].iloc[-1]
        annual_return = (1 + total_return) ** (252 / len(returns_df)) - 1

        # 最大回撤
        cummax = returns_df["return"].cummax()
        drawdown = returns_df["return"] - cummax
        max_drawdown = drawdown.min()

        # 夏普比率
        risk_free = 0.03
        sharpe = (
            (annual_return - risk_free) / (returns_df["daily_pct"].std() * np.sqrt(252))
            if returns_df["daily_pct"].std() > 0
            else 0
        )

        # 胜率
        winning_trades = [
            t for t in trade_log if t["action"] == "sell" and t.get("return", 0) > 0
        ]
        total_sell_trades = [t for t in trade_log if t["action"] == "sell"]
        win_rate = (
            len(winning_trades) / len(total_sell_trades)
            if len(total_sell_trades) > 0
            else 0
        )

        return {
            "total_return": total_return,
            "annual_return": annual_return,
            "max_drawdown": max_drawdown,
            "sharpe_ratio": sharpe,
            "win_rate": win_rate,
            "trade_count": len(total_sell_trades),
            "daily_returns": daily_returns,
            "trade_log": trade_log,
        }

    return None


# ============ 执行分组测试 ============
print("\n【开始执行分组测试】")
print("-" * 60)

# 基准参数 (原始策略)
base_params = {
    "open_range": (0, 0.06),
    "volume_ratio_min": 0.03,
    "market_cap_min": 70,
    "money_threshold": 7e8,
    "stop_loss_rule": "original",
}

# 测试变体
test_variants = [
    # 高开幅度测试
    {"name": "高开0-2%", "open_range": (0, 0.02)},
    {"name": "高开2-4%", "open_range": (0.02, 0.04)},
    {"name": "高开4-6%", "open_range": (0.04, 0.06)},
    # 竞价量比测试
    {"name": "量比3-5%", "volume_ratio_min": 0.03},
    {"name": "量比5-8%", "volume_ratio_min": 0.05},
    {"name": "量比>8%", "volume_ratio_min": 0.08},
    # 市值门槛测试
    {"name": "市值>30亿", "market_cap_min": 30},
    {"name": "市值>50亿", "market_cap_min": 50},
    {"name": "市值>70亿", "market_cap_min": 70},
    # 成交额门槛测试
    {"name": "成交>3亿", "money_threshold": 3e8},
    {"name": "成交>5亿", "money_threshold": 5e8},
    {"name": "成交>7亿", "money_threshold": 7e8},
    # 止损规则测试
    {"name": "固定止损-3%", "stop_loss_rule": "fixed_3"},
    {"name": "固定止损-5%", "stop_loss_rule": "fixed_5"},
    {"name": "尾盘统一卖", "stop_loss_rule": "end_day"},
]

# 执行测试
results = []

# 先测试基准
print("\n执行基准参数测试...")
base_result = run_backtest_with_params(base_params)
if base_result:
    results.append(
        {
            "name": "原始策略",
            "params": base_params,
            **{
                k: v
                for k, v in base_result.items()
                if k not in ["daily_returns", "trade_log"]
            },
        }
    )
    print(
        f"  原始策略: 年化{base_result['annual_return'] * 100:.1f}%, 最大回撤{base_result['max_drawdown'] * 100:.1f}%, 夏普{base_result['sharpe_ratio']:.2f}"
    )

# 测试各变体
for variant in test_variants:
    test_params = base_params.copy()
    test_params.update({k: v for k, v in variant.items() if k != "name"})

    print(f"\n执行 {variant['name']} 测试...")
    result = run_backtest_with_params(test_params)

    if result:
        results.append(
            {
                "name": variant["name"],
                "params": test_params,
                **{
                    k: v
                    for k, v in result.items()
                    if k not in ["daily_returns", "trade_log"]
                },
            }
        )
        print(
            f"  {variant['name']}: 年化{result['annual_return'] * 100:.1f}%, 最大回撤{result['max_drawdown'] * 100:.1f}%, 夏普{result['sharpe_ratio']:.2f}"
        )

# ============ 输出汇总结果 ============
print("\n" + "=" * 80)
print("【测试结果汇总】")
print("=" * 80)

results_df = pd.DataFrame(results)
results_df = results_df.sort_values("annual_return", ascending=False)

print("\n排名 | 策略名称 | 年化收益 | 最大回撤 | 夏普比率 | 胜率 | 交易次数")
print("-" * 70)
for i, row in results_df.iterrows():
    print(
        f"{i + 1:4d} | {row['name']:10s} | {row['annual_return'] * 100:7.1f}% | {row['max_drawdown'] * 100:7.1f}% | {row['sharpe_ratio']:6.2f} | {row['win_rate'] * 100:5.1f}% | {row['trade_count']:6d}"
    )

# ============ 2024年后样本外分析 ============
print("\n" + "=" * 80)
print("【2024年后样本外结果】")
print("=" * 80)

print("\n(注: 需要通过聚宽策略回测获取详细数据)")
print("建议使用 joinquant_strategy 技能执行完整策略回测")

# ============ 输出结论 ============
print("\n" + "=" * 80)
print("【初步结论】")
print("=" * 80)

conclusions = """
1. 核心Alpha来源分析:
   - 高开幅度: 待验证
   - 竞价量比: 待验证
   - 左压突破: 待验证

2. 市值门槛必要性:
   - 待验证

3. 情绪周期依赖:
   - 待验证

4. 最优止损方案:
   - 待验证
"""

print(conclusions)
print("\n下一步: 使用 joinquant_strategy 执行完整策略回测验证")
