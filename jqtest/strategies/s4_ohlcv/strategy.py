"""
S4_最优OHLCV — JoinQuant/BigQuant 纯量价版本
===========================================
Sharpe=0.522, 年化8.5%, MDD=-29.1%

不需要任何付费数据! 仅需价量(任何平台都有)
适合作为S5之前的基线验证

因子: 52周新高 + AntiBeta + VWAP偏离 + 60日低波动 + 20日低波动

修复说明:
  - JQ_PITFALLS.md §1.6: attribute_history(stocks, ...) 在 JQ 上坏 → per-stock loop
  - 不用 _safe_attr_history helper (MultiIndex 在 JQ pandas 下不稳定)
"""

import numpy as np
import pandas as pd


def initialize(context):
    g.stock_count = 50
    g.rebalance_days = 5
    run_daily(prepare_data_s4, time='before_open')
    run_monthly(rebalance, 1, time='open')


def _per_stock_attr(stocks, n, fields):
    """Per-stock attribute_history, returns dict stock->DataFrame.
    JQ_PITFALLS.md §1.6: attribute_history(stocks, ...) 在 JQ 平台已坏。
    """
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, n, "1d", fields)
            if h is not None and len(h) > 0:
                out[s] = h
        except Exception:
            continue
    return out


def prepare_data_s4(context):
    """S4: 纯OHLCV 5因子 — 全部 per-stock loop"""
    stocks = get_index_stocks('000905.XSHG')

    # Pre-fetch per-stock histories (一次取够, 多个因子共享)
    raw_252 = _per_stock_attr(stocks, 252, ['close', 'high'])
    raw_60 = _per_stock_attr(stocks, 60, ['close'])
    raw_1 = _per_stock_attr(stocks, 1, ['close', 'vwap'])
    raw_20 = _per_stock_attr(stocks, 20, ['close'])

    # ---- 算 market_pct (60日) 供 AntiBeta 用 ----
    pct_dict = {}
    for s, h in raw_60.items():
        try:
            pct_dict[s] = h['close'].pct_change()
        except Exception:
            continue
    if not pct_dict:
        return
    pct_df = pd.DataFrame(pct_dict)
    market_ret = pct_df.mean(axis=1)

    # ---- 算各因子 ----
    f_52w, anti_beta, vwap_ratio, lowvol_60, lowvol_20 = {}, {}, {}, {}, {}
    for s in stocks:
        try:
            h252 = raw_252.get(s)
            if h252 is not None and 'close' in h252.columns and 'high' in h252.columns:
                high_252 = h252['high'].rolling(252, min_periods=100).max().iloc[-1]
                close_last = h252['close'].iloc[-1]
                if high_252 and high_252 > 0:
                    f_52w[s] = close_last / high_252

            h60 = raw_60.get(s)
            if h60 is not None and s in pct_df.columns:
                stock_pct = pct_df[s]
                if len(stock_pct.dropna()) >= 30:
                    corr = stock_pct.corr(market_ret)
                    if not np.isnan(corr):
                        anti_beta[s] = -corr

            h1 = raw_1.get(s)
            if h1 is not None and 'close' in h1.columns and 'vwap' in h1.columns:
                c = h1['close'].iloc[-1]
                v = h1['vwap'].iloc[-1]
                if c and c > 0:
                    vwap_ratio[s] = v / c

            if s in pct_df.columns:
                v60 = pct_df[s].std()
                if not np.isnan(v60):
                    lowvol_60[s] = -v60

            h20 = raw_20.get(s)
            if h20 is not None and 'close' in h20.columns:
                pct20 = h20['close'].pct_change().dropna()
                if len(pct20) >= 10:
                    lowvol_20[s] = -pct20.std()
        except Exception:
            continue

    df = pd.DataFrame({
        'f_52w': pd.Series(f_52w),
        'anti_beta': pd.Series(anti_beta),
        'vwap_ratio': pd.Series(vwap_ratio),
        'lowvol_60': pd.Series(lowvol_60),
        'lowvol_20': pd.Series(lowvol_20),
    })

    # 标准化合成
    for col in df.columns:
        df[col] = df[col].rank(pct=True)
    df['score'] = df.mean(axis=1)

    g.selected_s4 = df['score'].nlargest(g.stock_count).index.tolist()
    log.info("S4 选股 %d 只" % len(g.selected_s4))


def rebalance(context) -> None:
    """同S5的调仓函数, 使用g.selected_s4"""
    selected = getattr(g, 'selected_s4', [])
    current = {s for s in context.portfolio.positions
               if context.portfolio.positions[s].total_amount > 0}
    to_sell = current - set(selected)
    to_buy = [s for s in selected if s not in current]

    for s in to_sell:
        order_target(s, 0)
    if to_buy:
        cash = context.portfolio.available_cash / len(to_buy)
        for s in to_buy:
            order_value(s, cash)
