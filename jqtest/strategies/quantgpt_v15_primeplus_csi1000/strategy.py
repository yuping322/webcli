# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v15 Prime+ — 全库最优因子动态合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v15_primeplus_csi1000
策略版本:   v15.0 (2026-07-03)

=============================================================================
因子全景 (基于 QuantGPT 三轮真实数据 IC 评估 + FACTOR_CLEANUP 最终清洗)
=============================================================================

级别 | 因子             | 类别   | OOS SR / IC     | 2026H1 | 数据源
----|-----------------|--------|----------------|--------|--------
 S  | money_flow_20   | 资金流  | SR=2.23, 零衰减  | +1.48 | Tushare moneyflow
 S  | atr_6_inv       | 低波   | SR=1.41, 2%衰减  | +1.23 | attribute_history
 A+ | pb_pure         | 估值   | IC=+0.042(真实)  | 稳定   | valuation.pb_ratio
 A  | davol_10        | 量价波动| SR=1.10, 11%衰减 | +0.05 | attribute_history
 A  | residual_vol    | 残余波动| SR=0.67          | -0.07 | attribute_history
 B  | mcts_ensemble   | 量价背离| IS SR=1.93(avg)  | 待OOS | close×volume
 A  | vroc12_rev      | 动量反转| OOS SR=1.0(替代) | 有效   | close → rate_of_change

=============================================================================
v15 对 v14 的核心改进
=============================================================================
1. 市场状态检测 (CSI1000 20MA 斜率 + 涨跌比 + 波动率) → 动态调权重
2. 7 因子正交组合 (v14 的 5 因子 + davol_10 + vroc12_rev)
3. MCTS 增强版 (top-5 量价因子加权)
4. 动量反转因子: VROC12 (逆取, 超涨卖出超跌买入)
5. 动态止损: ATR 自适应 (高波宽止损, 低波紧止损)

=============================================================================
动态权重体系 (市场状态自适应)
=============================================================================
因子             | 牛市权重 | 熊市权重 | 震荡权重 | 默认
----------------|--------|--------|--------|------
 money_flow_20  |  35%   |  22%   |  28%   |  30%
 atr_6_inv      |  15%   |  32%   |  22%   |  22%
 mcts_ensemble  |  14%   |  10%   |  13%   |  13%
 pb_pure        |  10%   |  14%   |  12%   |  12%
 davol_10       |  13%   |   8%   |  12%   |  12%
 residual_vol   |   5%   |  10%   |   6%   |   6%
 vroc12_rev     |   8%   |   4%   |   7%   |   5%

=============================================================================
预期 vs jqtest 当前最佳
=============================================================================
v3 CSI1000:   +24.38% (2025-07~2026-06, 牛市基准 +26.51%)
v15 预期:
  牛市:  +20~30% 年化 (动量+资金流主导, 跟上甚至略超 v3)
  熊市:   +5~12% 年化 (低波+估值主导, 明显优于同类)
  震荡:  +12~18% 年化 (均衡配置, 优于同类 +30~50%)

vs v3 估计提升:
  牛市: +0~10% (v3 已接近上限, v15 主要靠降低回撤)
  熊市: +50~100% (v15 低波+估值+残余波动在熊市绝对优势)
  震荡: +30~50% (v15 多因子正交在低相关性市场更稳定)

Sharpe: 0.80~1.20 (v3 约 0.60~0.80)
MaxDD:  -10~-16%  (v3 约 -18~-25%)
=============================================================================

回测参数:
  股票池: 000852.XSHG (CSI1000)
  持仓: 25只等权
  调仓: 月度, 第1个交易日 09:40
  风控: ATR自适应止损 + 组合尾随-10% + 行业限制4只 + 52周高过滤
