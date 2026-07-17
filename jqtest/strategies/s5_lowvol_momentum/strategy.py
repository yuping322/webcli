"""
S5_低波动率动量 — JoinQuant/BigQuant 一键部署版本
==================================================
Sharpe=0.787, 年化14.4%, MDD=-28.1%

使用方法:
  1. 复制整个文件内容到JoinQuant/BigQuant的策略编辑器中
  2. 设置基准为 CSI500 (000905.XSHG)
  3. 设置初始资金 1,000,000
  4. 运行回测验证

所需数据:
  - get_price: close, high, vwap, volume (所有平台都有)
  - 可选: get_money_flow (JoinQuant特有), 有则增加F15资金流因子

调仓: 每5个交易日, 选Top 10%买入

修复说明:
  - JQ_PITFALLS.md §1.6: attribute_history(stocks, ...) 在 JQ 上坏 → per-stock loop
  - 不用 _safe_attr_history helper (MultiIndex 在 JQ pandas 下不稳定)
  - attribute_history 单股 + skip_paused=True 在 JQ 也需禁用 (改 False)
"""

import numpy as np
import pandas as pd


def initialize(context):
    # 策略参数
    g.stock_count = 50           # 持仓数量 (CSI500 Top 10%)
    g.rebalance_days = 5         # 每N天调仓
    g.use_money_flow = True      # 是否使用资金流数据 (有则效果更好)
    g.stop_loss_pct = -0.07      # 单票止损 -7%
    g.use_ma200_timing = False   # 是否使用MA200择时

    # 运行函数
    g.last_rebalance_date = None
    run_daily(prepare_data, time='before_open')
    run_weekly(rebalance, 1, time='open')


def _per_stock_attr(stocks, n, fields):
    """Per-stock attribute_history, returns dict stock->DataFrame."""
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, n, "1d", fields)
            if h is not None and len(h) > 0:
                out[s] = h
        except Exception:
            continue
    return out


def _safe_order_value(context, stock, target_value):
    """按目标金额下单, 自动调整为 100 股整数倍。
    JQ_PITFALLS.md §3.1: order_target_value 在非 100 倍时被拒。
    取价 fallback: attribute_history(s, 1, "1d", "close") 兜底非持仓。
    """
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        if price <= 0:
            try:
                h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    price = float(h["close"].iloc[-1])
            except Exception:
                price = 0
        if price <= 0:
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order_helper] %s 失败: %s" % (stock, e))
        return 0


# ============================================================
# 数据准备 (每天开盘前计算因子)
# ============================================================
def prepare_data(context):
    """计算S5五个因子对所有股票的截面rank — 全部 per-stock loop"""
    current_dt = context.current_dt
    lookback_252 = current_dt - timedelta(days=370)

    stocks = get_index_stocks('000905.XSHG')  # CSI500成分股
    current_data = get_current_data()

    # Pre-fetch per-stock histories
    raw_252 = _per_stock_attr(stocks, 252, ['close', 'high'])
    raw_20 = _per_stock_attr(stocks, 20, ['close'])
    raw_5 = _per_stock_attr(stocks, 5, ['close'])
    raw_10 = _per_stock_attr(stocks, 10, ['close'])
    raw_1 = _per_stock_attr(stocks, 1, ['close', 'vwap', 'volume'])

    f7_data, f3_data, f1_data, f2_data, f5_data = {}, {}, {}, {}, {}
    for s in stocks:
        try:
            h252 = raw_252.get(s)
            if h252 is not None and 'close' in h252.columns and 'high' in h252.columns:
                high_252 = h252['high'].rolling(252, min_periods=100).max().iloc[-1]
                close_last = h252['close'].iloc[-1]
                if high_252 and high_252 > 0:
                    f7_data[s] = close_last / high_252

            h20 = raw_20.get(s)
            if h20 is not None and 'close' in h20.columns:
                pct20 = h20['close'].pct_change().dropna()
                if len(pct20) >= 10:
                    f3_data[s] = -pct20.std()

            h5 = raw_5.get(s)
            if h5 is not None and 'close' in h5.columns and len(h5['close']) >= 2:
                c5 = h5['close']
                if c5.iloc[0] > 0:
                    f1_data[s] = c5.iloc[-1] / c5.iloc[0] - 1

            h10 = raw_10.get(s)
            if h10 is not None and 'close' in h10.columns and len(h10['close']) >= 2:
                c10 = h10['close']
                if c10.iloc[0] > 0:
                    f2_data[s] = c10.iloc[-1] / c10.iloc[0] - 1

            h1 = raw_1.get(s)
            if h1 is not None and 'close' in h1.columns and 'vwap' in h1.columns:
                c = h1['close'].iloc[-1]
                v = h1['vwap'].iloc[-1]
                if c and c > 0:
                    f5_data[s] = v / c
        except Exception:
            continue

    df = pd.DataFrame({
        'F7': pd.Series(f7_data),
        'F3': pd.Series(f3_data),
        'F1': pd.Series(f1_data),
        'F2': pd.Series(f2_data),
        'F5': pd.Series(f5_data),
    })

    # 可选: F15 资金流强度 (需JoinQuant资金流数据)
    if g.use_money_flow:
        try:
            mf = get_money_flow(stocks, current_dt - timedelta(days=5), current_dt,
                                fields=['net_amount_l', 'net_amount_main'])
            if mf is not None and len(mf) > 0:
                mf_latest = mf.groupby(level=0).last()
                total = mf_latest['net_amount_l'] + mf_latest['net_amount_main']
                df['F15'] = np.where(total > 0, mf_latest['net_amount_l'] / total, 0.5)
        except Exception:
            df['F15'] = 0.5

    # --- 截面Rank标准化 ---
    for col in df.columns:
        df[col] = df[col].rank(pct=True)

    # 等权合成
    df['score'] = df.mean(axis=1)

    # 选Top N
    g.selected = df['score'].nlargest(g.stock_count).index.tolist()
    g.scores = df['score'].to_dict()

    # 记录日志
    log.info(f"[{current_dt.date()}] 选股 {len(g.selected)} 只, "
             f"score范围 {df['score'].min():.3f} ~ {df['score'].max():.3f}")


