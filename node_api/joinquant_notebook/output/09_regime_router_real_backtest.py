# 状态路由器V2 - 真实回测验证 (2024-2025)
# 获取真实收益数据对比：静态配置 vs 状态切换

from jqdata import *
import pandas as pd
import numpy as np
from scipy import stats

print("=" * 80)
print("状态路由器V2 - 真实回测验证")
print("回测期间: 2024-01-01 ~ 2025-03-28")
print("=" * 80)


# ============================================================
# 状态机V2
# ============================================================
def calculate_regime(date_str):
    """计算指定日期的市场状态"""
    try:
        # 1. 市场宽度
        stks = get_index_stocks("000300.XSHG", date=date_str)[:200]
        prices = get_price(
            stks, end_date=date_str, count=21, fields=["close"], panel=False
        )
        time_col = "time" if "time" in prices.columns else "date"
        pivot = prices.pivot(index=time_col, columns="code", values="close").dropna(
            axis=1
        )
        ma20 = pivot.rolling(20).mean().iloc[-1]
        breadth = (pivot.iloc[-1] > ma20).mean()

        # 2. 估值
        hs300_stks = get_index_stocks("000300.XSHG", date=date_str)
        pe_df = get_fundamentals(
            query(valuation.code, valuation.pe_ratio).filter(
                valuation.code.in_(hs300_stks), valuation.pe_ratio > 0
            ),
            date=date_str,
        )
        hs300_pe = pe_df["pe_ratio"].median()
        earnings_yield = 100 / hs300_pe
        bond_yield = 1.8
        fed = earnings_yield - bond_yield

        # 3. RSRS趋势
        hs300_prices = get_price(
            "000300.XSHG",
            end_date=date_str,
            count=60,
            fields=["high", "low"],
            panel=False,
        )
        highs = hs300_prices["high"].values
        lows = hs300_prices["low"].values
        window = 18
        rsrs_values = []
        for i in range(window, len(highs)):
            x = lows[i - window : i]
            y = highs[i - window : i]
            slope, _, r_value, _, _ = stats.linregress(x, y)
            rsrs_values.append(slope * (r_value**2))
        current_rsrs = rsrs_values[-1]
        rsrs_mean = np.mean(rsrs_values)
        rsrs_std = np.std(rsrs_values)
        rsrs_z = (current_rsrs - rsrs_mean) / rsrs_std if rsrs_std > 0 else 0
        trend = "向上" if rsrs_z > 0.5 else ("向下" if rsrs_z < -0.5 else "震荡")

        # 状态判定
        valuation_state = "低估" if fed > 1 else ("高估" if fed < -1 else "中性")
        if valuation_state == "高估" or breadth > 0.7:
            regime = "高估防守"
        elif breadth > 0.5 and trend == "向上":
            regime = "趋势进攻"
        elif 0.3 <= breadth <= 0.5:
            regime = "震荡轮动"
        else:
            regime = "底部试错"

        return regime, breadth, valuation_state, trend, rsrs_z
    except Exception as e:
        print(f"  计算失败 {date_str}: {e}")
        return "震荡轮动", 0.4, "中性", "震荡", 0


# ============================================================
# 状态配置
# ============================================================
REGIME_CONFIGS = {
    "底部试错": {"stock": 0.30, "bond": 0.30, "momentum": 0.10, "cash": 0.30},
    "趋势进攻": {"stock": 0.40, "bond": 0.20, "momentum": 0.30, "cash": 0.10},
    "震荡轮动": {"stock": 0.35, "bond": 0.25, "momentum": 0.20, "cash": 0.20},
    "高估防守": {"stock": 0.15, "bond": 0.40, "momentum": 0.05, "cash": 0.40},
}

# 静态配置
STATIC = {"stock": 0.40, "bond": 0.30, "momentum": 0.10, "cash": 0.20}

# ============================================================
# 1. 计算月度状态
# ============================================================
print("\n【1】月度状态计算")
print("-" * 80)

trade_days = get_trade_days("2024-01-01", "2025-03-28")
monthly_dates = []
prev_month = None
for day in trade_days:
    if day.month != prev_month:
        monthly_dates.append(day)
        prev_month = day.month

