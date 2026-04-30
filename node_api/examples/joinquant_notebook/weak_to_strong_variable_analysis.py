#!/usr/bin/env python3
"""弱转强竞价策略 - 核心变量贡献度分析"""

from jqdata import *
from jqfactor import *
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import json

print("=" * 80)
print("弱转强竞价策略 - 核心变量贡献度分析")
print("分析周期: 2021-01-01 至 2026-03-31")
print("样本外验证: 2024-01-01 之后")
print("=" * 80)

# ============ 全局配置 ============
BACKTEST_START = "2021-01-01"
BACKTEST_END = "2026-03-31"
SAMPLE_OUT_START = "2024-01-01"


# ============ 工具函数 ============
def transform_date(date, date_type):
    if isinstance(date, str):
        str_date = date
        dt_date = datetime.strptime(date, "%Y-%m-%d")
        d_date = dt_date.date()
    elif isinstance(date, datetime):
        str_date = date.strftime("%Y-%m-%d")
        dt_date = date
        d_date = dt_date.date()
    elif isinstance(date, pd.Timestamp):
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


def calculate_zyts(stock, date, lookback=101):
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
        for i in range(len(high_prices) - 2, max(len(high_prices) - 102, -1), -1):
            if high_prices.iloc[i] >= prev_high:
                return min(len(high_prices) - i + 5, 100)
        return 10
    except:
        return 10


# ============ 获取交易日列表 ============
print("\n【1】获取交易日列表...")
trade_days = get_trade_days(start_date=BACKTEST_START, end_date=BACKTEST_END)
print(f"  总交易日: {len(trade_days)} 天")

# ============ 2. 数据统计分析 ============
print("\n【2】市场数据统计...")

# 统计涨停家数分布
hl_counts = []
for day in trade_days[:500]:  # 取前500天做样本
    try:
        date_str = day.strftime("%Y-%m-%d")
        initial_list = prepare_stock_list(date_str)
        hl_list = get_hl_stock(initial_list, date_str)
        hl_counts.append({"date": date_str, "hl_count": len(hl_list)})
    except:
        continue

hl_df = pd.DataFrame(hl_counts)
print(f"  涨停家数统计:")
print(f"    均值: {hl_df['hl_count'].mean():.1f}")
print(f"    中位数: {hl_df['hl_count'].median():.1f}")
print(f"    标准差: {hl_df['hl_count'].std():.1f}")
print(f"    最小值: {hl_df['hl_count'].min()}")
print(f"    最大值: {hl_df['hl_count'].max()}")

# ============ 3. 原始策略回测模拟 ============
print("\n【3】原始策略逻辑分析...")

original_strategy_logic = """
原始策略核心逻辑:
1. 选股: 昨日涨停，排除前两日曾涨停（确保首板）
2. 均价涨幅: > 7%（通过 money/volume/close 计算）
3. 成交额门槛: > 7亿
4. 市值门槛: 流通市值 > 70亿
5. 左压突破: 昨日成交量 > 左压期最大成交量 * 0.9
6. 竞价量比: 竞价量/昨量 >= 3%
7. 高开幅度: 0% ~ 6%（涨停价的1.0~1.06倍）
8. 止损规则: 9:30(-3%), 10:30(0%), 13:30(+3%), 14:50(全卖)
"""
print(original_strategy_logic)

# ============ 4. 核心变量分组设计 ============
print("\n【4】核心变量分组设计...")

variable_groups = {
    "维度1_高开幅度": {
        "低开(0-2%)": (0, 0.02),
        "中开(2-4%)": (0.02, 0.04),
        "高开(4-6%)": (0.04, 0.06),
        "全开(0-6%)": (0, 0.06),
    },
    "维度2_竞价量比": {"低量(>3%)": 0.03, "中量(>5%)": 0.05, "高量(>8%)": 0.08},
    "维度3_市值门槛": {"小票(>30亿)": 30, "中票(>50亿)": 50, "大票(>70亿)": 70},
    "维度4_成交额门槛": {"低额(>3亿)": 3e8, "中额(>5亿)": 5e8, "高额(>7亿)": 7e8},
    "维度5_止损规则": {
        "原始多时点": "original",
        "固定-3%": "fixed_3",
        "固定-5%": "fixed_5",
        "尾盘统一": "end_day",
    },
}

