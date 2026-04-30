print("=" * 60)
print("JoinQuant 连接测试")
print("=" * 60)

from jqdata import *
import datetime

print(f"当前时间: {datetime.datetime.now()}")

all_stocks = get_all_securities(["stock"], "2025-03-28")
print(f"股票总数: {len(all_stocks)}")

hs300 = get_index_stocks("000300.XSHG", date="2025-03-28")
print(f"沪深300成分股: {len(hs300)}")

trade_days = get_trade_days("2025-01-01", "2025-03-28")
print(f"2025年交易日: {len(trade_days)}")

print("\n测试成功!")
print("=" * 60)
