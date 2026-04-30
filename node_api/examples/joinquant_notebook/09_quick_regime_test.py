# 状态路由器V2 - 快速回测验证 (2024Q4-2025Q1)
# 使用季度数据快速验证

from jqdata import *
import pandas as pd
import numpy as np
from scipy import stats

print("=" * 80)
print("状态路由器V2 - 快速回测验证")
print("回测期间: 2024-10-01 ~ 2025-03-28")
print("=" * 80)

# ============================================================
# 1. 获取真实收益数据
# ============================================================
print("\n【1】获取真实资产收益")
print("-" * 80)

hs300 = get_price(
    "000300.XSHG",
    start_date="2024-10-01",
    end_date="2025-03-28",
    fields=["close"],
    panel=False,
)
bond = get_price(
    "511010.XSHG",
    start_date="2024-10-01",
    end_date="2025-03-28",
    fields=["close"],
    panel=False,
)
momentum = get_price(
    "510300.XSHG",
    start_date="2024-10-01",
    end_date="2025-03-28",
    fields=["close"],
    panel=False,
)

time_col = "time" if "time" in hs300.columns else "date"
hs300_series = hs300.set_index(time_col)["close"]
bond_series = bond.set_index(time_col)["close"]
momentum_series = momentum.set_index(time_col)["close"]

stock_ret = hs300_series.pct_change().fillna(0)
bond_ret = bond_series.pct_change().fillna(0)
momentum_ret = momentum_series.pct_change().fillna(0)

print(f"  沪深300区间收益: {(hs300_series.iloc[-1] / hs300_series.iloc[0] - 1):.2%}")
print(f"  国债ETF区间收益: {(bond_series.iloc[-1] / bond_series.iloc[0] - 1):.2%}")
print(
    f"  沪深300ETF区间收益: {(momentum_series.iloc[-1] / momentum_series.iloc[0] - 1):.2%}"
)

# ============================================================
# 2. 计算各月状态
# ============================================================
print("\n【2】月度状态计算")
print("-" * 80)


def get_regime(date_str):
    """简化版状态计算"""
    try:
        stks = get_index_stocks("000300.XSHG", date=date_str)[:200]
        prices = get_price(
            stks, end_date=date_str, count=21, fields=["close"], panel=False
        )
        tc = "time" if "time" in prices.columns else "date"
        pivot = prices.pivot(index=tc, columns="code", values="close").dropna(axis=1)
        ma20 = pivot.rolling(20).mean().iloc[-1]
        breadth = (pivot.iloc[-1] > ma20).mean()

        pe_df = get_fundamentals(
            query(valuation.code, valuation.pe_ratio).filter(
                valuation.code.in_(get_index_stocks("000300.XSHG", date=date_str)),
                valuation.pe_ratio > 0,
            ),
            date=date_str,
        )
        pe = pe_df["pe_ratio"].median()
        fed = (100 / pe) - 1.8

        # 状态判定
        if breadth > 0.7:
            return "高估防守"
        elif breadth > 0.5:
            return "趋势进攻"
        elif breadth >= 0.3:
            return "震荡轮动"
        else:
            return "底部试错"
    except:
        return "震荡轮动"


months = ["2024-10", "2024-11", "2024-12", "2025-01", "2025-02", "2025-03"]
regime_data = {}
for m in months:
    date_str = m + "-15"  # 取月中
    regime = get_regime(date_str)
    regime_data[m] = regime
    print(f"  {m}: {regime}")

# ============================================================
# 3. 配置定义
# ============================================================
REGIME_CONFIGS = {
    "底部试错": {"stock": 0.30, "bond": 0.30, "momentum": 0.10, "cash": 0.30},
    "趋势进攻": {"stock": 0.40, "bond": 0.20, "momentum": 0.30, "cash": 0.10},
    "震荡轮动": {"stock": 0.35, "bond": 0.25, "momentum": 0.20, "cash": 0.20},
    "高估防守": {"stock": 0.15, "bond": 0.40, "momentum": 0.05, "cash": 0.40},
}
STATIC = {"stock": 0.40, "bond": 0.30, "momentum": 0.10, "cash": 0.20}

# ============================================================
# 4. 计算NAV
# ============================================================
print("\n【3】累计净值计算")
print("-" * 80)

# 静态配置
static_nav = [1.0]
for i in range(1, len(hs300_series)):
    r = (
        STATIC["stock"] * stock_ret.iloc[i]
        + STATIC["bond"] * bond_ret.iloc[i]
        + STATIC["momentum"] * momentum_ret.iloc[i]
    )
    static_nav.append(static_nav[-1] * (1 + r))

# 状态切换
regime_nav = [1.0]
for i in range(1, len(hs300_series)):
    date = hs300_series.index[i]
    month_str = str(date)[:7]

    current_regime = regime_data.get(month_str, "震荡轮动")
    config = REGIME_CONFIGS[current_regime]

    r = (
        config["stock"] * stock_ret.iloc[i]
        + config["bond"] * bond_ret.iloc[i]
        + config["momentum"] * momentum_ret.iloc[i]
    )
    regime_nav.append(regime_nav[-1] * (1 + r))

