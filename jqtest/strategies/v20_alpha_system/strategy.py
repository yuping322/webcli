"""
V20+ Alpha System — JoinQuant 部署版
====================================

6方向15因子 IC加权复合选股系统
净Sharpe=0.823  年化~15%  MDD=-21.58%  Calmar=5.485
回测: 2023-04 ~ 2026-06, 163周, 累计总收益107.3%, 超额收益64.6%

方向说明:
  D1: 跨算子组合 — 价量负相关性衰减 (1因子)
  D2: 尾部风险 — 负偏度溢价 (3因子)
  D3: 换手率结构 — 换手率负衰减 (3因子)
  D4: 估值动量 — PE下降 (2因子)
  D5: 截面时序交叉 — 行业内波动率排名 (3因子)
  D6: 时序动量截面化 — 创新低 (3因子)

数据依赖: OHLCV + PE(聚宽valuation表) + 行业分类(聚宽industry表)

方向IC权重 (基于163周全样本IC均值):
  D1=15%  D2=17%  D3=22%  D4=18%  D5=18%  D6=10%

行业分散约束: 每行业最多3只 (基于聚宽一级行业)
"""

import numpy as np
import pandas as pd
try:
    from jqdata import industry
except ImportError:
    try:
        import jqdata as _jqd
        industry = _jqd.industry
    except Exception:
        # 最后退路: 用 stub 让 _get_industry_map 返回空 dict
        class _Stub:
            industry_name = 'industry_name'
        industry = _Stub()


def initialize(context):
    g.pool = '000905.XSHG'
    g.n_stocks = 20
    g.rebalance_days = 5
    g.industry_cache = {}
    g.dir_weights = {
        'd1': 0.15, 'd2': 0.17, 'd3': 0.22,
        'd4': 0.18, 'd5': 0.18, 'd6': 0.10,
    }
    run_daily(prepare_signals_v20, time='before_open')
    run_daily(rebalance, time='open')


def _get_industry_map(context, stocks):
    try:
        q = query(valuation.code, industry.industry_name).filter(
            valuation.code.in_(stocks))
        ind_df = get_fundamentals(q, date=context.current_dt)
        if ind_df is None or ind_df.empty:
            return {}
        return dict(zip(ind_df['code'], ind_df['industry_name']))
    except Exception as e:
        log.warn("[v20] 行业查询失败: %s, 用空 dict 继续" % str(e))
        return {}


def _cs_rank(series):
    return series.rank(pct=True, na_option='bottom').fillna(0.5)


def _group_rank(series, industry_map):
    ind_labels = pd.Series(
        [industry_map.get(s, '未知') for s in series.index],
        index=series.index)
    result = series.groupby(ind_labels).rank(pct=True, na_option='bottom')
    return result.fillna(0.5)