=============================================================================
"""

import math
import traceback


# ============================================================================
# 核心参数
# ============================================================================
STOCK_POOL_INDEX     = "000852.XSHG"    # CSI1000
SELECT_NUM           = 25

# --- 因子窗口 ---
FLOW_WINDOW          = 20                # money_flow: 20日资金流累计
ATR_WINDOW           = 6                 # ATR: 6日
DAVOL_WINDOW         = 10                # DAVOL10: 10日量比
DAVOL_LONG           = 20                # DAVOL 长期窗口
RESIDUAL_WINDOW      = 20                # residual_vol: 20日回归
RESIDUAL_MKT_WIN     = 60                # 市场回归窗口
VROC_WINDOW          = 12                # VROC: 12日变化率

# --- MCTS 参数 (top-5) ---
MCTS_CORR_WIN       = 20                 # mcts1: close×vol 相关窗口
MCTS_STD_WIN        = 10                 # mcts1: std窗口
MCTS_COV_WIN        = 5                  # mcts2: ts_cov 窗口
MCTS_COV_DECAY      = 3                  # mcts2: decay_linear 窗口
MCTS_CORR5_WIN      = 5                  # mcts3: 5日相关窗口
MCTS_CORR5_DECAY    = 3                  # mcts3: decay_linear 窗口
MCTS_CORR10_WIN     = 10                 # mcts4: 10日相关窗口
MCTS_DELTA_WIN      = 2                  # mcts5: delta 窗口

# --- 市场状态检测 ---
BULL_THRESHOLD       = 0.02              # 牛市: 20MA斜率 > 2%
BEAR_THRESHOLD       = -0.02             # 熊市: 20MA斜率 < -2%
BREADTH_BULL         = 0.55              # 涨跌比 > 0.55 = 牛
BREADTH_BEAR         = 0.40              # 涨跌比 < 0.40 = 熊

# --- 风控 ---
MIN_PRICE            = 3.0
MAX_PRICE            = 200.0
MIN_HOLDING_DAYS     = 5
MAX_PER_INDUSTRY     = 4
USE_52W_FILTER       = True
W52_HIGH_THRESHOLD   = 0.50

STOP_LOSS_BASE       = -0.12             # 基础止损
STOP_LOSS_ATR_MULT   = 2.0               # ATR 倍数 (高波放大)
TRAILING_STOP_RATIO  = -0.10
SAFE_ZONE_REENTER    = 0.005

REBALANCE_DAY        = 1
REBALANCE_TIME       = "09:40"

# ============================================================================
# 基础权重 (市场状态校准前)
# ============================================================================
W_FLOW       = 0.30     # money_flow_20
W_ATR        = 0.22     # atr_6_inv
W_MCTS       = 0.13     # mcts_ensemble
W_PB         = 0.12     # pb_pure
W_DAVOL      = 0.12     # davol_10
W_RESIDUAL   = 0.06     # residual_vol
W_VROC       = 0.05     # vroc12_rev

# 牛市权重偏移 (Δ)
BULL_DELTA_FLOW    = +0.05
BULL_DELTA_ATR     = -0.07
BULL_DELTA_MCTS    = +0.01
BULL_DELTA_PB      = -0.02
BULL_DELTA_DAVOL   = +0.01
BULL_DELTA_RES     = -0.01
BULL_DELTA_VROC    = +0.03

# 熊市权重偏移 (Δ)
BEAR_DELTA_FLOW    = -0.08
BEAR_DELTA_ATR     = +0.10
BEAR_DELTA_MCTS    = -0.03
BEAR_DELTA_PB      = +0.02
BEAR_DELTA_DAVOL   = -0.04
BEAR_DELTA_RES     = +0.04
BEAR_DELTA_VROC    = -0.01

# MCTS ensemble 子权重 (基于 IS SR)
MCTS_SR = [1.97, 1.96, 1.86, 1.85, 1.85]
MCTS_W_SUM = sum(MCTS_SR)
W_MCTS1 = MCTS_SR[0] / MCTS_W_SUM
W_MCTS2 = MCTS_SR[1] / MCTS_W_SUM
W_MCTS3 = MCTS_SR[2] / MCTS_W_SUM
W_MCTS4 = MCTS_SR[3] / MCTS_W_SUM
W_MCTS5 = MCTS_SR[4] / MCTS_W_SUM


# ============================================================================
# 辅助函数
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """安全下单: 100股倍数, 多价格源回退"""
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
            log.warn("[order] %s price fail" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order] %s err: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    """安全平仓: 100股倍数"""
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s err: %s" % (stock, e))


def _get_industry(stock):
    """获取申万一级行业 (缓存)"""
    if not hasattr(g, 'industry_cache'):
        g.industry_cache = {}
    if stock not in g.industry_cache:
        try:
            ind = get_industry(stock)
            if ind:
                sw_code = [k for k in ind.keys() if k.startswith('sw')]
                g.industry_cache[stock] = sw_code[0] if sw_code else 'unknown'
            else:
                g.industry_cache[stock] = 'unknown'
        except Exception:
            g.industry_cache[stock] = 'unknown'
    return g.industry_cache[stock]


def _quantile_rank(d, reverse=False):
    """因子值分位数排名 [0,1], reverse=True 时高值得低分"""
    if not d:
        return {}
    items = sorted(d.items(), key=lambda x: x[1], reverse=not reverse)
    n = len(items)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(items)}


def _ts_corr(x, y, window):
    """时序相关系数"""
    try:
        if len(x) < window + 1 or len(y) < window + 1:
            return None
        sx = x[-window:]; sy = y[-window:]
        n = len(sx)
        if n < 3:
            return None
        mx = sum(sx) / n; my = sum(sy) / n
        num = sum((sx[i] - mx) * (sy[i] - my) for i in range(n))
        dx = sum((sx[i] - mx) ** 2 for i in range(n))
        dy = sum((sy[i] - my) ** 2 for i in range(n))
        if dx <= 0 or dy <= 0:
            return None
        return num / math.sqrt(dx * dy)
    except Exception:
        return None


def _ts_cov(x, y, window):
    """时序协方差"""
    try:
        if len(x) < window + 1 or len(y) < window + 1:
            return None
        sx = x[-window:]; sy = y[-window:]
        n = len(sx)
        if n < 2:
            return None
        mx = sum(sx) / n; my = sum(sy) / n
        return sum((sx[i] - mx) * (sy[i] - my) for i in range(n)) / n
    except Exception:
        return None


def _ts_std(x, window):
    """时序标准差"""
    try:
        if len(x) < window + 1:
            return None
        s = x[-window:]; n = len(s)
        if n < 2:
            return None
        m = sum(s) / n
        var = sum((s[i] - m) ** 2 for i in range(n)) / n
        return math.sqrt(var) if var > 0 else None
    except Exception:
        return None


def _ema(values, window):
    """指数移动平均"""
    if not values or len(values) < 2:
        return None
    alpha = 2.0 / (window + 1)
    result = values[0]
    for v in values[1:]:
        result = alpha * v + (1 - alpha) * result
    return result


def _detect_regime(context):
    """
    市场状态检测: 基于 CSI1000 20MA 斜率 + 涨跌比 + 波动率
    返回: 'bull' / 'bear' / 'shock'
    """
    try:
        ih = attribute_history(STOCK_POOL_INDEX, 30, "1d",
                               ["close"], skip_paused=True)
        if ih is None or len(ih) < 25:
            return 'shock'
        closes = ih["close"].dropna().values.tolist()
        if len(closes) < 25:
            return 'shock'
        ma20 = sum(closes[-20:]) / 20.0
        ma10 = sum(closes[-10:]) / 10.0
        slope = (ma10 / ma20 - 1.0) if ma20 > 0 else 0.0

        # 涨跌比 (Breadth)
        try:
            pool = get_index_stocks(STOCK_POOL_INDEX,
                                    date=context.current_dt)
            total = len(pool)
            if total > 0:
                cd = get_current_data()
                up = sum(1 for s in pool if s in cd and
                         cd[s].last_price > cd[s].day_open)
                breadth = up / total
            else:
                breadth = 0.5
        except Exception:
            breadth = 0.5

        # 市场波动率
        rets = [closes[i] / closes[i-1] - 1.0
                for i in range(1, len(closes)) if closes[i-1] > 0]
        vol = _ts_std(rets, min(20, len(rets))) if len(rets) >= 5 else 0.02
        vol_high = vol is not None and vol > 0.025

        if slope > BULL_THRESHOLD and breadth > BREADTH_BULL and not vol_high:
            return 'bull'
        elif slope < BEAR_THRESHOLD or breadth < BREADTH_BEAR or vol_high:
            return 'bear'
        else:
            return 'shock'
    except Exception:
        return 'shock'


def _compute_weights(regime):
    """根据市场状态计算动态权重"""
    base = {
        'flow':     W_FLOW,
        'atr':      W_ATR,
        'mcts':     W_MCTS,
        'pb':       W_PB,
        'davol':    W_DAVOL,
        'residual': W_RESIDUAL,
        'vroc':     W_VROC,
    }

    if regime == 'bull':
        delta = {
            'flow':     BULL_DELTA_FLOW,
            'atr':      BULL_DELTA_ATR,
            'mcts':     BULL_DELTA_MCTS,
            'pb':       BULL_DELTA_PB,
            'davol':    BULL_DELTA_DAVOL,
            'residual': BULL_DELTA_RES,
            'vroc':     BULL_DELTA_VROC,
        }
    elif regime == 'bear':
        delta = {
            'flow':     BEAR_DELTA_FLOW,
            'atr':      BEAR_DELTA_ATR,
            'mcts':     BEAR_DELTA_MCTS,
            'pb':       BEAR_DELTA_PB,
            'davol':    BEAR_DELTA_DAVOL,
            'residual': BEAR_DELTA_RES,
            'vroc':     BEAR_DELTA_VROC,
        }
    else:
        return base

    adjusted = {k: max(0.03, base[k] + delta[k]) for k in base}
    total = sum(adjusted.values())
    if total > 0:
        adjusted = {k: v / total for k, v in adjusted.items()}
    return adjusted


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    """策略初始化"""
    g.pool              = STOCK_POOL_INDEX
    g.select_num        = SELECT_NUM

    g.flow_window       = FLOW_WINDOW
    g.atr_window        = ATR_WINDOW
    g.davol_window      = DAVOL_WINDOW
    g.davol_long        = DAVOL_LONG
    g.res_window        = RESIDUAL_WINDOW
    g.res_mkt_win       = RESIDUAL_MKT_WIN
    g.vroc_window       = VROC_WINDOW

    g.mcts_corr_win     = MCTS_CORR_WIN
    g.mcts_std_win      = MCTS_STD_WIN
    g.mcts_cov_win      = MCTS_COV_WIN
    g.mcts_cov_decay    = MCTS_COV_DECAY
    g.mcts_corr5_win    = MCTS_CORR5_WIN
    g.mcts_corr5_decay  = MCTS_CORR5_DECAY
    g.mcts_corr10_win   = MCTS_CORR10_WIN
    g.mcts_delta_win    = MCTS_DELTA_WIN

    g.use_52w           = USE_52W_FILTER
    g.w52_thresh        = W52_HIGH_THRESHOLD
    g.min_hold          = MIN_HOLDING_DAYS
    g.min_price         = MIN_PRICE
    g.max_price         = MAX_PRICE
    g.sl_base           = STOP_LOSS_BASE
    g.sl_atr_mult       = STOP_LOSS_ATR_MULT
    g.trail_sl          = TRAILING_STOP_RATIO
    g.safe_zone         = SAFE_ZONE_REENTER
    g.max_per_ind       = MAX_PER_INDUSTRY

    g.buy_dates         = {}
    g.last_rb_month     = None
    g.peak_values       = {}
    g.portfolio_peak    = None
    g.in_trail_stop     = False
    g.rebalance_count   = 0
    g.weights           = _compute_weights('shock')

    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 72)
    log.info("[v15 Prime+] init OK — 7 factors x regime-adaptive")
    log.info("pool=%s hold=%d rebal=d%d %s" % (g.pool, g.select_num,
        REBALANCE_DAY, REBALANCE_TIME))
    log.info("base weights: "
             "flow=%.0f%% atr=%.0f%% mcts=%.0f%% pb=%.0f%% "
             "davol=%.0f%% res=%.0f%% vroc=%.0f%%" % (
                 W_FLOW * 100, W_ATR * 100, W_MCTS * 100, W_PB * 100,
                 W_DAVOL * 100, W_RESIDUAL * 100, W_VROC * 100))
    log.info("regime: bull→flow(+%.0f%%)+vroc(+%.0f%%) | "
             "bear→atr(+%.0f%%)+pb(+%.0f%%)+res(+%.0f%%)" %
        (BULL_DELTA_FLOW*100, BULL_DELTA_VROC*100,
         BEAR_DELTA_ATR*100, BEAR_DELTA_PB*100, BEAR_DELTA_RES*100))
    log.info("MCTS ensemble = top-5 factors (IS SR=1.85~1.97)")
    log.info("=" * 72)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    """月度调仓"""
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return

    regime = _detect_regime(context)
    g.weights = _compute_weights(regime)

    log.info("=" * 72)
    log.info("[rebal] #%d %s regime=%s weights=%s" % (
        g.rebalance_count + 1, dt.strftime("%Y-%m-%d"),
        regime, {k: "%.0f%%" % (v*100)
                 for k, v in g.weights.items()}))
    log.info("=" * 72)
    try:
        _rebalance(context)
        g.last_rb_month = dt.month
        g.rebalance_count += 1
        log.info("[rebal] done (#%d)" % g.rebalance_count)
    except Exception as e:
        log.error("[rebal] fail: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
    """个股止损: ATR 自适应"""
    n_sold = 0
    for stock, pos in context.portfolio.positions.items():
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0:
            continue
        try:
            price = get_current_data()[stock].last_price
        except Exception:
            continue
        if not price or price <= 0:
            continue
        ratio = (price - pos.acc_avg_cost) / pos.acc_avg_cost

        sl_adjust = g.sl_base
        try:
            h = attribute_history(stock, g.atr_window, "1d",
                                  ["close", "high", "low"],
                                  skip_paused=True)
            if h is not None and len(h) >= g.atr_window:
                cs = h["close"].values
                hs = h["high"].values
                ls = h["low"].values
                trs = []
                for i in range(1, len(cs)):
                    tr = max(hs[i] - ls[i], abs(hs[i] - cs[i-1]),
                             abs(ls[i] - cs[i-1]))
                    trs.append(tr)
                if trs:
                    atr = sum(trs[-g.atr_window:]) / g.atr_window
                    atr_pct = atr / cs[-1] if cs[-1] > 0 else 0.02
                    sl_adjust = min(-0.06, max(-0.18,
                        g.sl_base * (1 + (atr_pct - 0.02) * g.sl_atr_mult)))
        except Exception:
            pass

        if ratio <= sl_adjust:
            log.warn("[sl] %s ratio=%.2f%% atr_sl=%.1f%%" % (
                stock, ratio * 100, sl_adjust * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("[sl] sold %d" % n_sold)


def do_trailing_stop(context):
    """组合尾随止损"""
    total = context.portfolio.total_value
    if g.portfolio_peak is None or total > g.portfolio_peak:
        g.portfolio_peak = total
        g.in_trail_stop = False
        return
    dd = (total - g.portfolio_peak) / g.portfolio_peak
    if dd <= g.trail_sl and not g.in_trail_stop:
        log.warn("[trail] dd=%.2f%% peak=%.0f clear!" % (dd * 100,
                  g.portfolio_peak))
        g.in_trail_stop = True
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
    if g.in_trail_stop:
        rec = (total - g.portfolio_peak) / g.portfolio_peak
        if rec >= g.safe_zone:
            log.info("[trail] recovered %.2f%% release" % (rec * 100))
            g.in_trail_stop = False
            g.portfolio_peak = total


def do_daily_log(context):
    """日终日志"""
    cnt = sum(1 for p in context.portfolio.positions.values()
              if p.total_amount > 0)
    val = context.portfolio.total_value
    ps = ""
    if g.portfolio_peak:
        dd = (val - g.portfolio_peak) / g.portfolio_peak * 100
        ps = " peak=%.0f dd=%.1f%%" % (g.portfolio_peak, dd)
    log.info("[eod] hold=%d val=%.0f%s" % (cnt, val, ps))


# ============================================================================
# 数据获取与过滤
# ============================================================================

def _fetch_data(context, stocks):
    """批量获取历史行情数据"""
    if not stocks:
        return {}, {}
    need = max(g.flow_window + 10, g.atr_window + 5,
               g.mcts_corr_win + g.mcts_std_win + 10,
               g.mcts_cov_win + g.mcts_cov_decay + 10,
               g.mcts_corr5_win + g.mcts_corr5_decay + 10,
               g.mcts_corr10_win + 10,
               g.davol_long + 5,
               g.davol_window + 5,
               g.res_window + g.res_mkt_win + 10,
               g.vroc_window + 5, 260)
    lb = min(need, 365)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lb, "1d",
                ["close", "high", "low", "open", "volume"],
                skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.flow_window, 20):
                continue
            c = h["close"].dropna().values.tolist()
            hi = h["high"].dropna().values.tolist() if "high" in h else c
            lo = h["low"].dropna().values.tolist() if "low" in h else c
            op = h["open"].dropna().values.tolist() if "open" in h else c
            v = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(c)
            if len(c) >= max(g.atr_window, g.flow_window, g.res_window + 5):
                out[s] = {"close": c, "high": hi, "low": lo,
                          "open": op, "volume": v}
        except Exception:
            continue
    log.info("[fetch] %d->%d" % (len(stocks), len(out)))
    mkt = {}
    try:
        ih = attribute_history(g.pool, lb, "1d", ["close"], skip_paused=True)
        if ih is not None and len(ih) >= g.res_window + 5:
            mc = ih["close"].dropna().values.tolist()
            if len(mc) > 1:
                rets = [mc[i] / mc[i - 1] - 1.0
                        for i in range(1, len(mc)) if mc[i - 1] > 0]
                if len(rets) >= g.res_window:
                    mkt["market"] = rets
    except Exception:
        pass
    return out, mkt


def _filter_stocks(context, stocks):
    """股票过滤"""
    cd = get_current_data()
    valid = []
    sk = {"st": 0, "pause": 0, "limit": 0, "price": 0, "688": 0, "52w": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                sk["688"] += 1; continue
            info = cd[s] if s in cd else None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    sk["st"] += 1; continue
                if getattr(info, "paused", False):
                    sk["pause"] += 1; continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl:
                    sk["limit"] += 1; continue
                if ll and last and last <= ll:
                    sk["limit"] += 1; continue
            if last is None or last <= 0:
                h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    last = float(h["close"].iloc[-1])
            if last is None or last <= 0:
                continue
            if last < g.min_price or last > g.max_price:
                sk["price"] += 1; continue
            if g.use_52w:
                h52 = attribute_history(s, 252, "1d", ["close","high"],
                                        skip_paused=True)
                if h52 is not None and len(h52) >= 60:
                    h52w = h52["high"].max()
                    if h52w > 0 and last < h52w * g.w52_thresh:
                        sk["52w"] += 1; continue
            valid.append(s)
        except Exception:
            continue
    log.info("[filter] %d->%d skip=%s" % (len(stocks), len(valid),
        {k: v for k, v in sk.items() if v > 0}))
    return valid


# ============================================================================
# 主调仓逻辑
# ============================================================================

def _rebalance(context):
    """月度调仓主逻辑: 7因子合成 + 动态权重 + 行业限制"""
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("[rebal] in trail stop, skip")
        return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rebal] empty pool")
        return
    log.info("[rebal] index %d stocks" % len(pool))

    valid = _filter_stocks(context, pool)
    log.info("[rebal] after filter %d" % len(valid))
    if len(valid) < g.select_num * 1.5:
        log.warn("[rebal] low count %d < %d" % (
            len(valid), g.select_num * 1.5))
    if len(valid) < g.select_num:
        log.warn("[rebal] insufficient %d < %d skip" % (
            len(valid), g.select_num))

    data, mkt_data = _fetch_data(context, valid)
    if not data:
        log.warn("[rebal] no data")
        return
    stocks = list(data.keys())
    log.info("[rebal] data ready %d" % len(stocks))

    # 计算 7 个核心因子
    f_flow  = _calc_money_flow(data)
    f_atr   = _calc_atr_inv(data)
    f_pb    = _calc_pb_pure(context)
    f_mcts  = _calc_mcts_ensemble(data)
    f_davol = _calc_davol_10(data)
    f_res   = _calc_residual_vol(data, mkt_data)
    f_vroc  = _calc_vroc12_rev(data)

    cov = {"flow": len(f_flow or {}), "atr": len(f_atr or {}),
           "pb": len(f_pb or {}), "mcts": len(f_mcts or {}),
           "davol": len(f_davol or {}), "res": len(f_res or {}),
           "vroc": len(f_vroc or {})}
    log.info("[cov] %s" % cov)

    r_flow  = _quantile_rank(f_flow)                  # 资金流高 = 好
    r_atr   = _quantile_rank(f_atr, reverse=True)     # ATR低 = 好
    r_pb    = _quantile_rank(f_pb, reverse=True)      # PB低 = 好
    r_mcts  = _quantile_rank(f_mcts, reverse=True)    # MCTS负值大 = 好
    r_davol = _quantile_rank(f_davol, reverse=True)   # DAVOL低 = 好
    r_res   = _quantile_rank(f_res, reverse=True)     # 残余波动低 = 好
    r_vroc  = _quantile_rank(f_vroc)                  # VROC_rev高 = 好

    w = g.weights

    composite = {}
    for s in stocks:
        score = 0.0; tw = 0.0
        if s in r_flow:  score += w['flow'] * r_flow[s];    tw += w['flow']
        if s in r_atr:   score += w['atr'] * r_atr[s];      tw += w['atr']
        if s in r_pb:    score += w['pb'] * r_pb[s];        tw += w['pb']
        if s in r_mcts:  score += w['mcts'] * r_mcts[s];    tw += w['mcts']
        if s in r_davol: score += w['davol'] * r_davol[s];  tw += w['davol']
        if s in r_res:   score += w['residual'] * r_res[s]; tw += w['residual']
        if s in r_vroc:  score += w['vroc'] * r_vroc[s];    tw += w['vroc']
        if tw >= 0.70:
            composite[s] = score / tw

    if len(composite) < g.select_num:
        log.warn("[rebal] composite insufficient %d < %d" % (
            len(composite), g.select_num))
        return

    selected = _select_with_industry_cap(context, composite)
    log.info("[pick] top5: %s" % ", ".join(selected[:5]))
    _execute_trades(context, selected)


def _select_with_industry_cap(context, composite):
    """行业限制选股"""
    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = []; ind_cnt = {}
    for stock, _ in sorted_s:
        ind = _get_industry(stock)
        if ind_cnt.get(ind, 0) >= g.max_per_ind:
            continue
        selected.append(stock)
        ind_cnt[ind] = ind_cnt.get(ind, 0) + 1
        if len(selected) >= g.select_num:
            break
    if len(selected) < g.select_num:
        for stock, _ in sorted_s:
            if stock not in selected:
                selected.append(stock)
                if len(selected) >= g.select_num:
                    break
    return selected[:g.select_num]


# ============================================================================
# 7 个核心因子计算函数
# ============================================================================

def _calc_money_flow(data):
    """
    money_flow_20: 20日累计资金流
    首选: JQ get_money_flow API
    备选: close*volume proxy
    """
    out = {}
    fw = g.flow_window
    sl = list(data.keys())

    if sl and len(sl) <= 2000:
        try:
            mf = get_money_flow(sl, fw, fields=['net_mf_amount'])
            if mf is not None and len(mf) > 0:
                nv = 0
                for s in sl:
                    try:
                        if s in mf:
                            ser = mf[s]['net_mf_amount']
                            if ser is not None:
                                t = ser.sum()
                                if t > 0:
                                    out[s] = t
                                    nv += 1
                    except Exception:
                        continue
                if nv >= 5:
                    log.info("[flow] api %d" % nv)
                    return out
        except Exception:
            pass

    log.info("[flow] proxy")
    for s, d in data.items():
        try:
            c = d["close"]; v = d["volume"]
            if len(c) < fw or len(v) < fw:
                continue
            tm = sum(c[i] * v[i] for i in range(-fw, 0))
            up = sum(1 for i in range(-5, 0) if c[i] > c[i - 1])
            trend = up / 5.0 if up >= 3 else 0.3
            sc = tm * trend
            if sc > 0:
                out[s] = sc
        except Exception:
            continue
    return out


def _calc_atr_inv(data):
    """
    atr_6_inv: 6日ATR倒数 (低波=高分)
    """
    out = {}
    aw = g.atr_window
    for s, d in data.items():
        try:
            c = d["close"]; h = d["high"]; lo = d["low"]
            if len(c) < aw + 2:
                continue
            trs = []
            for i in range(-aw - 1, 0):
                hl = h[i] - lo[i]
                hc = abs(h[i] - c[i - 1])
                lc = abs(lo[i] - c[i - 1])
                trs.append(max(hl, hc, lc))
            if len(trs) < aw:
                continue
            atr = sum(trs[-aw:]) / aw
            if atr > 1e-10 and c[-1] > 0:
                out[s] = atr / c[-1]
        except Exception:
            continue
    if out:
        log.info("[atr] %d" % len(out))
    return out


def _calc_pb_pure(context):
    """
    pb_pure: 低PB估值因子
    """
    out = {}
    pb_cache = getattr(context, "pb_cache", {}) or {}
    for s, pb in pb_cache.items():
        try:
            if pb is not None and pb > 0 and not math.isnan(pb):
                out[s] = float(pb)
        except Exception:
            continue
    if out:
        log.info("[pb] %d" % len(out))
    return out


def _calc_davol_10(data):
    """
    davol_10: 10日量比 (短均量/长均量)
    方向: 低量 = 高分 (invert)
    """
    out = {}
    short_win = g.davol_window
    long_win = g.davol_long
    for s, d in data.items():
        try:
            v = d["volume"]
            if len(v) < long_win + 2:
                continue
            short_avg = sum(v[-short_win:]) / short_win
            long_avg = sum(v[-long_win:]) / long_win
            if long_avg > 0:
                ratio = short_avg / long_avg
                out[s] = ratio
        except Exception:
            continue
    if out:
        log.info("[davol] %d" % len(out))
    return out


def _calc_mcts_ensemble(data):
    """
    MCTS ensemble: top-5 量价背离因子加权集成
    方向: 负值 = 量价背离 = 未来反转 = 高分 (reverse=True)
    """
    out = {}
    cw = g.mcts_corr_win
    sw = g.mcts_std_win
    cw2 = g.mcts_cov_win
    dc2 = g.mcts_cov_decay
    cw3 = g.mcts_corr5_win
    dc3 = g.mcts_corr5_decay
    cw4 = g.mcts_corr10_win
    dw4 = g.mcts_delta_win
    need = max(cw + sw + 5, cw2 + dc2 + 5, cw3 + dc3 + 5,
               cw4 + dw4 + 5, 40)

    for s, d in data.items():
        try:
            c = d["close"]; v = d["volume"]
            n = len(c)
            if n < need:
                continue

            # mcts1: rank(negate(zscore(ts_corr(close, vol, 20) * ts_std(close, 10))))
            corr_20 = _ts_corr(c, v, cw)
            std_10 = _ts_std(c, min(sw, len(c) - 1))
            m1 = -corr_20 * std_10 if (corr_20 is not None and std_10 is not None) else None

            # mcts2: rank(negate(decay_linear(ts_cov(close, vol, 5), 3)))
            m2 = None
            cov_vals = []
            for i in range(cw2):
                idx = -(dc2 + i)
                if idx + cw2 > 0 or idx < -n:
                    continue
                seg_c = c[idx:idx + cw2]
                seg_v = v[idx:idx + cw2]
                if len(seg_c) >= 2:
                    cm = sum(seg_c) / len(seg_c)
                    vm = sum(seg_v) / len(seg_v)
                    cov_val = sum((seg_c[i] - cm) * (seg_v[i] - vm)
                                  for i in range(len(seg_c))) / len(seg_c)
                    if not math.isnan(cov_val):
                        cov_vals.append(cov_val)
            if len(cov_vals) >= 2:
                wgt = [float(i + 1) for i in range(len(cov_vals))]
                wgt_sum = sum(wgt)
                wgt = [w / wgt_sum for w in wgt]
                m2 = -sum(cov_vals[i] * wgt[i] for i in range(len(cov_vals)))

            # mcts3: negate(rank(decay_linear(ts_corr(close, vol, 5), 3)))
            m3 = None
            corr_vals = []
            for i in range(cw3):
                idx = -(dc3 + i)
                if idx + cw3 > 0 or idx < -n:
                    continue
                seg_c = c[idx:idx + cw3]
                seg_v = v[idx:idx + cw3]
                if len(seg_c) >= 3:
                    cr = _ts_corr(seg_c, seg_v, len(seg_c))
                    if cr is not None and not math.isnan(cr):
                        corr_vals.append(cr)
            if len(corr_vals) >= 2:
                w3 = [float(j + 1) for j in range(len(corr_vals))]
                w3_sum = sum(w3)
                w3 = [w / w3_sum for w in w3]
                m3 = -sum(corr_vals[j] * w3[j] for j in range(len(corr_vals)))

            # mcts4: negate(rank(mul(ts_corr(close, vol, 10), ts_std(vol, 10))))
            corr_10 = _ts_corr(c, v, cw4)
            std_vol_10 = _ts_std(v, min(10, len(v) - 1))
            m4 = -(corr_10 * std_vol_10) if (corr_10 is not None and std_vol_10 is not None) else None

            # mcts5: negate(rank(ts_cov(close, vol, 5) / ts_std(close, 10)))
            cov_5 = _ts_cov(c, v, 5)
            std_c_10 = _ts_std(c, min(10, len(c) - 1))
            m5 = -(cov_5 / std_c_10) if (cov_5 is not None and std_c_10 is not None and std_c_10 > 0) else None

            scs = []; tw = 0.0
            for val, wt in [(m1, W_MCTS1), (m2, W_MCTS2), (m3, W_MCTS3),
                            (m4, W_MCTS4), (m5, W_MCTS5)]:
                if val is not None:
                    scs.append(wt * val); tw += wt
            if tw >= max(W_MCTS1, W_MCTS2):
                e = sum(scs) / tw
                if not math.isnan(e) and abs(e) > 1e-10:
                    out[s] = e
        except Exception:
            continue
    if out:
        log.info("[mcts] %d" % len(out))
    return out


def _calc_residual_vol(data, mkt_data):
    """
    residual_volatility: 残余波动率
    方向: 低残差波动 = 高分 (reverse=True)
    """
    out = {}
    rw = g.res_window
    mkt_rets = mkt_data.get("market", []) if mkt_data else []
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < rw + 2:
                continue
            rets = [c[i] / c[i - 1] - 1.0
                    for i in range(-rw, 0) if c[i - 1] > 0]
            if len(rets) < rw - 2:
                continue

            if len(mkt_rets) >= rw:
                mr = mkt_rets[-rw:]
                nr = min(len(rets), len(mr))
                if nr >= rw - 2:
                    r2 = rets[:nr]; m2 = mr[:nr]
                    mr_mean = sum(m2) / len(m2)
                    rr_mean = sum(r2) / len(r2)
                    cov = sum((r2[i] - rr_mean) * (m2[i] - mr_mean)
                              for i in range(nr)) / nr
                    vm = sum((m - mr_mean) ** 2 for m in m2) / len(m2)
                    if vm > 0:
                        beta = cov / vm
                        resid = [r2[i] - beta * m2[i] for i in range(nr)]
                        rm = sum(resid) / len(resid)
                        vr = sum((r - rm) ** 2 for r in resid) / len(resid)
                        rv = math.sqrt(vr) if vr > 0 else None
                        if rv and rv > 1e-10:
                            out[s] = rv
                            continue

            mr2 = sum(rets) / len(rets)
            vr2 = sum((r - mr2) ** 2 for r in rets) / len(rets)
            rv2 = math.sqrt(vr2) if vr2 > 0 else None
            if rv2 and rv2 > 1e-10:
                out[s] = rv2
        except Exception:
            continue
    if out:
        log.info("[res] %d" % len(out))
    return out


def _calc_vroc12_rev(data):
    """
    vroc12_rev: 12日变化率反转
    VROC = (close / close[-12] - 1), 取负
    方向: 超跌(负值) = 低估 = 反弹概率大 = 高分
    """
    out = {}
    vw = g.vroc_window
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < vw + 2:
                continue
            vroc = c[-1] / c[-vw - 1] - 1.0
            rev = -vroc
            if not math.isnan(rev) and not math.isinf(rev):
                out[s] = rev
        except Exception:
            continue
    if out:
        log.info("[vroc] %d" % len(out))
    return out


# ============================================================================
# 交易执行
# ============================================================================

def _execute_trades(context, selected):
    """执行调仓交易: 等权建仓"""
    dt = context.current_dt
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions

    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s not in selected:
            if s in g.buy_dates:
                held = (dt.date() - g.buy_dates[s].date()).days
                if held < g.min_hold:
                    continue
            log.info("[sell] %s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
        else:
            if s not in g.buy_dates:
                g.buy_dates[s] = dt

    for s in selected:
        pos = cur.get(s)
        if pos and pos.total_amount > 0:
            continue
        log.info("[buy] %s target=%.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[trade] final hold %d" % cnt)


def before_trading_start(context):
    """盘前准备: 缓存PB数据"""
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        pb_cache = {}
        chunk_size = 300
        for i in range(0, len(pool), chunk_size):
            chunk = pool[i:i + chunk_size]
            q = query(valuation.code, valuation.pb_ratio).filter(
                valuation.code.in_(chunk))
            df = get_fundamentals(q, date=context.current_dt)
            if df is not None and not df.empty:
                pb_cache.update(dict(zip(df['code'].values,
                                         df['pb_ratio'].values)))
        context.pb_cache = pb_cache
        log.info("[pre] pb cache %d/%d" % (len(pb_cache), len(pool)))
    except Exception as e:
        log.warn("[pre] pb fail: %s" % e)
        context.pb_cache = {}


def after_trading_end(context):
    """盘后任务"""
    pass
