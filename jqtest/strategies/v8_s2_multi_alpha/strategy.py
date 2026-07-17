from datetime import timedelta
"""
V8_best_多源Alpha / S2_多源Alpha — JoinQuant 部署版
===================================================

全项目最高Sharpe策略 (S=1.954 / test S=0.836)
4因子IC加权复合: pb_inv(30%) + turnover_reverse(25%) + high_pct_52w(25%) + net_inflow_20(20%)

因子含义:
  - pb_inv: 低市净率(估值保护)
  - turnover_reverse: 低换手率(信息不对称溢价)
  - high_pct_52w: 52周新高(趋势动量)
  - net_inflow_20: 20日净资金流(主力追踪)

数据依赖: OHLCV + 资金流(聚宽需勾选)
"""

import numpy as np
import pandas as pd


def initialize(context):
    g.pool = '000905.XSHG'       # CSI500
    g.top_pct = 0.10             # Top 10%
    g.n_stocks = 50
    g.rebalance_days = 5
    run_daily(prepare_signals, time='before_open')
    run_daily(rebalance, time='open')


def prepare_signals(context):
    """V8/S2多源Alpha: 4因子IC加权"""
    current_dt = context.current_dt
    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    df = pd.DataFrame(index=stocks)

    # ─── 因子1: pb_inv (低市净率) 权重30% ───
    pb = get_fundamentals(
        query(valuation.pb_ratio).filter(valuation.code.in_(stocks)),
        date=current_dt
    )
    if pb is not None and len(pb) > 0 and 'pb_ratio' in pb.columns:
        pb_inv = 1.0 / pb['pb_ratio'].clip(lower=0.1).replace(np.inf, np.nan)
        df['pb_inv'] = pb_inv
    else:
        df['pb_inv'] = 0.5

    # ─── 因子2: turnover_reverse (低换手率) 权重25% ───
    # inline per-stock loop (JQ_PITFALLS.md §1.6)
    v_data = {}
    for s in stocks:
        try:
            h = attribute_history(s, 20, "1d", ['turnover_ratio'])
            if h is not None and len(h) > 0 and 'turnover_ratio' in h.columns:
                v_data[s] = h['turnover_ratio'].mean()
        except Exception:
            continue
    df['turnover_reverse'] = -pd.Series(v_data)

    # ─── 因子3: high_pct_52w (52周新高) 权重25% ───
    h_data = {}
    for s in stocks:
        try:
            h = attribute_history(s, 252, "1d", ['close', 'high'])
            if h is not None and len(h) > 0 and 'close' in h.columns and 'high' in h.columns:
                close_last = h['close'].iloc[-1]
                high_252 = h['high'].rolling(252, min_periods=100).max().iloc[-1]
                if high_252 and high_252 > 0:
                    h_data[s] = close_last / high_252
        except Exception:
            continue
    df['high_pct_52w'] = pd.Series(h_data)

    # ─── 因子4: net_inflow_20 (20日净资金流) 权重20% — 必须用 get_money_flow ───
    mf_data = {}
    try:
        mf_all = get_money_flow(stocks, end_date=current_dt - timedelta(days=1), count=20,
                                fields=['net_amount_l', 'net_amount_main'])
        if mf_all is not None and len(mf_all) > 0:
            if isinstance(mf_all.index, pd.MultiIndex):
                # (code, date) — 取每个 code 的合计
                for s in stocks:
                    try:
                        sub = mf_all[mf_all.index.get_level_values(0) == s]
                        if len(sub) == 0:
                            continue
                        buy = sub['net_amount_l'].sum()
                        sell = sub['net_amount_main'].abs().sum()
                        denom = buy + sell
                        mf_data[s] = (buy - sell) / denom if denom > 0 else 0
                    except Exception:
                        continue
    except Exception:
        pass
    df['net_inflow_20'] = pd.Series(mf_data)

    # ─── 截面标准化 + IC加权合成 ───
    for col in df.columns:
        df[col] = df[col].rank(pct=True).fillna(0.5)

    weights = {'pb_inv': 0.30, 'turnover_reverse': 0.25,
               'high_pct_52w': 0.25, 'net_inflow_20': 0.20}
    df['score'] = sum(df[col] * w for col, w in weights.items())

    g.selected = df['score'].nlargest(g.n_stocks).index.tolist()
    log.info("v8_s2 选股 %d 只" % len(g.selected))


def rebalance(context):
    g.trade_count = getattr(g, 'trade_count', 0) + 1
    if g.trade_count % g.rebalance_days != 0:
        return
    selected = getattr(g, 'selected', [])
    current = {s for s in context.portfolio.positions
               if context.portfolio.positions[s].total_amount > 0}
    for s in current - set(selected):
        order_target(s, 0)
    to_buy = [s for s in selected if s not in current]
    if to_buy:
        cash = context.portfolio.available_cash / len(to_buy)
        for s in to_buy:
            _safe_order_value(context, s, cash)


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


__all__ = ['initialize', 'rebalance']