# 基准
benchmark_nav = (hs300_series / hs300_series.iloc[0]).tolist()

# ============================================================
# 5. 统计指标
# ============================================================
print("\n【4】策略对比结果")
print("-" * 80)


def metrics(nav):
    nav = pd.Series(nav)
    total = nav.iloc[-1] - 1
    daily = nav.pct_change().dropna()
    years = len(nav) / 252
    ann_ret = (1 + total) ** (1 / years) - 1
    ann_vol = daily.std() * np.sqrt(252)
    sharpe = (ann_ret - 0.02) / ann_vol if ann_vol > 0 else 0
    max_dd = (nav / nav.cummax() - 1).min()
    return total, ann_ret, sharpe, max_dd


s_total, s_ret, s_sharpe, s_dd = metrics(static_nav)
r_total, r_ret, r_sharpe, r_dd = metrics(regime_nav)
b_total, b_ret, b_sharpe, b_dd = metrics(benchmark_nav)

print(f"\n{'指标':<12}{'静态配置':>14}{'状态切换':>14}{'沪深300':>14}{'状态-静态':>14}")
print("-" * 80)
print(
    f"{'累计收益':<12}{s_total:>13.2%}{r_total:>14.2%}{b_total:>14.2%}{r_total - s_total:>+13.2%}"
)
print(
    f"{'年化收益':<12}{s_ret:>13.2%}{r_ret:>14.2%}{b_ret:>14.2%}{r_ret - s_ret:>+13.2%}"
)
print(
    f"{'夏普比率':<12}{s_sharpe:>13.2f}{r_sharpe:>14.2f}{b_sharpe:>14.2f}{r_sharpe - s_sharpe:>+13.2f}"
)
print(f"{'最大回撤':<12}{s_dd:>13.2%}{r_dd:>14.2%}{b_dd:>14.2%}{r_dd - s_dd:>+13.2%}")

# ============================================================
# 6. 月度收益分解
# ============================================================
print("\n【5】月度收益分解")
print("-" * 80)

print(f"\n{'月份':<10}{'状态':<12}{'状态配置收益':>14}{'静态收益':>14}")
print("-" * 60)

for m in months:
    regime = regime_data[m]
    config = REGIME_CONFIGS[regime]

    # 找该月数据
    month_mask = [str(d)[:7] == m for d in hs300_series.index]
    month_indices = [i for i, x in enumerate(month_mask) if x]

    if len(month_indices) > 1:
        start_idx = month_indices[0]
        end_idx = month_indices[-1]

        # 状态配置月收益
        r_month = (
            config["stock"]
            * (hs300_series.iloc[end_idx] / hs300_series.iloc[start_idx] - 1)
            + config["bond"]
            * (bond_series.iloc[end_idx] / bond_series.iloc[start_idx] - 1)
            + config["momentum"]
            * (momentum_series.iloc[end_idx] / momentum_series.iloc[start_idx] - 1)
        )

        # 静态配置月收益
        s_month = (
            STATIC["stock"]
            * (hs300_series.iloc[end_idx] / hs300_series.iloc[start_idx] - 1)
            + STATIC["bond"]
            * (bond_series.iloc[end_idx] / bond_series.iloc[start_idx] - 1)
            + STATIC["momentum"]
            * (momentum_series.iloc[end_idx] / momentum_series.iloc[start_idx] - 1)
        )

        print(f"{m:<10}{regime:<12}{r_month:>13.2%}{s_month:>14.2%}")

# ============================================================
# 7. 结论
# ============================================================
print("\n" + "=" * 80)
print("【6】核心结论")
print("=" * 80)

better_sharpe = r_sharpe > s_sharpe
better_dd = r_dd > s_dd  # 回撤是负数，越大越好
better_ret = r_total > s_total

print(f"""
┌────────────────────────────────────────────────────────────────────────┐
│                    状态切换 vs 静态配置 结论                           │
├────────────────────────────────────────────────────────────────────────┤
│  夏普比率: {"状态切换更优 ✓" if better_sharpe else "静态配置更优 ✗":>40}     │
│  最大回撤: {"状态切换更优 ✓" if better_dd else "静态配置更优 ✗":>40}     │
│  累计收益: {"状态切换更优 ✓" if better_ret else "静态配置更优 ✗":>40}     │
└────────────────────────────────────────────────────────────────────────┘
""")

# 最终状态建议
last_month = months[-1]
last_regime = regime_data[last_month]
last_config = REGIME_CONFIGS[last_regime]

print(f"""
┌────────────────────────────────────────────────────────────────────────┐
│                    当前市场状态: {last_regime:<10}                            │
├────────────────────────────────────────────────────────────────────────┤
│  建议配置:                                                            │
│    股票仓位 (RFScore7+PB20): {last_config["stock"]:.0%}                                        │
│    国债ETF (511010): {last_config["bond"]:.0%}                                            │
│    动量ETF: {last_config["momentum"]:.0%}                                                │
│    现金: {last_config["cash"]:.0%}                                                    │
└────────────────────────────────────────────────────────────────────────┘
""")

print("验证完成!")
