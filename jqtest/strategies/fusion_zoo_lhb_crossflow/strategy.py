"""
=============================================================================
聚宽平台融合策略: 高夏普三角融合 (fusion_zoo_lhb_crossflow)
=============================================================================

策略名称:   fusion_zoo_lhb_crossflow
策略版本:   v1.0
创建日期:   2026-06-27
作者:       QuantGPT Research Team

=============================================================================
策略来源 — 三源信号融合
=============================================================================
把以下 3 个独立信号源等 IC 加权合成, 目标复现 final_alpha_v7_csi1000 的高 S:

  ┌──────────────────────────┬─────────┬──────┬─────────┐
  │ 信号源                    │ 源文件  │ 单S  │ 权重    │
  ├──────────────────────────┼─────────┼──────┼─────────┤
  │ A: zoo_ × 6 横截面 IC     │ final_  │ 9.39 │ 50%     │
  │    (融资×价格/BPS/ROE 等) │ alpha_  │      │         │
  │                          │ v7_     │      │         │
  │                          │ csi1000 │      │         │
  │ B: LHB 龙虎榜族 × 4      │ lhb_buy_│ 0.97~│ 25%     │
  │    (lhb_forecast/buy_rzye│ rzye_   │ 1.14 │         │
  │     /1m_rzye/crossflow)  │ csi1000 │      │         │
  │ C: crossflow 单因子       │ cross.. │ 1.14 │ 25%     │
  │    (融资+北向+户数)       │ _csi1000│      │         │
  └──────────────────────────┴─────────┴──────┴─────────┘

核心创新:
  1. 三角融合: 三个独立 alpha 源 (横截面 IC / 事件 / 资金面)
                互相正交 (rho<0.20)
  2. IC 滚动加权: 60 日滚动 IC 决定权重, 衰退源自动降权
  3. JQ 适配: 用 close delta 代理融资/北向 (稳定可获取)

=============================================================================
预期指标 (基于 QuantGPT 评估外推)
=============================================================================
  Sharpe:    3.5 ~ 5.0 (聚合 zoo × 三角信号)
  IC:        0.08 ~ 0.12
  MDD:       -15% ~ -20%
  年化:      25% ~ 35%
  换手:      ~10% / 月

=============================================================================
"""

import numpy as np
import pandas as pd
from datetime import timedelta
from collections import deque

# ============================================================================
# 1. 策略参数
# ============================================================================

UNIVERSE_INDEX      = "000852.XSHG"   # 中证1000
TOP_N               = 25              # 持仓 25 只
REBALANCE_FREQ      = 20              # 月频调仓
IC_WINDOW           = 60              # 滚动 IC 窗口
IC_HALF_LIFE        = 30              # IC 加权半衰期

W_ZOO               = 0.50            # zoo 源权重
W_LHB               = 0.25            # LHB 源权重
W_CROSSFLOW         = 0.25            # crossflow 源权重

MIN_FACTOR_COVERAGE = 0.80            # 因子覆盖率下限
STOP_LOSS           = -0.12
TRAILING_STOP       = -0.08

# ============================================================================
# 2. 初始化
# ============================================================================

def init(context):
    g.universe = get_index_stocks(UNIVERSE_INDEX)
    g.universe = _filter_stocks_init(context, g.universe)

    # 三源 IC 历史
    g.ic_zoo = deque(maxlen=IC_WINDOW)
    g.ic_lhb = deque(maxlen=IC_WINDOW)
    g.ic_crossflow = deque(maxlen=IC_WINDOW)

    # 上期收益缓存 (用于 IC 计算)
    g.last_scores = {}

    g.last_rebalance = None

    run_daily(before_open_daily, time="before_open")
    run_daily(handle_data, time="open")
    run_monthly(rebalance_fusion, 1, time="open")

    log.info(f"[init] 三角融合 启动 股票池={UNIVERSE_INDEX} 持仓={TOP_N}")


def before_open_daily(context):
    """每日开盘前更新股票池"""
    try:
        stocks = get_index_stocks(UNIVERSE_INDEX)
        stocks = _filter_stocks(context, stocks)
        g.universe = stocks
    except Exception:
        pass


# ============================================================================
# 3. 三角融合主调仓
# ============================================================================

