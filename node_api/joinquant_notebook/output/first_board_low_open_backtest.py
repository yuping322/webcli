# 首板低开策略完整回测 - 假弱高开结构
# 测试时间: 2021-01-01 到 2025-12-31

import pandas as pd
import numpy as np
from jqdata import *

# 参数设置
START_DATE = "2021-01-01"
END_DATE = "2025-12-31"
INITIAL_CAPITAL = 100000

# 获取交易日
trade_days = get_trade_days(START_DATE, END_DATE)
print(f"总交易日数: {len(trade_days)}")

# 结果记录
results = []
portfolio_value = INITIAL_CAPITAL
positions = {}  # {stock: {'buy_price': x, 'buy_date': d}}
trade_log = []

for i, date in enumerate(trade_days):
    date_str = date.strftime("%Y-%m-%d")
    prev_date = trade_days[i - 1].strftime("%Y-%m-%d") if i > 0 else None

    if prev_date is None:
        continue

    # 1. 获取昨日涨停股
    initial_list = get_all_securities("stock", date_str).index.tolist()
    initial_list = [
        s for s in initial_list if s[0] not in ["4", "8", "3"] and s[:2] != "68"
    ]

    # 过滤新股
    initial_list = [
        s
        for s in initial_list
        if (date - get_security_info(s).start_date.to_pydatetime().date()).days > 250
    ]

    # 获取昨日收盘数据
    df = get_price(
        initial_list,
        end_date=prev_date,
        frequency="daily",
        fields=["close", "high_limit"],
        count=1,
        panel=False,
    )
    df = df.dropna()
    hl_stocks = df[df["close"] == df["high_limit"]]["code"].tolist()

    if len(hl_stocks) == 0:
        continue

    # 2. 获取今日开盘数据
    current_data = get_current_data()

    qualified = []
    for s in hl_stocks:
        if s not in current_data:
            continue

        cd = current_data[s]
        if cd.paused or cd.is_st:
            continue

        prev_close = cd.pre_close
        if prev_close <= 0:
            continue

        high_limit = cd.high_limit
        day_open = cd.day_open

        # 假弱高开: +0.5% ~ +1.5%
        open_ratio = day_open / (high_limit / 1.1)

        if 1.005 <= open_ratio <= 1.015:
            # 市值过滤: 50-150亿
            val = get_valuation(s, end_date=date, count=1)
            if val is not None and len(val) > 0:
                cap = val["circulating_market_cap"].iloc[0]
                if 50 <= cap <= 150:
                    qualified.append(
                        {
                            "stock": s,
                            "open_price": day_open,
                            "open_ratio": open_ratio,
                            "cap": cap,
                        }
                    )

    # 3. 买入
    if len(qualified) > 0 and portfolio_value > 10000:
        cash_per_stock = portfolio_value * 0.1 / len(qualified)  # 每只股票10%仓位
        for q in qualified[:3]:  # 最多买3只
            s = q["stock"]
            buy_price = q["open_price"]
            shares = int(cash_per_stock / buy_price / 100) * 100
            if shares >= 100:
                positions[s] = {
                    "buy_price": buy_price,
                    "buy_date": date_str,
                    "shares": shares,
                    "cap": q["cap"],
                }
                portfolio_value -= shares * buy_price
                trade_log.append(
                    {
                        "date": date_str,
                        "action": "buy",
                        "stock": s,
                        "price": buy_price,
                        "shares": shares,
                    }
                )

    # 4. 卖出(持有到次日最高价卖出)
    sell_positions = []
    for s, pos in list(positions.items()):
        hold_days = (date - pd.to_datetime(pos["buy_date"]).date()).days
        if hold_days >= 1:
            # 获取次日最高价
            df_sell = get_price(
                s,
                end_date=date_str,
                frequency="daily",
                fields=["high", "close"],
                count=1,
                panel=False,
            )
            if len(df_sell) > 0:
                sell_price = min(
                    df_sell["high"].iloc[0], pos["buy_price"] * 1.1
                )  # 止盈10%
                shares = pos["shares"]
                portfolio_value += shares * sell_price
                pnl = (sell_price - pos["buy_price"]) / pos["buy_price"] * 100
                trade_log.append(
                    {
                        "date": date_str,
                        "action": "sell",
                        "stock": s,
                        "price": sell_price,
                        "shares": shares,
                        "pnl_pct": pnl,
                    }
                )
                sell_positions.append(s)

    for s in sell_positions:
        del positions[s]

    # 记录每日净值
    results.append(
        {
            "date": date_str,
            "portfolio_value": portfolio_value,
            "positions": len(positions),
        }
    )

# 统计结果
results_df = pd.DataFrame(results)
results_df["return"] = results_df["portfolio_value"].pct_change()
results_df["cum_return"] = (1 + results_df["return"]).cumprod()

# 计算指标
total_return = (portfolio_value / INITIAL_CAPITAL - 1) * 100
annual_return = (
    (portfolio_value / INITIAL_CAPITAL) ** (252 / len(trade_days)) - 1
) * 100
max_drawdown = (
    results_df["cum_return"].cummax() - results_df["cum_return"]
).max() * 100

# 胜率统计
trades = pd.DataFrame(trade_log)
sells = trades[trades["action"] == "sell"]
win_rate = (sells["pnl_pct"] > 0).sum() / len(sells) * 100 if len(sells) > 0 else 0
avg_pnl = sells["pnl_pct"].mean() if len(sells) > 0 else 0

print("=" * 50)
print("首板低开策略回测结果")
print("=" * 50)
print(f"回测区间: {START_DATE} ~ {END_DATE}")
print(f"总收益: {total_return:.2f}%")
print(f"年化收益: {annual_return:.2f}%")
print(f"最大回撤: {max_drawdown:.2f}%")
print(f"交易次数: {len(sells)}")
print(f"胜率: {win_rate:.2f}%")
print(f"平均单次收益: {avg_pnl:.2f}%")
print(f"最终资产: {portfolio_value:.2f}")
print("=" * 50)
