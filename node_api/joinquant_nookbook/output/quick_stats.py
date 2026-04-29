#!/usr/bin/env python3
"""弱转强 - 快速数据统计"""

from jqdata import *
import pandas as pd

print("=" * 60)
print("弱转强策略 - 快速数据统计")
print("=" * 60)

# 获取最近交易日
end_date = "2026-03-28"
trade_days = get_trade_days(end_date=end_date, count=20)

print(f"\n最近20个交易日涨停统计:")

for day in trade_days:
    date_str = day.strftime("%Y-%m-%d")
    try:
        all_stocks = get_all_securities("stock", date_str).index.tolist()[:1000]
        df = get_price(
            all_stocks,
            end_date=date_str,
            frequency="daily",
            fields=["close", "high_limit"],
            count=1,
            panel=False,
            fill_paused=False,
            skip_paused=False,
        )
        df = df.dropna()
        hl_count = len(df[df["close"] == df["high_limit"]])
        print(f"  {date_str}: {hl_count}只涨停")
    except Exception as e:
        print(f"  {date_str}: 错误")

print("\n完成!")