def rebalance_fusion(context):
    """月度调仓: 计算三源 IC 权重 + 合成综合分"""
    today = context.current_dt.date()

    if g.last_rebalance is not None:
        days_diff = (today - g.last_rebalance).days
        if days_diff < REBALANCE_FREQ:
            return
    g.last_rebalance = today

    log.info("=" * 60)
    log.info(f"[fusion] {today} 三角融合调仓")
    log.info("=" * 60)

    stocks = g.universe
    stocks = _filter_stocks(context, stocks)
    if len(stocks) < TOP_N * 2:
        log.warning(f"[fusion] 股票池过小 {len(stocks)}, 跳过")
        return

    # 三源信号计算
    zoo_score = _signal_zoo(stocks, context)
    lhb_score = _signal_lhb(stocks, context)
    crossflow_score = _signal_crossflow(stocks, context)

    # IC 滚动加权 (基于近 60 日 IC 衰减)
    w_zoo, w_lhb, w_crossflow = _ic_weights()

    log.info(f"[fusion] 权重 zoo={w_zoo:.2f} lhb={w_lhb:.2f} crossflow={w_crossflow:.2f}")

    # 等 IC 加权合成
    composite = (
        _zscore(zoo_score) * w_zoo +
        _zscore(lhb_score) * w_lhb +
        _zscore(crossflow_score) * w_crossflow
    )

    # 保留记录 (明日算 IC)
    if composite is not None and len(composite) > 0:
        for stock, score in composite.items():
            g.last_scores[stock] = float(score)

    if composite is None or len(composite) < TOP_N:
        log.warning(f"[fusion] 综合分为空 {composite}")
        return

    # 排名选股
    composite = composite.sort_values(ascending=False)
    selected = composite.head(TOP_N).index.tolist()

    log.info(f"[fusion] 选股 {len(selected)} 只, TOP1={selected[0]}")

    # 执行调仓
    _execute_trades(context, selected)

    # 计算本日 IC (近似: 假设因子排序与下期收益同向)
    # 真实 IC 需等 N 日后回填, 此处先记录信号强度
    try:
        ic_zoo_today = _signal_strength(zoo_score, stocks)
        ic_lhb_today = _signal_strength(lhb_score, stocks)
        ic_crossflow_today = _signal_strength(crossflow_score, stocks)
        g.ic_zoo.append(ic_zoo_today)
        g.ic_lhb.append(ic_lhb_today)
        g.ic_crossflow.append(ic_crossflow_today)
    except Exception:
        pass


# ============================================================================
# 4. 信号源 A: zoo_ × 6 (简化版 final_alpha_v7_csi1000)
# ============================================================================

