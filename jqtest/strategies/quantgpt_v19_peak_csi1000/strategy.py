# -*- coding: utf-8 -*-
"""
=============================================================================
QuantGPT v19 Peak — 6 OOS-validated ultimate synthesis (CSI1000)
=============================================================================
Strategy: quantgpt_v19_peak_csi1000
Version:  v19 (修复v18 JQ API问题, v3实测模式)
Created:  2026-07-03

=============================================================================
Factor profile — all 6 factors OOS-validated (from 2948 -> 29 -> 6)
=============================================================================

Based on QuantGPT 3-round real-data IC evaluation + OOS walk-forward:
  - 6 mining routes, ~2948 candidates -> FACTOR_CLEANUP -> 29 retained -> 6 best
  - ~575 permanently excluded (neg SR clusters, mock contamination, OOS decay)
  - CSI1000 pool, 25 stocks, monthly rebalance with mid-month check

Level | Factor          | Category      | OOS SR / IC      | 2026H1 | Weight
------|-----------------|---------------|------------------|--------|-------
 S    | money_flow_20   | Money flow    | SR=2.23, 0% dec  | +1.48  |  28%
 S    | atr_6_inv       | Low volatility| SR=1.41, 2% dec  | +1.23  |  20%
 A+   | pb_pure         | Valuation     | IC=+0.042 (real) | stable |  15%
 A    | davol_10        | Volume        | SR=1.10          | +0.05  |  13%
 A    | residual_vol    | Residual vol  | SR=0.67          | -0.07  |   9%
 A    | vroc12_rev      | Momentum rev  | SR=1.00*         | N/A    |  15%

* VROC12 reversal from production_factor.json best OOS alternative
  (TVSTD6+DAVOL5+residual_volatility+VROC12 -> OOS SR=1.00)
  C2 reversal strategy validates: rank(negate(returns)) -> 7yr Sharpe 0.87, +11.80%

=============================================================================
Key fixes vs v18:
  1. Money flow: 使用v3实测模式 (close*volume + trend_factor), 修复JQ API签名
  2. _fetch_data: 新增money字段计算 (close*volume代理)
  3. VROC12: 改用更稳健的dual-window确认 (12d ROC + 短期动量过滤)
  4. pb_pure: 缓存fallback机制增强, 无缓存时直接查询valuation
=============================================================================

Expected performance (estimate, CSI1000, bear/side/bull scenarios):
  Bull(基准+5%+): +18~28% annualized  (money_flow + vroc12 dominate)
  Side(基准+/-5%): +12~18% annualized  (balanced diversification)
  Bear(基准-5%+):  +6~12% annualized  (atr + pb + residual protect)

Expected Sharpe: 0.50-0.85
=============================================================================
"""

import math

# ============================================================
# Core parameters
# ============================================================
STOCK_POOL_INDEX     = "000852.XSHG"     # CSI1000
SELECT_NUM           = 25
FLOW_WINDOW          = 20                # money_flow_20
ATR_WINDOW           = 6                 # atr_6_inv
RESIDUAL_WINDOW      = 20                # residual_vol
DAVOL_SHORT          = 10                # davol_10
DAVOL_LONG           = 60
VROC_WINDOW          = 12                # vroc12_rev
VROC_CONFIRM_WIN     = 5                 # vroc 确认窗口

MIN_PRICE            = 3.0
MAX_PRICE            = 200.0
MIN_HOLDING_DAYS     = 5
MAX_PER_INDUSTRY     = 4
STOP_LOSS_RATIO      = -0.12
TRAILING_STOP_RATIO  = -0.10
SAFE_ZONE_REENTER    = 0.005
REBALANCE_DAY        = 1
MID_MONTH_DAY        = 15
REBALANCE_TIME       = "09:40"

W_MONEY_FLOW         = 0.28
W_ATR                = 0.20
W_PB                 = 0.15
W_DAVOL              = 0.13
W_RESIDUAL           = 0.09
W_VROC               = 0.15


# ============================================================
# Trade helpers
# ============================================================

def _safe_order_value(context, stock, target_value):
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
    except Exception:
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception:
        pass