regime_history = []
for date in monthly_dates:
    date_str = str(date)
    regime, breadth, valuation, trend, rsrs_z = calculate_regime(date_str)
    regime_history.append(
        {
            "date": date_str[:7],
            "regime": regime,
            "breadth": breadth,
            "valuation": valuation,
            "trend": trend,
            "rsrs_z": rsrs_z,
        }
    )
    print(
        f"  {date_str[:7]} | {regime:8} | 宽度={breadth:.1%} | 估值={valuation} | 趋势={trend:4} | RSRS={rsrs_z:.2f}"
    )

# ============================================================
# 2. 获取真实收益数据
# ============================================================
print("\n【2】真实收益数据 (2024-01 ~ 2025-03)")
print("-" * 80)

# 获取各资产价格
hs300 = get_price(
    "000300.XSHG",
    start_date="2024-01-01",
    end_date="2025-03-28",
    fields=["close"],
    panel=False,
)
bond_etf = get_price(
    "511010.XSHG",
    start_date="2024-01-01",
    end_date="2025-03-28",
    fields=["close"],
    panel=False,
)
momentum_etf = get_price(
    "510300.XSHG",
    start_date="2024-01-01",
    end_date="2025-03-28",
    fields=["close"],
    panel=False,
)

time_col = "time" if "time" in hs300.columns else "date"
hs300_series = hs300.set_index(time_col)["close"]
bond_series = bond_etf.set_index(time_col)["close"]
momentum_series = momentum_etf.set_index(time_col)["close"]

# 计算日收益率
stock_ret = hs300_series.pct_change().fillna(0)
bond_ret = bond_series.pct_change().fillna(0)
momentum_ret = momentum_series.pct_change().fillna(0)

# ============================================================
# 3. 模拟两种配置的NAV
# ============================================================
print("\n【3】累计净值计算")
print("-" * 80)

# 静态配置NAV
static_nav = [1.0]
for i in range(1, len(hs300_series)):
    daily_r = (
        STATIC["stock"] * stock_ret.iloc[i]
        + STATIC["bond"] * bond_ret.iloc[i]
        + STATIC["momentum"] * momentum_ret.iloc[i]
    )
    static_nav.append(static_nav[-1] * (1 + daily_r))

# 状态切换NAV
regime_nav = [1.0]
for i in range(1, len(hs300_series)):
    date = hs300_series.index[i]
    date_str = str(date.date()) if hasattr(date, "date") else str(date)[:10]

    # 找最近的状态
    current_regime = "震荡轮动"
    for r in regime_history:
        if r["date"] <= date_str[:7]:
            current_regime = r["regime"]

    config = REGIME_CONFIGS[current_regime]
    daily_r = (
        config["stock"] * stock_ret.iloc[i]
        + config["bond"] * bond_ret.iloc[i]
        + config["momentum"] * momentum_ret.iloc[i]
    )
    regime_nav.append(regime_nav[-1] * (1 + daily_r))

# 基准NAV
benchmark_nav = (hs300_series / hs300_series.iloc[0]).tolist()

# ============================================================
# 4. 计算统计指标
# ============================================================
print("\n【4】策略对比统计")
print("-" * 80)


def calc_metrics(nav_list):
    nav = pd.Series(nav_list)
    total_ret = nav.iloc[-1] - 1
    daily_rets = nav.pct_change().dropna()
    years = len(nav) / 252
    ann_ret = (1 + total_ret) ** (1 / years) - 1
    ann_vol = daily_rets.std() * np.sqrt(252)
    sharpe = (ann_ret - 0.02) / ann_vol if ann_vol > 0 else 0
    max_dd = (nav / nav.cummax() - 1).min()
    return {
        "累计收益": total_ret,
        "年化收益": ann_ret,
        "年化波动": ann_vol,
        "夏普比率": sharpe,
        "最大回撤": max_dd,
    }


static_m = calc_metrics(static_nav)
regime_m = calc_metrics(regime_nav)
bench_m = calc_metrics(benchmark_nav)

print(f"\n{'指标':<12} | {'静态配置':>12} | {'状态切换':>12} | {'沪深300':>12}")
print("-" * 70)
for key in ["累计收益", "年化收益", "年化波动", "夏普比率", "最大回撤"]:
    s = static_m[key]
    r = regime_m[key]
    b = bench_m[key]
    if key == "夏普比率":
        print(f"{key:<12} | {s:>11.2f} | {r:>11.2f} | {b:>11.2f}")
    else:
        print(f"{key:<12} | {s:>11.2%} | {r:>11.2%} | {b:>11.2%}")

