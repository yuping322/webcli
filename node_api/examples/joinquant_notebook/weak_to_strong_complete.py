#!/usr/bin/env python3
"""弱转强竞价策略完整版 - 聚宽策略回测代码"""

from jqdata import *
from jqfactor import *
from jqlib.technical_analysis import *
import datetime as dt
import pandas as pd

# ============ 全局变量 ============
g.results = {}
g.test_mode = "base"  # base, high_open, volume_ratio, market_cap, stop_loss


def initialize(context):
    set_option("use_real_price", True)
    set_option("avoid_future_data", True)
    log.set_level("system", "error")

    # 根据测试模式设置参数
    if g.test_mode == "base":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "high_open_low":
        g.open_range = (0, 0.02)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "high_open_mid":
        g.open_range = (0.02, 0.04)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "high_open_high":
        g.open_range = (0.04, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "volume_low":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "volume_mid":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.05
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "volume_high":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.08
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "cap_small":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 30
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "cap_mid":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 50
        g.money_threshold = 7e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "money_low":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 3e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "money_mid":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 5e8
        g.stop_loss_rule = "original"
    elif g.test_mode == "stop_fixed_3":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "fixed_3"
    elif g.test_mode == "stop_fixed_5":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "fixed_5"
    elif g.test_mode == "stop_end_day":
        g.open_range = (0, 0.06)
        g.volume_ratio_min = 0.03
        g.market_cap_min = 70
        g.money_threshold = 7e8
        g.stop_loss_rule = "end_day"

    g.target_list = []
    g.trade_count = 0
    g.win_count = 0

    run_daily(get_stock_list, "9:01")
    run_daily(buy, "09:30")
    run_daily(sell, "14:50")
    run_daily(sell_930, "9:30")
    run_daily(sell_1030, "10:30")
    run_daily(sell_1330, "13:30")


def get_stock_list(context):
    date = context.previous_date
    date = transform_date(date, "str")
    date_1 = get_shifted_date(date, -1, "T")
    date_2 = get_shifted_date(date, -2, "T")

    initial_list = prepare_stock_list(date)
    hl_list = get_hl_stock(initial_list, date)
    hl1_list = get_ever_hl_stock(initial_list, date_1)
    hl2_list = get_ever_hl_stock(initial_list, date_2)

    elements_to_remove = set(hl1_list + hl2_list)
    hl_list = [stock for stock in hl_list if stock not in elements_to_remove]

    g.target_list = hl_list


def buy(context):
    qualified_stocks = []
    current_data = get_current_data()

    for s in g.target_list:
        try:
            prev_day_data = attribute_history(
                s, 1, "1d", fields=["close", "volume", "money"], skip_paused=True
            )
            if len(prev_day_data) == 0:
                continue

            avg_price_increase_value = (
                prev_day_data["money"][0]
                / prev_day_data["volume"][0]
                / prev_day_data["close"][0]
                * 1.1
                - 1
            )
            if (
                avg_price_increase_value < 0.07
                or prev_day_data["money"][0] < g.money_threshold
            ):
                continue

            turnover_ratio_data = get_valuation(
                s,
                start_date=context.previous_date,
                end_date=context.previous_date,
                fields=["turnover_ratio", "market_cap"],
            )
            if (
                turnover_ratio_data.empty
                or turnover_ratio_data["market_cap"][0] < g.market_cap_min
            ):
                continue

            zyts = calculate_zyts(s, context)
            volume_data = attribute_history(
                s, zyts, "1d", fields=["volume"], skip_paused=True
            )
            if (
                len(volume_data) < 2
                or volume_data["volume"][-1] <= max(volume_data["volume"][:-1]) * 0.9
            ):
                continue

            # 使用开盘价近似竞价
            if s not in current_data:
                continue

            day_open = current_data[s].day_open
            prev_close = current_data[s].pre_close
            if prev_close <= 0:
                continue

            open_ratio = day_open / prev_close - 1
            if open_ratio < g.open_range[0] or open_ratio > g.open_range[1]:
                continue

            # 竞价量比 (简化)
            auction_volume = attribute_history(
                s, 1, "1d", fields=["volume"], skip_paused=True
            )
            if len(auction_volume) == 0:
                continue
            volume_ratio = auction_volume["volume"][0] / prev_day_data["volume"][0]
            if volume_ratio < g.volume_ratio_min:
                continue

            qualified_stocks.append(s)

        except Exception as e:
            continue

    if len(qualified_stocks) != 0:
        value = context.portfolio.available_cash / len(qualified_stocks)
        for s in qualified_stocks:
            if context.portfolio.available_cash / current_data[s].last_price > 100:
                order_value(s, value, MarketOrderStyle(current_data[s].day_open))
                print(f"买入 {s} 测试模式: {g.test_mode}")


def sell(context):
    hold_list = list(context.portfolio.positions)
    current_data = get_current_data()

    for s in hold_list:
        if not (current_data[s].last_price == current_data[s].high_limit):
            if context.portfolio.positions[s].closeable_amount != 0:
                order_target_value(s, 0)
                cost = context.portfolio.positions[s].avg_cost
                price = current_data[s].last_price
                ret = price / cost - 1
                g.trade_count += 1
                if ret > 0:
                    g.win_count += 1
                print(f"卖出 {s} 收益: {ret * 100:.2f}%")


def sell_930(context):
    if g.stop_loss_rule != "original":
        return

    hold_list = list(context.portfolio.positions)
    current_data = get_current_data()

    for s in hold_list:
        if not (current_data[s].last_price == current_data[s].high_limit):
            if context.portfolio.positions[s].closeable_amount != 0:
                if (
                    current_data[s].last_price
                    < context.portfolio.positions[s].avg_cost * 0.97
                ):
                    order_target_value(s, 0)
                    print(f"930止损卖出 {s}")


def sell_1030(context):
    if g.stop_loss_rule != "original":
        return

    hold_list = list(context.portfolio.positions)
    current_data = get_current_data()

    for s in hold_list:
        if not (current_data[s].last_price == current_data[s].high_limit):
            if context.portfolio.positions[s].closeable_amount != 0:
                if (
                    current_data[s].last_price
                    < context.portfolio.positions[s].avg_cost * 1.0
                ):
                    order_target_value(s, 0)
                    print(f"1030止损卖出 {s}")


def sell_1330(context):
    if g.stop_loss_rule != "original":
        return

    hold_list = list(context.portfolio.positions)
    current_data = get_current_data()

    for s in hold_list:
        if not (current_data[s].last_price == current_data[s].high_limit):
            if context.portfolio.positions[s].closeable_amount != 0:
                if (
                    current_data[s].last_price
                    < context.portfolio.positions[s].avg_cost * 1.03
                ):
                    order_target_value(s, 0)
                    print(f"1330止损卖出 {s}")


# ============ 辅助函数 ============
def transform_date(date, date_type):
    if type(date) == str:
        str_date = date
        dt_date = dt.datetime.strptime(date, "%Y-%m-%d")
        d_date = dt_date.date()
    elif type(date) == dt.datetime:
        str_date = date.strftime("%Y-%m-%d")
        dt_date = date
        d_date = dt_date.date()
    elif type(date) == dt.date:
        str_date = date.strftime("%Y-%m-%d")
        dt_date = dt.datetime.strptime(str_date, "%Y-%m-%d")
        d_date = date
    dct = {"str": str_date, "dt": dt_date, "d": d_date}
    return dct[date_type]


def get_shifted_date(date, days, days_type="T"):
    d_date = transform_date(date, "d")
    yesterday = d_date + dt.timedelta(-1)
    if days_type == "N":
        shifted_date = yesterday + dt.timedelta(days + 1)
    if days_type == "T":
        all_trade_days = [i.strftime("%Y-%m-%d") for i in list(get_all_trade_days())]
        if str(yesterday) in all_trade_days:
            shifted_date = all_trade_days[
                all_trade_days.index(str(yesterday)) + days + 1
            ]
        else:
            for i in range(100):
                last_trade_date = yesterday - dt.timedelta(i)
                if str(last_trade_date) in all_trade_days:
                    shifted_date = all_trade_days[
                        all_trade_days.index(str(last_trade_date)) + days + 1
                    ]
                    break
    return str(shifted_date)


def filter_new_stock(initial_list, date, days=50):
    d_date = transform_date(date, "d")
    return [
        stock
        for stock in initial_list
        if d_date - get_security_info(stock).start_date > dt.timedelta(days=days)
    ]


def filter_st_stock(initial_list, date):
    str_date = transform_date(date, "str")
    if get_shifted_date(str_date, 0, "N") != get_shifted_date(str_date, 0, "T"):
        str_date = get_shifted_date(str_date, -1, "T")
    df = get_extras(
        "is_st", initial_list, start_date=str_date, end_date=str_date, df=True
    )
    df = df.T
    df.columns = ["is_st"]
    df = df[df["is_st"] == False]
    filter_list = list(df.index)
    return filter_list


def filter_kcbj_stock(initial_list):
    return [
        stock
        for stock in initial_list
        if stock[0] != "4" and stock[0] != "8" and stock[0] != "3" and stock[:2] != "68"
    ]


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
    paused_list = list(df.code)
    return paused_list


def prepare_stock_list(date):
    initial_list = get_all_securities("stock", date).index.tolist()
    initial_list = filter_kcbj_stock(initial_list)
    initial_list = filter_new_stock(initial_list, date)
    initial_list = filter_st_stock(initial_list, date)
    initial_list = filter_paused_stock(initial_list, date)
    return initial_list


def calculate_zyts(s, context):
    high_prices = attribute_history(s, 101, "1d", fields=["high"], skip_paused=True)[
        "high"
    ]
    if len(high_prices) < 3:
        return 10
    prev_high = high_prices.iloc[-1]
    zyts_0 = next(
        (i - 1 for i, high in enumerate(high_prices[-3::-1], 2) if high >= prev_high),
        100,
    )
    zyts = zyts_0 + 5
    return zyts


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
    hl_list = list(df.code)
    return hl_list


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
    hl_list = list(df.code)
    return hl_list
