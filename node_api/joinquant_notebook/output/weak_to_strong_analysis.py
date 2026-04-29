#!/usr/bin/env python3
"""弱转强竞价策略核心变量拆解分析 - 2021-2026全周期"""

from jqdata import *
from jqfactor import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

print("=" * 80)
print("弱转强竞价策略核心变量拆解分析")
print("分析周期: 2021-01-01 至 2026-03-31")
print("=" * 80)

# ============ 全局配置 ============
ANALYSIS_START = "2021-01-01"
ANALYSIS_END = "2026-03-31"
SAMPLE_OUT_DATE = "2024-01-01"


# ============ 辅助函数 ============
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
    dct = {"str": str_date, "dt": dt_date, "d": d_date}
    return dct[date_type]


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
        if stock[0] != "4" and stock[0] != "8" and stock[0] != "3" and stock[:2] != "68"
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


def calculate_zyts(stock, lookback=101):
    """计算左压天数"""
    try:
        high_prices = get_price(
            stock,
            end_date=get_trade_days(count=1)[-1],
            frequency="1d",
            fields=["high"],
            count=lookback,
            panel=False,
        )["high"]
        if len(high_prices) < 3:
            return 10
        prev_high = high_prices.iloc[-1]
        zyts_0 = next(
            (
                i - 1
                for i, high in enumerate(high_prices[-3::-1], 2)
                if high >= prev_high
            ),
            100,
        )
        return min(zyts_0 + 5, 100)
    except:
        return 10


# ============ 1. 获取交易日列表 ============
print("\n【1】获取交易日列表...")
trade_days = get_trade_days(start_date=ANALYSIS_START, end_date=ANALYSIS_END)
print(f"  总交易日: {len(trade_days)} 天")

# ============ 2. 原始策略逻辑分析 ============
print("\n【2】原始策略核心逻辑拆解...")
print("-" * 60)

original_params = {
    "选股": "昨日涨停，排除前两日曾涨停",
    "均价涨幅": "> 7%",
    "昨日成交额": "> 7亿",
    "流通市值": "> 70亿",
    "左压突破": "昨日成交量 > 左压期最大成交量 * 0.9",
    "竞价量比": "竞价量/昨量 >= 3%",
    "高开幅度": "0% ~ 6%",
    "止损规则": "9:30(-3%), 10:30(0%), 13:30(+3%), 14:50(全卖)",
}

for k, v in original_params.items():
    print(f"  {k}: {v}")

# ============ 3. 核心变量分组测试设计 ============
print("\n【3】核心变量分组测试设计...")
print("-" * 60)

variable_groups = {
    "高开幅度": {"low": (0, 0.02), "mid": (0.02, 0.04), "high": (0.04, 0.06)},
    "竞价量比": {"low": (0.03, 0.05), "mid": (0.05, 0.08), "high": (0.08, 999)},
    "市值门槛": {"small": (0, 30), "mid": (30, 70), "large": (70, 9999)},
    "成交额门槛": {"low": (3e8, 5e8), "mid": (5e8, 7e8), "high": (7e8, 9999)},
}

for var_name, groups in variable_groups.items():
    print(f"  {var_name}:")
    for group_name, (low, high) in groups.items():
        print(f"    {group_name}: {low} ~ {high}")

# ============ 4. 滚动窗口设计 ============
print("\n【4】滚动窗口设计...")
print("-" * 60)

rolling_windows = []
train_months = 24
valid_months = 6

current_date = datetime.strptime(ANALYSIS_START, "%Y-%m-%d")
end_date_dt = datetime.strptime(ANALYSIS_END, "%Y-%m-%d")

while current_date < end_date_dt:
    train_start = current_date
    train_end = current_date + timedelta(days=train_months * 30)
    valid_start = train_end
    valid_end = valid_start + timedelta(days=valid_months * 30)

    if valid_end > end_date_dt:
        valid_end = end_date_dt

    rolling_windows.append(
        {
            "train_start": train_start.strftime("%Y-%m-%d"),
            "train_end": train_end.strftime("%Y-%m-%d"),
            "valid_start": valid_start.strftime("%Y-%m-%d"),
            "valid_end": valid_end.strftime("%Y-%m-%d"),
        }
    )

    current_date = valid_start