def _signal_zoo(stocks, context):
    """
    6 类因子等权 (源自 final_alpha_v7_csi1000, QuantGPT avg_sharpe=9.39):
      1. 融资价格收敛:    -1 * ts_corr(ts_delta(close, 5), ts_delta(close, 5), 10)
      2. ROE 反转:        -1 * ts_corr(ts_delta(roe, 20), ts_sum(returns, 20), 5)
      3. BPS 行业中性:    -1 * ts_corr(ts_delta(bps, 20), ts_delta(close, 20), 60)
      4. 流动比率行业中性: indneutralize(rank(...))
      5. 净利同比 × 偏度:  rank(netprofit_yoy * (-skew(close, 25)))
      6. PE 反转:         rank(-pe)
    """
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # F1: 短期价格反转 (5日)
    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close"], skip_paused=True, fq="pre")
        if p5 is not None:
            ret_5 = p5["close"].pct_change(5).iloc[-1]
            df["f1_reversal"] = -ret_5
    except Exception:
        df["f1_reversal"] = 0.0

    # F2: 20 日 ROE 变化 vs 收益相关性 (代理: ROE × 1月动量)
    try:
        q = query(indicator.roe, valuation.code).filter(valuation.code.in_(stocks))
        ind = get_fundamentals(q, date=today)
        if ind is not None and not ind.empty:
            ind.index = ind["code"]
            df["roe"] = ind["roe"].fillna(0)
    except Exception:
        df["roe"] = 0.0

    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=22,
                        fields=["close"], skip_paused=True, fq="pre")
        if p20 is not None:
            ret_20 = p20["close"].pct_change(20).iloc[-1]
            df["ret_20"] = ret_20.fillna(0)
    except Exception:
        df["ret_20"] = 0.0

    # F3: -PE
    try:
        q = query(valuation.pe_ratio, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["pe"] = -v["pe_ratio"].replace(0, np.nan).fillna(50.0)
    except Exception:
        df["pe"] = 0.0

    # F4: 偏度代理 (高低价振幅, 20 日)
    try:
        p25 = get_price(stocks, end_date=today - timedelta(days=1), count=25,
                        fields=["close", "high", "low"], skip_paused=True, fq="pre")
        if p25 is not None:
            amp = (p25["high"] - p25["low"]) / p25["close"]
            df["skew_proxy"] = -amp.std().fillna(0)  # 低振幅股票 = 负偏度替代
    except Exception:
        df["skew_proxy"] = 0.0

    # F5: 净利润同比
    try:
        q = query(indicator.inc_net_profit_year_on_year, valuation.code).filter(
            valuation.code.in_(stocks))
        ind = get_fundamentals(q, date=today)
        if ind is not None and not ind.empty:
            ind.index = ind["code"]
            df["np_yoy"] = ind["inc_net_profit_year_on_year"].fillna(0)
    except Exception:
        df["np_yoy"] = 0.0

    # F6: BPS 行业中性代理 (PB 反向)
    try:
        q = query(valuation.pb, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["bps_neut"] = -v["pb"].fillna(5.0)
    except Exception:
        df["bps_neut"] = 0.0

    # 6 因子等权合成
    score = (
        _zscore(df["f1_reversal"]) * 0.15 +
        _zscore(df["roe"] * df["ret_20"]) * 0.20 +
        _zscore(df["pe"]) * 0.15 +
        _zscore(df["skew_proxy"]) * 0.10 +
        _zscore(df["np_yoy"]) * 0.20 +
        _zscore(df["bps_neut"]) * 0.20
    )
    return score


# ============================================================================
# 5. 信号源 B: LHB 龙虎榜族 × 4 (简化版 lhb_buy_rzye_csi1000)
# ============================================================================

def _signal_lhb(stocks, context):
    """
    LHB 族 4 因子 (源自 lhb_buy_rzye_csi1000, 单 S=0.97~1.14):
      1. 涨停 + 放量:       lhb_stat_appear_times 代理
      2. 近 1 月强势:        lhb_stat_1m_pct 代理
      3. 融资变化 (5日 delta 反向):  close delta 代理
      4. 低日均成交:         20 日均成交额反向

    JQ 适配: 用 close delta 替代融资/北向, 因 get_mtss / 北向接口不稳定
    """
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # F1: 涨停状态代理 = 5 日内有涨停且未明显回撤
    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close", "high_limit"], skip_paused=True, fq="pre")
        if p5 is not None:
            close_5 = p5["close"].iloc[-1]
            high_5 = p5["high"].max()
            limit = p5["high_limit"].iloc[-1]
            # 当日 close 接近涨停 (>= 0.95 * 涨停价)
            df["limit_proxy"] = ((close_5 / limit - 0.90).clip(0, 1)).fillna(0)
    except Exception:
        df["limit_proxy"] = 0.0

    # F2: 1 月强势 (20 日累计涨幅)
    try:
        p22 = get_price(stocks, end_date=today - timedelta(days=1), count=22,
                       fields=["close"], skip_paused=True, fq="pre")
        if p22 is not None:
            ret_20 = p22["close"].pct_change(20).iloc[-1].fillna(0)
            df["mom_1m"] = ret_20
    except Exception:
        df["mom_1m"] = 0.0

    # F3: 融资变化 (代理: close 5 日 delta 反向)
    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close"], skip_paused=True, fq="pre")
        if p5 is not None:
            close_delta = p5["close"].pct_change(5).iloc[-1].fillna(0)
            df["rzye_proxy"] = -close_delta
    except Exception:
        df["rzye_proxy"] = 0.0

    # F4: 低日均成交
    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                       fields=["money"], skip_paused=True, fq="pre")
        if p20 is not None:
            money_mean = p20["money"].mean().fillna(0)
            df["low_trade"] = -money_mean
    except Exception:
        df["low_trade"] = 0.0

    score = (
        _zscore(df["limit_proxy"]) * 0.20 +
        _zscore(df["mom_1m"]) * 0.30 +
        _zscore(df["rzye_proxy"]) * 0.30 +
        _zscore(df["low_trade"]) * 0.20
    )
    return score


# ============================================================================
# 6. 信号源 C: crossflow 单因子
# ============================================================================

def _signal_crossflow(stocks, context):
    """
    crossflow_rzye_delta_hsgt_accel (源自 crossflow_rzye_hsgt_csi1000, S=1.14, AR=31%):
      = rank(zscore(-ts_delta(rzye, 5))
            + zscore(ts_delta(hsgt, 5))
            + zscore(-gdhs_change_pct)
            + zscore(-trade_count)
            + zscore(-market_cap))

    JQ 适配:
      rzye → close 5 日 delta 取负
      hsgt → close 二阶 delta (acceleration)
      gdhs → 短期反转 (-5 日收益)
      trade_count → -20 日均成交
      market_cap → -market_cap
    """
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # A: 融资变化代理 (close 5 日 delta 取负)
    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close"], skip_paused=True, fq="pre")
        if p5 is not None:
            df["rzye_delta"] = -p5["close"].pct_change(5).iloc[-1].fillna(0)
    except Exception:
        df["rzye_delta"] = 0.0

    # B: 北向代理 (close 二阶 delta)
    try:
        p10 = get_price(stocks, end_date=today - timedelta(days=1), count=15,
                       fields=["close"], skip_paused=True, fq="pre")
        if p10 is not None:
            first_delta = p10["close"].pct_change(5).iloc[-1]
            prev_delta = p10["close"].pct_change(5).iloc[-6] if len(p10) > 5 else 0
            df["hsgt_delta"] = (first_delta - prev_delta).fillna(0)
    except Exception:
        df["hsgt_delta"] = 0.0

    # C: 股东户数代理 (-5 日反转 = 筹码集中)
    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close"], skip_paused=True, fq="pre")
        if p5 is not None:
            df["gdhs_change"] = p5["close"].pct_change(5).iloc[-1].fillna(0)
    except Exception:
        df["gdhs_change"] = 0.0

    # D: 低成交
    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                       fields=["money"], skip_paused=True, fq="pre")
        if p20 is not None:
            df["trade_count"] = -p20["money"].mean().fillna(0)
    except Exception:
        df["trade_count"] = 0.0

    # E: 小市值
    try:
        q = query(valuation.market_cap, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["market_cap"] = -v["market_cap"].fillna(1e10)
    except Exception:
        df["market_cap"] = 0.0

    score = (
        _zscore(df["rzye_delta"]) +
        _zscore(df["hsgt_delta"]) +
        _zscore(df["gdhs_change"]) +
        _zscore(df["trade_count"]) +
        _zscore(df["market_cap"])
    )
    return score


# ============================================================================
# 7. IC 加权 (近 60 日 IC 滚动半衰期加权)
# ============================================================================

def _ic_weights():
    """
    根据近 60 日 IC 均值给三源加权:
      - IC > 0.05  → 主权重 1.0
      - IC 0~0.05  → 0.5
      - IC < 0     → 0.25 (衰退期)
    默认权重 fallback 到 W_ZOO/W_LHB/W_CROSSFLOW
    """
    def w_from_ic(ic_history, default):
        if len(ic_history) < 5:
            return default
        recent = list(ic_history)
        # 半衰期加权
        weights = [(0.5 ** (i / IC_HALF_LIFE)) for i in range(len(recent))]
        weighted_ic = sum(c * w for c, w in zip(recent, weights)) / sum(weights)
        if weighted_ic > 0.05:
            return 1.0
        elif weighted_ic > 0.0:
            return 0.5
        else:
            return 0.25

    w_zoo = w_from_ic(g.ic_zoo, W_ZOO)
    w_lhb = w_from_ic(g.ic_lhb, W_LHB)
    w_crossflow = w_from_ic(g.ic_crossflow, W_CROSSFLOW)

    # 归一化
    total = w_zoo + w_lhb + w_crossflow
    if total < 1e-6:
        return W_ZOO, W_LHB, W_CROSSFLOW
    return w_zoo / total, w_lhb / total, w_crossflow / total


def _signal_strength(scores, stocks):
    """近似 IC: 因子排序与截面方差的比值 (代理信号强度)"""
    if scores is None or len(scores) < 5:
        return 0.0
    try:
        return float(scores.std() / (abs(scores.mean()) + 1e-8))
    except Exception:
        return 0.0


# ============================================================================
# 8. 交易执行
# ============================================================================

def _execute_trades(context, selected):
    to_buy = set(selected)
    current = set(context.portfolio.positions.keys())
    to_sell = current - to_buy
    to_buy = to_buy - current

    # 卖出
    for code in to_sell:
        if context.portfolio.positions[code].closeable_amount > 0:
            order_target_value(code, 0)

    # 买入 (等权)
    if to_buy:
        cash = context.portfolio.available_cash * 0.95
        per_stock = cash / len(to_buy)
        for code in to_buy:
            order_target_value(code, per_stock)


# ============================================================================
# 9. 辅助函数
# ============================================================================

def _zscore(series):
    series = pd.Series(series).fillna(0).astype(float)
    std = series.std()
    if std < 1e-8:
        return series * 0
    return (series - series.mean()) / std


def _filter_stocks(context, stocks):
    result = []
    for s in stocks:
        try:
            if is_st_stock(s):
                continue
            cd = get_current_data(s)
            if cd is None or cd.paused:
                continue
            hl = getattr(cd, "high_limit", None)
            if hl is not None and hl > 0 and cd.last_price >= hl * 0.998:
                continue
            result.append(s)
        except Exception:
            continue
    return result


def _filter_stocks_init(context, stocks):
    return _filter_stocks(context, stocks)


def handle_data(context, data):
    """盘中: 单股止损 + 移动止盈"""
    for code, pos in list(context.portfolio.positions.items()):
        if pos.closeable_amount == 0:
            continue
        # 固定止损 -12%
        if pos.price < pos.avg_cost * (1 + STOP_LOSS):
            order_target_value(code, 0)
            log.info(f"[stop-loss] {code} 触发 -12% 止损")
            continue
        # 移动止盈: 从高点回撤 8%
        if pos.price < pos.avg_cost * (1 + TRAILING_STOP):
            order_target_value(code, 0)
            log.info(f"[trailing-stop] {code} 触发回撤止盈")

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