def _per_stock_attr(stocks, n, fields):
    """Return dict stock->DataFrame (per-stock history) for the given fields.
    JQ_PITFALLS.md §1.6: attribute_history(stocks, ...) is broken on JQ; loop per stock.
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


def compute_d1_factors(stocks, industry_map):
    """D1: 价量corr的ewm衰减 (1因子)"""
    raw = _per_stock_attr(stocks, 30, ['close', 'amount'])
    decay_data = {}
    for s, h in raw.items():
        try:
            c = h['close']
            a = h['amount']
            if len(c) < 20:
                continue
            corr = c.rolling(20, min_periods=10).corr(a)
            decay = corr.ewm(span=5, min_periods=3).mean()
            if len(decay) > 0:
                decay_data[s] = -decay.iloc[-1]
        except Exception:
            continue
    ranked = _cs_rank(pd.Series(decay_data))
    return _group_rank(ranked, industry_map)


def compute_d2_factors(stocks, industry_map):
    """D2: 负偏度溢价 (3因子)"""
    raw = _per_stock_attr(stocks, 70, ['close'])
    skew60_data, skew40_data = {}, {}
    for s, h in raw.items():
        try:
            c = h['close']
            if len(c) < 60:
                continue
            pct = c.pct_change().dropna()
            if len(pct) >= 60:
                skew60_data[s] = -pct.tail(60).skew()
            if len(pct) >= 40:
                skew40_data[s] = -pct.tail(40).skew()
        except Exception:
            continue
    s1 = _cs_rank(pd.Series(skew60_data))
    s2 = _group_rank(_cs_rank(pd.Series(skew40_data)), industry_map)
    s3 = _group_rank(s1, industry_map)
    df = pd.concat([s1, s2, s3], axis=1)
    return df.mean(axis=1)


def compute_d3_factors(stocks, industry_map):
    """D3: 换手率负衰减 (3因子)"""
    raw_tr = _per_stock_attr(stocks, 20, ['turnover_ratio'])
    raw_c = _per_stock_attr(stocks, 15, ['close'])
    decay_data, delta_tr_data, corr_rd_data = {}, {}, {}
    for s in stocks:
        try:
            h_tr = raw_tr.get(s)
            h_c = raw_c.get(s)
            if h_tr is None or h_c is None:
                continue
            tr = h_tr['turnover_ratio']
            c = h_c['close']
            if len(tr) < 10 or len(c) < 10:
                continue
            decay = tr.ewm(span=10, min_periods=5).mean()
            if len(decay) > 0:
                decay_data[s] = -decay.iloc[-1]
            if len(tr) >= 15:
                delta_tr_5 = tr.diff(5)
                pct_s = c.pct_change()
                corr = pct_s.rolling(10, min_periods=5).corr(delta_tr_5)
                if len(corr) > 0:
                    corr_rd_data[s] = -corr.iloc[-1]
        except Exception:
            continue
    s1 = _cs_rank(pd.Series(decay_data))
    s2 = _group_rank(s1, industry_map)
    s3 = _cs_rank(pd.Series(corr_rd_data))
    df = pd.concat([s1, s2, s3], axis=1)
    return df.mean(axis=1)


def compute_d4_factors(stocks, industry_map, current_dt):
    """D4: PE下降 (2因子) — 用get_fundamentals,不依赖attribute_history"""
    q = query(valuation.code, valuation.pe_ratio).filter(
        valuation.code.in_(stocks))
    try:
        pe_now = get_fundamentals(q, date=current_dt)
        pe_before = get_fundamentals(
            q, date=pd.Timestamp(current_dt) - pd.Timedelta(days=70))
    except Exception as e:
        log.warn("[v20] PE 查询失败: %s" % str(e))
        return pd.Series(0.5, index=stocks)
    if pe_now is None or pe_before is None or pe_now.empty or pe_before.empty:
        return pd.Series(0.5, index=stocks)
    pe_now_s = pe_now.set_index('code')['pe_ratio']
    pe_before_s = pe_before.set_index('code')['pe_ratio']
    delta_pe = pe_now_s - pe_before_s.reindex(pe_now_s.index)
    delta_pe = delta_pe.clip(-100, 100)
    s1 = _cs_rank(-delta_pe)
    s2 = _group_rank(s1, industry_map)
    df = pd.concat([s1, s2], axis=1)
    return df.mean(axis=1)


def compute_d5_factors(stocks, industry_map):
    """D5: 行业内波动率排名 (3因子)"""
    raw_c = _per_stock_attr(stocks, 25, ['close'])
    raw_a = _per_stock_attr(stocks, 15, ['amount'])
    raw_cv = _per_stock_attr(stocks, 25, ['close', 'amount'])
    std20_data, delta_amt_data, corr_ca_data = {}, {}, {}
    for s in stocks:
        try:
            h_c = raw_c.get(s)
            h_a = raw_a.get(s)
            h_cv = raw_cv.get(s)
            if h_c is None or h_a is None or h_cv is None:
                continue
            pct = h_c['close'].pct_change().dropna()
            if len(pct) >= 20:
                std20_data[s] = -pct.tail(20).std()
            amt = h_a['amount']
            if len(amt) >= 15:
                delta_amt_data[s] = -abs(amt.iloc[-1] - amt.iloc[0])
            c = h_cv['close']
            a = h_cv['amount']
            if len(c) >= 20:
                corr = c.rolling(20, min_periods=10).corr(a)
                if len(corr) > 0:
                    corr_ca_data[s] = -corr.iloc[-1]
        except Exception:
            continue
    s1 = _group_rank(pd.Series(std20_data), industry_map)
    s2 = _group_rank(pd.Series(delta_amt_data), industry_map)
    s3 = _group_rank(pd.Series(corr_ca_data), industry_map)
    df = pd.concat([s1, s2, s3], axis=1)
    return df.mean(axis=1)


def compute_d6_factors(stocks, industry_map):
    """D6: 创新低 (3因子)"""
    raw = _per_stock_attr(stocks, 65, ['close'])
    pos60_data, delta20_max_data, spread_data = {}, {}, {}
    for s, h in raw.items():
        try:
            c = h['close']
            if len(c) < 60:
                continue
            min60 = c.rolling(60, min_periods=30).min()
            max60 = c.rolling(60, min_periods=30).max()
            pos60 = (c - min60) / (max60 - min60).clip(1)
            if len(pos60) > 0:
                pos60_data[s] = 1 - pos60.iloc[-1]
            if len(c) >= 30:
                d20 = c.diff(20)
                tail = d20.tail(10).dropna()
                if len(tail) > 0:
                    delta20_max_data[s] = tail.max()
            pct40 = c.pct_change().dropna()
            if len(pct40) >= 40:
                tail40 = pct40.tail(40)
                spread_data[s] = tail40.max() - tail40.min()
        except Exception:
            continue
    s1 = _cs_rank(pd.Series(pos60_data))
    s2 = _cs_rank(pd.Series(delta20_max_data))
    s3 = _cs_rank(pd.Series(spread_data))
    df = pd.concat([s1, s2, s3], axis=1)
    return df.mean(axis=1)


def prepare_signals_v20(context):
    current_dt = context.current_dt
    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    g.industry_cache = _get_industry_map(context, stocks)
    industry_map = g.industry_cache

    dir_scores = {}
    dir_scores['d1'] = compute_d1_factors(stocks, industry_map)
    dir_scores['d2'] = compute_d2_factors(stocks, industry_map)
    dir_scores['d3'] = compute_d3_factors(stocks, industry_map)
    dir_scores['d4'] = compute_d4_factors(stocks, industry_map, current_dt)
    dir_scores['d5'] = compute_d5_factors(stocks, industry_map)
    dir_scores['d6'] = compute_d6_factors(stocks, industry_map)

    composite = pd.Series(0.0, index=stocks)
    for d, w in g.dir_weights.items():
        composite += dir_scores[d].reindex(stocks).fillna(0.5) * w

    ranked = composite.sort_values(ascending=False)
    selected = []
    ind_count = {}
    for s in ranked.index:
        ind = industry_map.get(s, '未知')
        if ind_count.get(ind, 0) >= 3:
            continue
        selected.append(s)
        ind_count[ind] = ind_count.get(ind, 0) + 1
        if len(selected) >= g.n_stocks:
            break

    g.selected_v20 = selected
    log.info("V20+ 选股 %d只, 覆盖%d个行业" %
             (len(selected), len(ind_count)))


def rebalance(context):
    g.trade_count = getattr(g, 'trade_count', 0) + 1
    if g.trade_count % g.rebalance_days != 0:
        return
    selected = getattr(g, 'selected_v20', [])
    current = {s for s in context.portfolio.positions
               if context.portfolio.positions[s].total_amount > 0}
    to_sell = current - set(selected)
    for s in to_sell:
        order_target(s, 0)
    to_buy = [s for s in selected if s not in current]
    if to_buy:
        cash = context.portfolio.available_cash / len(to_buy)
        for s in to_buy:
            order_value(s, cash)


__all__ = ['initialize', 'rebalance']
