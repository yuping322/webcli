# 状态路由器V2 - 极简数据获取
# 只获取当前状态和配置建议

from jqdata import *
import pandas as pd
import numpy as np
from scipy import stats

print("=" * 70)
print("状态路由器V2 - 当前状态诊断 (2025-03-28)")
print("=" * 70)

TODAY = "2025-03-28"

# ============================================================
# 1. 市场宽度
# ============================================================
print("\n【1】市场宽度计算")
stks = get_index_stocks("000300.XSHG", date=TODAY)[:200]
prices = get_price(stks, end_date=TODAY, count=21, fields=["close"], panel=False)
tc = "time" if "time" in prices.columns else "date"
pivot = prices.pivot(index=tc, columns="code", values="close").dropna(axis=1)
ma20 = pivot.rolling(20).mean().iloc[-1]
breadth = (pivot.iloc[-1] > ma20).mean()
print(f"  宽度: {breadth:.1%}")
print(f"  状态: {'底部' if breadth < 0.3 else ('顶部' if breadth > 0.7 else '中性')}")

# ============================================================
# 2. 估值
# ============================================================
print("\n【2】估值指标")
hs300_stks = get_index_stocks("000300.XSHG", date=TODAY)
pe_df = get_fundamentals(
    query(valuation.code, valuation.pe_ratio).filter(
        valuation.code.in_(hs300_stks), valuation.pe_ratio > 0
    ),
    date=TODAY,
)
pe = pe_df["pe_ratio"].median()
fed = (100 / pe) - 1.8
print(f"  PE中位数: {pe:.1f}")
print(f"  FED指标: {fed:.2f}")
print(f"  估值: {'低估' if fed > 0 else '高估'}")

# ============================================================
# 3. RSRS趋势
# ============================================================
print("\n【3】RSRS趋势信号")
hs300 = get_price(
    "000300.XSHG", end_date=TODAY, count=60, fields=["high", "low"], panel=False
)
highs = hs300["high"].values
lows = hs300["low"].values
rsrs_vals = []
for i in range(18, len(highs)):
    slope, _, r, _, _ = stats.linregress(lows[i - 18 : i], highs[i - 18 : i])
    rsrs_vals.append(slope * (r**2))
z = (rsrs_vals[-1] - np.mean(rsrs_vals)) / np.std(rsrs_vals)
trend = "向上" if z > 0.5 else ("向下" if z < -0.5 else "震荡")
print(f"  RSRS斜率: {rsrs_vals[-1]:.4f}")
print(f"  Z-Score: {z:.2f}")
print(f"  趋势: {trend}")

# ============================================================
# 4. 状态判定
# ============================================================
print("\n【4】状态判定")
if breadth > 0.7:
    regime = "高估防守"
elif breadth > 0.5 and trend == "向上":
    regime = "趋势进攻"
elif breadth >= 0.3:
    regime = "震荡轮动"
else:
    regime = "底部试错"
print(f"  当前状态: 【{regime}】")

# ============================================================
# 5. 配置建议
# ============================================================
print("\n【5】配置建议")
configs = {
    "底部试错": {"stock": 30, "bond": 30, "momentum": 10, "cash": 30},
    "趋势进攻": {"stock": 40, "bond": 20, "momentum": 30, "cash": 10},
    "震荡轮动": {"stock": 35, "bond": 25, "momentum": 20, "cash": 20},
    "高估防守": {"stock": 15, "bond": 40, "momentum": 5, "cash": 40},
}
c = configs[regime]
print(f"  股票(RFScore7): {c['stock']}%")
print(f"  国债ETF: {c['bond']}%")
print(f"  动量ETF: {c['momentum']}%")
print(f"  现金: {c['cash']}%")

# ============================================================
# 6. 历史状态参考
# ============================================================
print("\n【6】2024年以来状态变化参考")
print("-" * 70)

# 简化：只输出关键时间点的状态
key_dates = [
    "2024-01-15",
    "2024-04-15",
    "2024-07-15",
    "2024-10-15",
    "2025-01-15",
    "2025-03-28",
]
for d in key_dates:
    try:
        stks_d = get_index_stocks("000300.XSHG", date=d)[:100]
        pr = get_price(stks_d, end_date=d, count=21, fields=["close"], panel=False)
        tc2 = "time" if "time" in pr.columns else "date"
        pv = pr.pivot(index=tc2, columns="code", values="close").dropna(axis=1)
        m20 = pv.rolling(20).mean().iloc[-1]
        brd = (pv.iloc[-1] > m20).mean()

        if brd > 0.7:
            r = "高估防守"
        elif brd > 0.5:
            r = "趋势进攻"
        elif brd >= 0.3:
            r = "震荡轮动"
        else:
            r = "底部试错"

        print(f"  {d[:7]}: 宽度={brd:.1%} -> {r}")
    except:
        print(f"  {d[:7]}: 计算失败")

print("\n" + "=" * 70)
print("验证完成!")
