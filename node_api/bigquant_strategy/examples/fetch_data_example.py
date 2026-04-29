"""
BigQuant 基础数据与因子数据获取示例
展示如何使用 DAI (Data Access Interface) 获取各类数据
"""

import dai
import pandas as pd

# ── 参数 ──────────────────────────────────────────────
DATE = "2024-01-02"
INSTRUMENT = "000001.SZ"  # 平安银行

print("=" * 60)
print("BigQuant 数据获取示例")
print(f"日期: {DATE}, 股票: {INSTRUMENT}")
print("=" * 60)

# ═══════════════════════════════════════════════════════
# 一、基础行情数据 (K线)
# ═══════════════════════════════════════════════════════
print("\n【1. 日K线数据 cn_stock_bar1d】")
df = dai.query(
    f"""
    SELECT date, instrument, open, high, low, close, volume, amount,
           upper_limit, lower_limit, pre_close, change_pct, turnover
    FROM cn_stock_bar1d
    WHERE date = '{DATE}'
      AND instrument = '{INSTRUMENT}'
"""
).df()
print(f"字段: {list(df.columns)}")
print(df.to_string(index=False))

# ═══════════════════════════════════════════════════════
# 二、股票基本信息
# ═══════════════════════════════════════════════════════
print("\n【2. 股票基本信息 cn_stock_instruments】")
df = dai.query(
    f"""
    SELECT instrument, name, list_date, delist_date, status,
           market, industry_code, industry_name
    FROM cn_stock_instruments
    WHERE instrument = '{INSTRUMENT}'
"""
).df()
print(f"字段: {list(df.columns)}")
print(df.to_string(index=False))

# ═══════════════════════════════════════════════════════
# 三、估值数据
# ═══════════════════════════════════════════════════════
print("\n【3. 估值数据 cn_stock_valuation】")
df = dai.query(
    f"""
    SELECT date, instrument, pe_ttm, pb, ps_ttm, pcf_ttm,
           total_market_cap, float_market_cap, dividend_yield
    FROM cn_stock_valuation
    WHERE date = '{DATE}'
      AND instrument = '{INSTRUMENT}'
"""
).df()
print(f"字段: {list(df.columns)}")
print(df.to_string(index=False))

# ═══════════════════════════════════════════════════════
# 四、财务指标
# ═══════════════════════════════════════════════════════
print("\n【4. 财务指标 cn_stock_financial_indicator】")
df = dai.query(
    f"""
    SELECT date, instrument, roe, roa, gross_profit_margin,
           net_profit_margin, debt_to_asset, revenue_growth,
           profit_growth, eps
    FROM cn_stock_financial_indicator
    WHERE date = '{DATE}'
      AND instrument = '{INSTRUMENT}'
"""
).df()
print(f"字段: {list(df.columns)}")
if len(df) > 0:
    print(df.to_string(index=False))
else:
    print("(该日期无数据，财务数据按报告期发布)")

# ═══════════════════════════════════════════════════════
# 五、资产负债表关键字段
# ═══════════════════════════════════════════════════════
print("\n【5. 资产负债表 cn_stock_balance_sheet】")
df = dai.query(
    f"""
    SELECT date, instrument, total_assets, total_liabilities,
           total_equity, cash_and_equivalents, inventory
    FROM cn_stock_balance_sheet
    WHERE instrument = '{INSTRUMENT}'
    ORDER BY date DESC
    LIMIT 1
"""
).df()
print(f"字段: {list(df.columns)}")
if len(df) > 0:
    print(df.to_string(index=False))
else:
    print("(无数据)")

# ═══════════════════════════════════════════════════════
# 六、指数行情
# ═══════════════════════════════════════════════════════
print("\n【6. 指数行情 cn_index_bar1d (沪深300)】")
df = dai.query(
    f"""
    SELECT date, instrument, open, high, low, close, volume
    FROM cn_index_bar1d
    WHERE date = '{DATE}'
      AND instrument = '000300.SH'
"""
).df()
print(f"字段: {list(df.columns)}")
if len(df) > 0:
    print(df.to_string(index=False))
else:
    print("(无数据，部分账户可能无指数权限)")

# ═══════════════════════════════════════════════════════
# 七、预计算因子K线 (含常见技术指标)
# ═══════════════════════════════════════════════════════
print("\n【7. 预计算因子K线 cn_stock_prefactored_bar1d】")
df = dai.query(
    f"""
    SELECT date, instrument, close,
           ma_5, ma_10, ma_20, ma_60,
           rsi_14, macd, macd_signal, macd_hist,
           boll_upper, boll_mid, boll_lower,
           vol_ma_5, vol_ma_20
    FROM cn_stock_prefactored_bar1d
    WHERE date = '{DATE}'
      AND instrument = '{INSTRUMENT}'
"""
).df()
print(f"字段: {list(df.columns)}")
if len(df) > 0:
    print(df.to_string(index=False))
else:
    print("(无数据)")

# ═══════════════════════════════════════════════════════
# 八、批量获取多只股票某日数据
# ═══════════════════════════════════════════════════════
print("\n【8. 批量获取 - 某日全市场前10只股票的收盘价】")
df = dai.query(
    f"""
    SELECT date, instrument, close, volume
    FROM cn_stock_bar1d
    WHERE date = '{DATE}'
    ORDER BY volume DESC
    LIMIT 10
"""
).df()
print(f"行数: {len(df)}")
print(df.to_string(index=False))

# ═══════════════════════════════════════════════════════
# 九、时间序列：获取某股票一段时间的历史数据
# ═══════════════════════════════════════════════════════
print("\n【9. 时间序列 - 平安银行 5日历史数据】")
df = dai.query(
    f"""
    SELECT date, instrument, open, high, low, close, volume
    FROM cn_stock_bar1d
    WHERE date >= '2024-01-02'
      AND date <= '2024-01-08'
      AND instrument = '{INSTRUMENT}'
    ORDER BY date ASC
"""
).df()
print(f"行数: {len(df)}")
print(df.to_string(index=False))

# ═══════════════════════════════════════════════════════
# 十、获取可用数据表列表
# ═══════════════════════════════════════════════════════
print("\n【10. 列出所有可用数据表】")
try:
    tables = dai.query("SHOW TABLES").df()
    print(f"总表数: {len(tables)}")
    for _, row in tables.head(20).iterrows():
        print(f"  - {row.iloc[0]}")
    if len(tables) > 20:
        print(f"  ... 等共 {len(tables)} 张表")
except Exception as e:
    print(f"获取表列表失败: {e}")

print("\n" + "=" * 60)
print("数据获取示例完成")
print("=" * 60)