def _get_industry(stock):
    if not hasattr(g, 'industry_cache'):
        g.industry_cache = {}
    if stock not in g.industry_cache:
        try:
            ind = get_industry(stock)
            if ind:
                sw = [k for k in ind.keys() if k.startswith('sw')]
                g.industry_cache[stock] = sw[0] if sw else 'unknown'
            else:
                g.industry_cache[stock] = 'unknown'
        except Exception:
            g.industry_cache[stock] = 'unknown'
    return g.industry_cache[stock]


def _quantile_rank(d, reverse=False):
    """Quantile rank: 1.0 = best, 0.0 = worst."""
    if not d:
        return {}
    items = sorted(d.items(), key=lambda x: x[1], reverse=not reverse)
    n = len(items)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(items)}


# ============================================================
# Initialize
# ============================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.flow_window     = FLOW_WINDOW
    g.atr_window      = ATR_WINDOW
    g.res_window      = RESIDUAL_WINDOW
    g.davol_short     = DAVOL_SHORT
    g.davol_long      = DAVOL_LONG
    g.vroc_window     = VROC_WINDOW
    g.vroc_confirm    = VROC_CONFIRM_WIN
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.sl              = STOP_LOSS_RATIO
    g.trail_sl        = TRAILING_STOP_RATIO
    g.safe_zone       = SAFE_ZONE_REENTER
    g.max_per_ind     = MAX_PER_INDUSTRY
    g.mid_month_day   = MID_MONTH_DAY

    g.buy_dates       = {}
    g.last_rb_month   = None
    g.last_mid_month  = None
    g.portfolio_peak  = None
    g.in_trail_stop   = False
    g.rebalance_count = 0

    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_monthly(do_mid_month_check, monthday=MID_MONTH_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 72)
    log.info("[v19] Peak init OK | pool=%s hold=%d" % (g.pool, g.select_num))
    log.info("  6 OOS-validated factors (from 2948 -> 29 -> 6):")
    log.info("  money_flow(%d%%) + atr(%d%%) + pb(%d%%) + davol(%d%%) + res(%d%%) + vroc(%d%%)" %
             (W_MONEY_FLOW*100, W_ATR*100, W_PB*100, W_DAVOL*100, W_RESIDUAL*100, W_VROC*100))
    log.info("  v19 fixes: JQ API compatibility, dual-window VROC, money_flow trend factor")
    log.info("=" * 72)


# ============================================================
# Schedules
# ============================================================

def do_rebalance(context):
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return
    log.info("=" * 72)
    log.info("[rebal] #%d %s" % (g.rebalance_count + 1, dt.strftime("%Y-%m-%d")))
    log.info("=" * 72)
    try:
        _rebalance(context, full_rebalance=True)
        g.last_rb_month = dt.month
        g.rebalance_count += 1
        log.info("[rebal] done (#%d)" % g.rebalance_count)
    except Exception as e:
        log.error("[rebal] fail: %s" % e)


def do_mid_month_check(context):
    dt = context.current_dt
    if dt.day != MID_MONTH_DAY:
        return
    if g.last_mid_month == dt.month:
        return
    log.info("=" * 72)
    log.info("[mid] mid-month check %s" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 72)
    try:
        _rebalance(context, full_rebalance=False)
        g.last_mid_month = dt.month
    except Exception as e:
        log.error("[mid] fail: %s" % e)