# ============================================================
# 5. 状态切换分析
# ============================================================
print("\n【5】状态切换效果分析")
print("-" * 80)

# 统计状态出现次数
from collections import Counter

regime_counts = Counter([r["regime"] for r in regime_history])
print("\n  状态分布:")
for regime, count in regime_counts.most_common():
    print(f"    {regime}: {count}个月")

# 计算每个状态的月度收益
print("\n  各状态月度收益:")
for i, r in enumerate(regime_history):
    if i > 0:
        prev_date = regime_history[i - 1]["date"] + "-01"
        curr_date = r["date"] + "-01"
        try:
            prev_idx = hs300_series.index.get_loc(prev_date, method="nearest")
            curr_idx = hs300_series.index.get_loc(curr_date, method="nearest")
            config = REGIME_CONFIGS[r["regime"]]
            month_ret = (
                config["stock"] * stock_ret.iloc[prev_idx + 1 : curr_idx + 1].sum()
                + config["bond"] * bond_ret.iloc[prev_idx + 1 : curr_idx + 1].sum()
                + config["momentum"]
                * momentum_ret.iloc[prev_idx + 1 : curr_idx + 1].sum()
            )
            print(f"    {r['date']}: {r['regime']:8} -> 月收益 {month_ret:.2%}")
        except:
            pass

# ============================================================
# 6. 结论
# ============================================================
print("\n" + "=" * 80)
print("【6】核心结论")
print("=" * 80)

print(f"""
  ┌─────────────────────────────────────────────────────────────────────┐
  │                    状态切换 vs 静态配置 对比结果                      │
  ├─────────────────────────────────────────────────────────────────────┤
  │  指标           │  静态配置      │  状态切换      │  差异           │
  ├─────────────────────────────────────────────────────────────────────┤
  │  累计收益       │  {static_m["累计收益"]:>10.2%}  │  {regime_m["累计收益"]:>10.2%}  │  {regime_m["累计收益"] - static_m["累计收益"]:>+.2%}      │
  │  夏普比率       │  {static_m["夏普比率"]:>10.2f}  │  {regime_m["夏普比率"]:>10.2f}  │  {regime_m["夏普比率"] - static_m["夏普比率"]:>+.2f}      │
  │  最大回撤       │  {static_m["最大回撤"]:>10.2%}  │  {regime_m["最大回撤"]:>10.2%}  │  {regime_m["最大回撤"] - static_m["最大回撤"]:>+.2%}      │
  └─────────────────────────────────────────────────────────────────────┘
""")

# 判断优劣
if regime_m["夏普比率"] > static_m["夏普比率"]:
    print("  ✓ 状态切换夏普比率更优 (风险调整后收益更高)")
else:
    print("  ✗ 静态配置夏普比率更优")

if regime_m["最大回撤"] > static_m["最大回撤"]:
    print("  ✓ 状态切换回撤更小 (风险控制更好)")
else:
    print("  ✗ 静态配置回撤更小")

print(f"""
  ┌─────────────────────────────────────────────────────────────────────┐
  │                        当前市场状态诊断                              │
  ├─────────────────────────────────────────────────────────────────────┤
  │  日期: 2025-03-28                                                  │
  │  状态: {regime_history[-1]["regime"]:<10}                                                │
  │  宽度: {regime_history[-1]["breadth"]:.1%}                                                    │
  │  估值: {regime_history[-1]["valuation"]:<6}                                                    │
  │  趋势: {regime_history[-1]["trend"]:<6}                                                    │
  └─────────────────────────────────────────────────────────────────────┘
""")

current_config = REGIME_CONFIGS[regime_history[-1]["regime"]]
print("  当前建议配置:")
print(f"    股票仓位 (RFScore7+PB20): {current_config['stock']:.0%}")
print(f"    国债ETF (511010): {current_config['bond']:.0%}")
print(f"    动量ETF (前3名): {current_config['momentum']:.0%}")
print(f"    现金仓位: {current_config['cash']:.0%}")

print("\n" + "=" * 80)
print("验证完成!")
print("=" * 80)