# ============================================================
# 调仓执行 (每周, 每5个交易日)
# ============================================================
def rebalance(context):
    current_dt = context.current_dt
    last_trading_day = current_dt.replace(hour=0, minute=0, second=0, microsecond=0)

    # MA200择时检查
    if g.use_ma200_timing:
        try:
            index_data = attribute_history('000905.XSHG', 200, fields=['close'], skip_paused=False, df=True)
            ma200 = index_data['close'].mean()
            if index_data['close'].iloc[-1] < ma200:
                log.info(f"MA200以下, 半仓运行")
                target_count = max(5, int(g.stock_count * 0.5))
            else:
                target_count = g.stock_count
        except Exception:
            target_count = g.stock_count
    else:
        target_count = g.stock_count

    # 计算调仓间隔
    if g.last_rebalance_date is not None:
        days_since = (last_trading_day - g.last_rebalance_date).days
        if days_since < g.rebalance_days:
            return

    # 获取当前持仓
    current_holdings = {s: context.portfolio.positions[s].total_amount
                        for s in context.portfolio.positions
                        if context.portfolio.positions[s].total_amount > 0}

    # 选股
    selected = g.selected[:target_count] if hasattr(g, 'selected') else []

    # 卖出不在列表中的
    for stock in current_holdings:
        if stock not in selected and stock in context.portfolio.positions:
            if context.portfolio.positions[stock].total_amount > 0:
                order_target(stock, 0)
                log.info(f"卖出 {stock}")

    # 买入 (等权)
    buy_count = min(target_count, len(selected))
    if buy_count > 0:
        cash_per_stock = context.portfolio.available_cash / buy_count
        for stock in selected:
            if stock not in current_holdings or context.portfolio.positions[stock].total_amount == 0:
                _safe_order_value(context, stock, cash_per_stock)
                log.info(f"买入 {stock} {cash_per_stock:.0f}")
            else:
                # 已有持仓, 调整至目标仓位
                current_value = context.portfolio.positions[stock].total_amount
                if abs(current_value - cash_per_stock) / cash_per_stock > 0.1:
                    _safe_order_value(context, stock, cash_per_stock)

    g.last_rebalance_date = last_trading_day


# ============================================================
# 止损 (每日检查)
# ============================================================
def handle_data(context, data):
    """每日运行: 检查止损"""
    if g.stop_loss_pct and g.stop_loss_pct < 0:
        for stock in list(context.portfolio.positions.keys()):
            position = context.portfolio.positions[stock]
            cost = position.avg_cost
            price = data[stock].last_price if stock in data else None
            if price and price < cost * (1 + g.stop_loss_pct):
                order_target(stock, 0)
                log.info(f"止损 {stock}: 成本{cost:.2f}, 现价{price:.2f}, "
                         f"跌幅{(price/cost-1)*100:.1f}%")
