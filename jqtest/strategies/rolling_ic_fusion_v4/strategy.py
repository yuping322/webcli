from datetime import timedelta
"""
滚动IC因子融合策略v4最佳版(固定权重简化版) — JoinQuant部署版
=========================================================================

F7(52周新高)+F15(资金流)+F3(20日低波动) 三因子融合
3个独立信号家族(彼此r<0.07)

注意: 本版本使用v4-best长期平均IC权重(F3=53%, F7=29%, F15=18%)作为固定权重简化版。
      v4-best完整版(滚动IC动态加权)回测Sharpe=0.760, 固定权重版保留了三因子融合alpha。

数据依赖:
  - 资金流 (net_amount_l, net_amount_main)
  - OHLCV日线
"""

import numpy as np

def _to_stock_code(c):
    """int -> str code like '000108.XSHE'"""
    try:
        s = str(int(c)).zfill(6)
        if s.startswith(('60', '68', '90')):
            return s + '.XSHG'
        return s + '.XSHE'
    except Exception:
        return c


try:
    from jqdata import get_money_flow
except ImportError:
    pass


def initialize(context):
    g.pool = '000905.XSHG'       # CSI500
    g.top_pct = 0.10
    g.n_stocks = 50
    g.holding_days = 5

    # 三因子固定权重 (基于v4-best长期平均IC权重)
    g.factor_weights = {'F3': 0.53, 'F7': 0.29, 'F15': 0.18}

    run_daily(select_stocks, time='open')


def select_stocks(context):
    current_dt = context.current_dt
    log.info("RollingIC_v4 — 运行中: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    df = get_price(stocks, end_date=current_dt - timedelta(days=1), frequency='daily',
                   fields=['close', 'high'],
                   skip_paused=False, fq='pre', count=260)

    # === 计算三因子 ===

    # F7: 52周新高
    high_252 = df['high'].rolling(252, min_periods=100).max()
    f7_raw = df['close'] / high_252

    # F15: 资金流强度 (大单净流入占比) — 需用 get_money_flow, 不能用 get_price
    mf = get_money_flow(stocks, end_date=current_dt - timedelta(days=1), count=25,
                        fields=['net_amount_l', 'net_amount_main'])
    if mf is None or len(mf) == 0:
        f15_raw = pd.Series(0.5, index=stocks)
    else:
        total_mf = mf['net_amount_l'].abs() + mf['net_amount_main'].abs()
        f15_raw = (mf['net_amount_l'] / total_mf.clip(1)).fillna(0.5)
        # 按 date 取最后一天截面 (保留为 Series)
        if isinstance(f15_raw.index, pd.MultiIndex):
            last_date = f15_raw.index.get_level_values(0).max()
            f15_raw = f15_raw.xs(last_date, level=0)
        if not isinstance(f15_raw, pd.Series):
            f15_raw = pd.Series(f15_raw)
        # 索引归一化: int -> str (e.g. 10883 -> '000108.XSHE')
        try:
            f15_raw.index = [_to_stock_code(c) for c in f15_raw.index]
        except Exception:
            pass
        f15_raw = f15_raw.reindex(stocks).fillna(0.5)

    # F3: 20日低波动 (方向=负, 低波动越好)
    pct_chg = df['close'].pct_change()
    vol_20 = pct_chg.rolling(20, min_periods=10).std()
    f3_raw = -vol_20  # 低波动→高值

    # === 最新截面排名 — 取最后一天 + 索引归一化 ===
    def _last_day(s):
        if isinstance(s.index, pd.MultiIndex):
            last = s.index.get_level_values(0).max()
            return s.xs(last, level=0)
        return s.iloc[-1] if hasattr(s, 'iloc') else s
    def _norm_idx(idx):
        try:
            return pd.Index([normalize_code(str(int(c))) for c in idx])
        except Exception:
            return idx
    # f7/f3 是 price MultiIndex (date, stock) — 取最后一天截面
    f7 = _last_day(f7_raw).fillna(0).rank(pct=True)
    f3 = _last_day(f3_raw).fillna(0).rank(pct=True)
    # f15_raw 已经是按 stocks 对齐的 Series — 不再 _last_day
    if not isinstance(f15_raw, pd.Series):
        f15_raw = pd.Series(f15_raw, index=stocks)
    f15_raw = f15_raw.fillna(0.5)
    # 索引归一化
    for s in (f7, f3):
        try:
            s.index = _norm_idx(s.index)
        except Exception:
            pass
    f7 = f7.reindex(stocks).fillna(0.5)
    f3 = f3.reindex(stocks).fillna(0.5)
    f15 = f15_raw.reindex(stocks).fillna(0.5).rank(pct=True) if not hasattr(f15_raw, 'rank') else f15_raw.rank(pct=True)

    # === 加权融合 (固定权重, 基于v4-best长期平均IC权重) ===
    w = g.factor_weights
    score = (f7 * w['F7'] + f15 * w['F15'] + f3 * w['F3'])

    signal = score.rank(pct=True)
    buy_signal = signal[signal > 1 - g.top_pct]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:g.n_stocks]

    log.info("IC融合: F7=%.2f F15=%.2f F3=%.2f | 买入%d只" %
             (f7.mean(), f15.mean(), f3.mean(), len(buy_stocks)))

    # 调仓
    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            order_target(stock, 0)

    capital_per_stock = context.portfolio.available_cash / max(len(buy_stocks), 1)
    for stock in buy_stocks:
        _safe_order_value(stock, capital_per_stock, context)

def _safe_order_value(stock, target_value, ctx):
    """order_target_value with 100-share rounding fix for JQ platform."""
    price = getattr(get_current_data().get(stock), 'last_price', None)
    if price is None or price <= 0:
        try:
            h = attribute_history(stock, 1, '1d', ['close'], skip_paused=True)
            if h is not None and len(h) > 0:
                price = float(h['close'].iloc[-1])
        except:
            pass
    if price is None or price <= 0:
        return
    
    shares = int(target_value / price / 100) * 100
    if shares < 100:
        order_target(stock, 0)  # cannot afford even 100 shares
        return
    try:
        current = ctx.portfolio.positions[stock].total_amount
        diff = shares - current
        if diff >= 100 or diff <= -100:
            order(stock, diff)
    except:
        if shares >= 100:
            order(stock, shares)