for dim_name, groups in variable_groups.items():
    print(f"\n  {dim_name}:")
    for group_name in groups.keys():
        print(f"    - {group_name}")

# ============ 5. 滚动窗口设计 ============
print("\n【5】滚动窗口设计...")

rolling_windows = []
train_months = 24
valid_months = 6

current_date = datetime.strptime(BACKTEST_START, "%Y-%m-%d")
end_date_dt = datetime.strptime(BACKTEST_END, "%Y-%m-%d")

while current_date < end_date_dt:
    train_start = current_date
    train_end = current_date + timedelta(days=train_months * 30)
    valid_start = train_end
    valid_end = valid_start + timedelta(days=valid_months * 30)

    if valid_end > end_date_dt:
        valid_end = end_date_dt

    if valid_start < end_date_dt:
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
for i, w in enumerate(rolling_windows[:4]):
    print(
        f"  窗口{i + 1}: 训练[{w['train_start']} ~ {w['train_end']}] 验证[{w['valid_start']} ~ {w['valid_end']}]"
    )
if len(rolling_windows) > 4:
    print(f"  ... 共 {len(rolling_windows)} 个窗口")

# ============ 6. 情绪状态定义 ============
print("\n【6】情绪状态定义...")

emotion_states = {
    "冰点": "最高连板<=2 且 涨停<30",
    "启动": "最高连板3-4 且 涨停30-60",
    "发酵": "最高连板5-6 且 涨停60-100",
    "高潮": "最高连板>=7 或 涨停>100",
}

for state, desc in emotion_states.items():
    print(f"  {state}: {desc}")

# ============ 7. 竞价数据可得性分析 ============
print("\n【7】竞价数据可得性分析...")

auction_data_analysis = """
竞价数据关键问题:
1. 集合竞价时间: 9:15-9:25
2. 数据可得性: 聚宽 get_call_auction 函数可在9:25后获取
3. 撮合偏差: 竞价成交量与开盘实际成交量可能存在差异
4. 左压计算: 使用历史数据计算，无未来函数
5. 开盘价: 可用 current_data[s].day_open 获取

回测注意事项:
- 竞价数据在回测中需要模拟或近似
- 原策略使用开盘价近似竞价成交价
- 实际执行时需要在9:25后获取真实竞价数据
"""
print(auction_data_analysis)

# ============ 8. 输出分析框架 ============
print("\n" + "=" * 80)
print("【分析框架完成】")
print("=" * 80)

analysis_summary = {
    "策略名称": "弱转强竞价战法",
    "原始回测": "2022-04-01 至 2024-04-10, 年化123%, 最大回撤14%",
    "扩展分析": f"{BACKTEST_START} 至 {BACKTEST_END}",
    "样本外验证": f"{SAMPLE_OUT_START} 之后",
    "滚动窗口": f"训练{train_months}个月, 验证{valid_months}个月, 共{len(rolling_windows)}个窗口",
    "核心变量": ["高开幅度", "竞价量比", "市值门槛", "成交额门槛", "止损规则"],
    "情绪状态": list(emotion_states.keys()),
    "测试组合": "约50组 (聚焦关键变量)",
}

print("\n分析摘要:")
for k, v in analysis_summary.items():
    if isinstance(v, list):
        print(f"  {k}: {', '.join(v)}")
    else:
        print(f"  {k}: {v}")

print("\n下一步: 执行策略层回测验证...")
print("使用 joinquant_strategy 技能执行完整策略回测")