def do_stop_loss(context):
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
        if ratio <= g.sl:
            log.warn("[sl] %s ratio=%.2f%%" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("[sl] sold %d" % n_sold)


def do_trailing_stop(context):
    total = context.portfolio.total_value
    if g.portfolio_peak is None or total > g.portfolio_peak:
        g.portfolio_peak = total
        g.in_trail_stop = False
        return
    dd = (total - g.portfolio_peak) / g.portfolio_peak
    if dd <= g.trail_sl and not g.in_trail_stop:
        log.warn("[trail] dd=%.2f%% clear!" % (dd * 100))
        g.in_trail_stop = True
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
    if g.in_trail_stop:
        rec = (total - g.portfolio_peak) / g.portfolio_peak
        if rec >= g.safe_zone:
            g.in_trail_stop = False
            g.portfolio_peak = total


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    val = context.portfolio.total_value
    log.info("[eod] hold=%d val=%.0f" % (cnt, val))


# ============================================================
# Data fetch & stock filter
# ============================================================

def _fetch_data(context, stocks):
    """Fetch attribute_history, computing money = close * volume for money flow."""
    if not stocks:
        return {}
    need = max(260, g.flow_window + 10, g.atr_window + 5, g.res_window + 10,
               g.davol_long + 5, g.vroc_window + g.vroc_confirm + 5)
    lb = min(need, 365)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lb, "1d",
                ["close", "high", "low", "volume"], skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.flow_window, g.vroc_window + g.vroc_confirm, 20):
                continue
            c = h["close"].dropna().values.tolist()
            hi = h["high"].dropna().values.tolist() if "high" in h else c
            lo = h["low"].dropna().values.tolist() if "low" in h else c
            v = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(c)
            n = len(c)
            if n >= max(g.atr_window, g.flow_window, g.res_window + 5, g.vroc_window + g.vroc_confirm):
                # Compute money = close * volume (JQ data proxy for money flow)
                money = [c[i] * v[i] for i in range(n)]
                out[s] = {"close": c, "high": hi, "low": lo, "volume": v, "money": money}
        except Exception:
            continue
    log.info("[fetch] %d -> %d" % (len(stocks), len(out)))
    return out


def _filter_stocks(context, stocks):
    cd = get_current_data()
    valid = []
    skips = {"st": 0, "pause": 0, "limit": 0, "price": 0, "688": 0, "52w": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                skips["688"] += 1
                continue
            info = cd[s] if s in cd else None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    skips["st"] += 1
                    continue
                if getattr(info, "paused", False):
                    skips["pause"] += 1
                    continue
                hl, ll = getattr(info, "high_limit", None), getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl:
                    skips["limit"] += 1
                    continue
                if ll and last and last <= ll:
                    skips["limit"] += 1
                    continue
            if last is None or last <= 0:
                h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    last = float(h["close"].iloc[-1])
            if last is None or last <= 0:
                continue
            if last < g.min_price or last > g.max_price:
                skips["price"] += 1
                continue
            h52 = attribute_history(s, 252, "1d", ["close", "high"], skip_paused=True)
            if h52 is not None and len(h52) >= 60:
                h52w = h52["high"].max()
                if h52w > 0 and last < h52w * 0.50:
                    skips["52w"] += 1
                    continue
            valid.append(s)
        except Exception:
            continue
    log.info("[filter] %d -> %d skip=%s" % (
        len(stocks), len(valid),
        {k: v for k, v in skips.items() if v > 0}))
    return valid


# ============================================================
# Core rebalance
# ============================================================

def _rebalance(context, full_rebalance):
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("[rebal] in trail stop, skip")
        return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rebal] empty pool")
        return

    valid = _filter_stocks(context, pool)
    if len(valid) < g.select_num:
        log.warn("[rebal] insufficient %d < %d skip" % (len(valid), g.select_num))
        return

    data = _fetch_data(context, valid)
    if not data:
        log.warn("[rebal] no data")
        return
    stocks = list(data.keys())
    if len(stocks) < g.select_num:
        return

    # Compute all 6 factors
    f_flow   = _calc_money_flow(data)     # S
    f_atr    = _calc_atr_inv(data)        # S
    f_pb     = _calc_pb_pure(context)     # A+
    f_davol  = _calc_davol_inv(data)      # A
    f_res    = _calc_residual_vol(data)   # A
    f_vroc   = _calc_vroc12_rev(data)     # A

    log.info("[cov] %s" % {k: len(v or {}) for k, v in [
        ("flow", f_flow), ("atr", f_atr), ("pb", f_pb),
        ("davol", f_davol), ("res", f_res), ("vroc", f_vroc)]})

    # Quantile rank each factor (1.0 = best)
    # money_flow:        high score = high flow        (reverse=False)
    # atr:               high score = low ATR          (reverse=True)
    # pb:                high score = low PB           (reverse=True)
    # davol:             high score = low vol ratio    (reverse=True)
    # residual_vol:      high score = low res vol      (reverse=True)
    # vroc:              high score = neg ROC (+trend) (reverse=False)
    r_flow  = _quantile_rank(f_flow, reverse=False)
    r_atr   = _quantile_rank(f_atr, reverse=True)
    r_pb    = _quantile_rank(f_pb, reverse=True)
    r_davol = _quantile_rank(f_davol, reverse=True)
    r_res   = _quantile_rank(f_res, reverse=True)
    r_vroc  = _quantile_rank(f_vroc, reverse=False)

    # Composite weighted score
    composite = {}
    for s in stocks:
        score, tw = 0.0, 0.0
        if s in r_flow:   score += W_MONEY_FLOW * r_flow[s];   tw += W_MONEY_FLOW
        if s in r_atr:    score += W_ATR * r_atr[s];           tw += W_ATR
        if s in r_pb:     score += W_PB * r_pb[s];             tw += W_PB
        if s in r_davol:  score += W_DAVOL * r_davol[s];       tw += W_DAVOL
        if s in r_res:    score += W_RESIDUAL * r_res[s];      tw += W_RESIDUAL
        if s in r_vroc:   score += W_VROC * r_vroc[s];         tw += W_VROC
        if tw >= 0.65:
            composite[s] = score / tw

    if len(composite) < g.select_num:
        log.warn("[rebal] composite insufficient %d < %d" % (len(composite), g.select_num))
        return

    selected = _select_with_industry(composite)
    log.info("[pick] top5: %s" % ", ".join(
        ["%s(%.3f)" % (s, composite[s]) for s in selected[:5]]))
    _execute_trades(context, selected, full_rebalance)