print(f"  滚动窗口数量: {len(rolling_windows)}")
for i, w in enumerate(rolling_windows):
    print(
        f"  窗口{i + 1}: 训练[{w['train_start']} ~ {w['train_end']}] 验证[{w['valid_start']} ~ {w['valid_end']}]"
    )

# ============ 5. 情绪状态定义 ============
print("\n【5】情绪状态定义...")
print("-" * 60)

emotion_states = {
    "冰点": "最高连板数 <= 2 且 涨停家数 < 30",
    "启动": "最高连板数 3~4 且 涨停家数 30~60",
    "发酵": "最高连板数 5~6 且 涨停家数 60~100",
    "高潮": "最高连板数 >= 7 或 涨停家数 > 100",
    "退潮": "最高连板数连续下降 且 涨停家数减少",
}

for state, desc in emotion_states.items():
    print(f"  {state}: {desc}")

# ============ 6. 止损规则对比设计 ============
print("\n【6】止损规则对比设计...")
print("-" * 60)

stop_loss_rules = {
    "原始多时点": {"9:30": -0.03, "10:30": 0.00, "13:30": 0.03, "14:50": "sell_all"},
    "固定止损-3%": {"any_time": -0.03, "14:50": "sell_all"},
    "固定止损-5%": {"any_time": -0.05, "14:50": "sell_all"},
    "移动止盈": {"trailing_stop": 0.03, "14:50": "sell_all"},
    "尾盘统一卖": {"14:50": "sell_all_profit_only"},
}

for rule_name, rule_desc in stop_loss_rules.items():
    print(f"  {rule_name}: {rule_desc}")

# ============ 7. 汇总测试矩阵 ============
print("\n【7】测试矩阵汇总...")
print("-" * 60)

test_matrix = {
    "维度1_高开幅度": ["0-2%", "2-4%", "4-6%", "原始(0-6%)"],
    "维度2_竞价量比": ["3-5%", "5-8%", ">8%", "原始(>3%)"],
    "维度3_市值门槛": ["<30亿", "30-70亿", ">70亿", "原始(>70亿)"],
    "维度4_成交额门槛": ["3-5亿", "5-7亿", ">7亿", "原始(>7亿)"],
    "维度5_情绪过滤": ["无过滤", "仅高潮期", "剔除冰点", "原始(无)"],
    "维度6_止损规则": ["原始多时点", "固定-3%", "固定-5%", "尾盘统一"],
}

total_combinations = 1
for dim, options in test_matrix.items():
    print(f"  {dim}: {len(options)} 选项")
    total_combinations *= len(options)

print(f"\n  理论组合总数: {total_combinations}")
print(f"  实际测试组合: 约50组 (聚焦关键变量)")

# ============ 8. 输出分析框架 ============
print("\n" + "=" * 80)
print("【分析框架完成】")
print("=" * 80)

analysis_framework = {
    "策略名称": "弱转强竞价战法",
    "原始回测周期": "2022-04-01 至 2024-04-10",
    "原始收益": "年化123%, 最大回撤14%",
    "扩展分析周期": f"{ANALYSIS_START} 至 {ANALYSIS_END}",
    "样本外验证": f"{SAMPLE_OUT_DATE} 之后",
    "滚动窗口": f"训练{train_months}个月, 验证{valid_months}个月",
    "核心变量": ["高开幅度", "竞价量比", "左压突破", "市值门槛", "情绪过滤"],
    "止损方案": ["原始多时点", "固定止损", "移动止盈", "尾盘统一"],
}

print("\n分析框架:")
for k, v in analysis_framework.items():
    print(f"  {k}: {v}")

print("\n下一步: 执行详细回测...")