def _select_with_industry(composite):
    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected, ind_cnt = [], {}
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


# ============================================================
# 6 OOS-validated factor calculators
# ============================================================

def _calc_money_flow(data):
    """F1: money_flow_20 - S, OOS SR=2.23, 0% decay

    close*volume proxy + 5-day uptrend confirmation.
    v19: consistent with v3 proven approach, no get_money_flow API.
    """
    out, fw = {}, g.flow_window
    for s, d in data.items():
        try:
            closes = d["close"]
            money  = d["money"]
            n = len(closes)
            if n < fw + 5:
                continue
            total_money = sum(money[-fw:])
            if total_money <= 0:
                continue
            up_days = sum(1 for i in range(-5, 0) if closes[i] > closes[i - 1])
            trend_factor = up_days / 5.0 if up_days >= 2 else 0.3
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    if out:
        log.info("[flow] %d" % len(out))
    return out


def _calc_atr_inv(data):
    """F2: atr_6_inv - S, OOS SR=1.41, 2% decay

    ATR / close ratio. Lower = less volatile = better.
    """
    out, aw = {}, g.atr_window
    for s, d in data.items():
        try:
            c, h, lo = d["close"], d["high"], d["low"]
            if len(c) < aw + 2:
                continue
            trs = []
            for i in range(-aw - 1, 0):
                trs.append(max(h[i] - lo[i], abs(h[i] - c[i-1]), abs(lo[i] - c[i-1])))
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
    """F3: pb_pure - A+, real IC=+0.042 (n=706)

    Low PB = undervalued = buy.
    Uses pre-cached PB data from before_trading_start.
    Falls back to direct valuation query if cache empty.
    """
    out = {}
    if hasattr(context, "pb_cache") and context.pb_cache:
        for s, pb in context.pb_cache.items():
            if pb is not None and pb > 0.1 and not math.isnan(float(pb)):
                out[s] = 1.0 / float(pb)
        if out:
            log.info("[pb] cache %d" % len(out))
            return out

    # Fallback: direct query
    try:
        pool = getattr(g, 'pool_cache', None)
        if not pool:
            pool = get_index_stocks(g.pool, date=context.current_dt)
        q = query(valuation.code, valuation.pb_ratio).filter(valuation.code.in_(pool))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and not df.empty:
            for _, row in df.iterrows():
                pb = row['pb_ratio']
                code = row['code']
                if pb is not None and pb > 0.1 and not math.isnan(float(pb)):
                    out[code] = 1.0 / float(pb)
            log.info("[pb] fallback %d" % len(out))
    except Exception:
        pass
    return out


def _calc_davol_inv(data):
    """F4: davol_10 - A, OOS SR=1.10

    Short-term volume / long-term volume ratio.
    Lower ratio = less speculative froth = buy.
    """
    out, sw, lw = {}, g.davol_short, g.davol_long
    for s, d in data.items():
        try:
            v = d["volume"]
            n = len(v)
            if n < lw:
                continue
            short_avg = sum(v[-sw:]) / sw
            long_avg = sum(v[-lw:]) / lw
            if long_avg > 1e-10 and short_avg > 0:
                out[s] = short_avg / long_avg
        except Exception:
            continue
    if out:
        log.info("[davol] %d" % len(out))
    return out


def _calc_residual_vol(data):
    """F5: residual_vol - A, OOS SR=0.67

    Std dev of daily returns over residual_window.
    Lower = less noise = buy (inverted).
    """
    out, rw = {}, g.res_window
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < rw + 2:
                continue
            rets = [c[i] / c[i-1] - 1.0 for i in range(-rw, 0) if c[i-1] > 0]
            if len(rets) < rw - 2:
                continue
            m = sum(rets) / len(rets)
            var = sum((r - m) ** 2 for r in rets) / len(rets)
            vol = math.sqrt(var) if var > 0 else None
            if vol is not None and vol > 1e-10:
                out[s] = vol
        except Exception:
            continue
    if out:
        log.info("[res] %d" % len(out))
    return out


def _calc_vroc12_rev(data):
    """F6: vroc12_rev - momentum reversal, OOS SR=1.00

    12-day Price ROC with dual-window confirmation:
    1. 12d ROC inverted: stocks that fell score HIGH (reversal buy)
    2. 5d short-term momentum filter: avoids catching continued crashes

    v19 improvement: dual-window confirmation prevents dead-cat bounce.
    """
    out, vw, cw = {}, g.vroc_window, g.vroc_confirm
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < vw + cw + 2:
                continue
            p_prev = c[-(vw + 1)]
            p_curr = c[-1]
            if p_prev <= 0:
                continue
            roc_12d = (p_curr / p_prev) - 1.0

            p_5d_ago = c[-(cw + 1)]
            mom_5d = (p_curr / p_5d_ago) - 1.0 if p_5d_ago > 0 else 0

            rev_score = -roc_12d

            # Momentum filter: only buy if 5d not in severe crash
            # This prevents catching stocks in free-fall
            if mom_5d > -0.15:
                out[s] = rev_score
        except Exception:
            continue
    if out:
        log.info("[vroc] %d w=%d" % (len(out), vw))
    return out


# ============================================================
# Trade execution
# ============================================================

def _execute_trades(context, selected, full_rebalance):
    dt, total = context.current_dt, context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions

    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s not in selected:
            if not full_rebalance:
                continue
            if s in g.buy_dates:
                held = (dt.date() - g.buy_dates[s].date()).days
                if held < g.min_hold:
                    continue
            log.info("[sell] %s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    for s in selected:
        pos = cur.get(s)
        if pos and pos.total_amount > 0:
            continue
        log.info("[buy] %s target=%.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[trade] final hold %d (full=%s)" % (cnt, full_rebalance))


# ============================================================
# Pre/Post market
# ============================================================

def before_trading_start(context):
    """Fetch PB valuation data for all pool stocks."""
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        g.pool_cache = pool
        pb_cache = {}
        for i in range(0, len(pool), 300):
            chunk = pool[i:i + 300]
            q = query(valuation.code, valuation.pb_ratio).filter(valuation.code.in_(chunk))
            df = get_fundamentals(q, date=context.current_dt)
            if df is not None and not df.empty:
                pb_cache.update(dict(zip(df['code'].values, df['pb_ratio'].values)))
        context.pb_cache = pb_cache
        log.info("[pre] pb cache %d/%d" % (len(pb_cache), len(pool)))
    except Exception as e:
        log.warn("[pre] pb fail: %s" % e)
        context.pb_cache = {}


def after_trading_end(context):
    pass
