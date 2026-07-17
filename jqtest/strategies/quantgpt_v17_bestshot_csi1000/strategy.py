# -*- coding: utf-8 -*-
'''
=============================================================================
QuantGPT v17 BestShot --- Only OOS-validated factors (CSI1000)
=============================================================================
Strategy: quantgpt_v17_bestshot_csi1000
Version: v17.0, 2026-07-03

Factor profile (from 3-round real-data IC eval + OOS walk-forward +
              FACTOR_CLEANUP final cleaning, 29/2948 factors kept)

 S  | money_flow_20  | Money flow  | SR=2.23, 0% decay | JQ moneyflow API
 S  | atr_6_inv      | Low vol     | SR=1.41, 2% decay | attribute_history
 A+ | pb_pure        | Valuation   | IC=+0.042 (real)  | valuation.pb_ratio
 A  | davol_10       | Volume      | SR=1.10, OOS val  | volume ratio
 A  | residual_vol   | Residual vol| SR=0.67           | close returns

Weight: money_flow(38%) + atr_6_inv(22%) + pb_pure(15%) +
        davol_10(15%) + residual_vol(10%)

All weights based on OOS Sharpe/IC ratio, only OOS-validated factors
'''


import math
import traceback

# ============================================================
# Window params
# ============================================================
STOCK_POOL_INDEX   = "000852.XSHG"
SELECT_NUM         = 25
FLOW_WINDOW        = 20
ATR_WINDOW         = 6
RESIDUAL_WINDOW    = 20
DAVOL_SHORT        = 10
DAVOL_LONG         = 60

# Risk management
MIN_PRICE          = 3.0
MAX_PRICE          = 200.0
MIN_HOLDING_DAYS   = 5
MAX_PER_INDUSTRY   = 4
STOP_LOSS_RATIO    = -0.12
TRAILING_STOP_RATIO= -0.10
SAFE_ZONE_REENTER  = 0.005
REBALANCE_DAY      = 1
REBALANCE_TIME     = "09:40"

# Factor weights (OOS Sharpe / IC proportional)
W_MONEY_FLOW       = 0.38
W_ATR              = 0.22
W_PB               = 0.15
W_DAVOL            = 0.15
W_RESIDUAL         = 0.10


# ============================================================
# Order helpers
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
    except Exception as e:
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
    if not d:
        return {}
    items = sorted(d.items(), key=lambda x: x[1], reverse=not reverse)
    n = len(items)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(items)}


def _ts_std(x, window):
    try:
        s = x[-window:]
        n = len(s)
        if n < 2:
            return None
        m = sum(s) / n
        var = sum((v - m) ** 2 for v in s) / n
        return math.sqrt(var) if var > 0 else None
    except Exception:
        return None


def _ts_corr(x, y, window):
    try:
        sx = x[-window:]
        sy = y[-window:]
        n = len(sx)
        if n < 3:
            return None
        mx = sum(sx) / n
        my = sum(sy) / n
        num = sum((sx[i] - mx) * (sy[i] - my) for i in range(n))
        dx = sum((sx[i] - mx) ** 2 for i in range(n))
        dy = sum((sy[i] - my) ** 2 for i in range(n))
        if dx <= 0 or dy <= 0:
            return None
        return num / math.sqrt(dx * dy)
    except Exception:
        return None


# ============================================================
# Init
# ============================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.flow_window     = FLOW_WINDOW
    g.atr_window      = ATR_WINDOW
    g.res_window      = RESIDUAL_WINDOW
    g.davol_short     = DAVOL_SHORT
    g.davol_long      = DAVOL_LONG
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.sl              = STOP_LOSS_RATIO
    g.trail_sl        = TRAILING_STOP_RATIO
    g.safe_zone       = SAFE_ZONE_REENTER
    g.max_per_ind     = MAX_PER_INDUSTRY

    g.buy_dates       = {}
    g.last_rb_month   = None
    g.portfolio_peak  = None
    g.in_trail_stop   = False
    g.rebalance_count = 0

    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 72)
    log.info("[v17] init OK")
    log.info("pool=%s hold=%d" % (g.pool, g.select_num))
    log.info("weights: flow=%.0f%% atr=%.0f%% pb=%.0f%% davol=%.0f%% res=%.0f%%" %
             (W_MONEY_FLOW*100, W_ATR*100, W_PB*100, W_DAVOL*100, W_RESIDUAL*100))
    log.info("ALL 5 FACTORS OOS-VALIDATED | Drop: mcts_top1(IS-only) | Add: davol_10(OOS)")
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
        _rebalance(context)
        g.last_rb_month = dt.month
        g.rebalance_count += 1
        log.info("[rebal] done (#%d)" % g.rebalance_count)
    except Exception as e:
        log.error("[rebal] fail: %s" % e)
        log.error(traceback.format_exc())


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
        log.warn("[trail] dd=%.2f%% clear!" % (dd*100))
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
# Data fetch & filter
# ============================================================

def _fetch_data(context, stocks):
    if not stocks:
        return {}
    need = max(260, g.flow_window + 10, g.atr_window + 5, g.res_window + 10,
               g.davol_long + 5)
    lb = min(need, 365)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lb, "1d",
                ["close", "high", "low", "volume"], skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.flow_window, 20):
                continue
            c = h["close"].dropna().values.tolist()
            hi = h["high"].dropna().values.tolist() if "high" in h else c
            lo = h["low"].dropna().values.tolist() if "low" in h else c
            v = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(c)
            if len(c) >= max(g.atr_window, g.flow_window, g.res_window + 5):
                out[s] = {"close": c, "high": hi, "low": lo, "volume": v}
        except Exception:
            continue
    log.info("[fetch] %d->%d" % (len(stocks), len(out)))
    return out


def _filter_stocks(context, stocks):
    cd = get_current_data()
    valid = []
    skips = {"st": 0, "pause": 0, "limit": 0, "price": 0, "688": 0, "52w": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                skips["688"] += 1; continue
            info = cd[s] if s in cd else None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    skips["st"] += 1; continue
                if getattr(info, "paused", False):
                    skips["pause"] += 1; continue
                hl, ll = getattr(info, "high_limit", None), getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl:
                    skips["limit"] += 1; continue
                if ll and last and last <= ll:
                    skips["limit"] += 1; continue
            if last is None or last <= 0:
                h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    last = float(h["close"].iloc[-1])
            if last is None or last <= 0:
                continue
            if last < g.min_price or last > g.max_price:
                skips["price"] += 1; continue
            h52 = attribute_history(s, 252, "1d", ["close","high"], skip_paused=True)
            if h52 is not None and len(h52) >= 60:
                h52w = h52["high"].max()
                if h52w > 0 and last < h52w * 0.50:
                    skips["52w"] += 1; continue
            valid.append(s)
        except Exception:
            continue
    log.info("[filter] %d->%d skip=%s" % (
        len(stocks), len(valid),
        {k: v for k, v in skips.items() if v > 0}))
    return valid


# ============================================================
# Main rebalance
# ============================================================

def _rebalance(context):
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("[rebal] in trail stop, skip"); return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rebal] empty pool"); return

    valid = _filter_stocks(context, pool)
    if len(valid) < g.select_num:
        log.warn("[rebal] insufficient %d < %d skip" % (len(valid), g.select_num))
        return

    data = _fetch_data(context, valid)
    if not data:
        log.warn("[rebal] no data"); return
    stocks = list(data.keys())
    if len(stocks) < g.select_num:
        return

    # Compute 5 factors
    f_flow = _calc_money_flow(data)
    f_atr = _calc_atr_inv(data)
    f_pb = _calc_pb_pure(context)
    f_davol = _calc_davol_inv(data)
    f_res = _calc_residual_vol(data)

    log.info("[cov] %s" % {k: len(v or {}) for k, v in [
        ("flow", f_flow), ("atr", f_atr), ("pb", f_pb),
        ("davol", f_davol), ("res", f_res)]})

    # Quantile rank (high score = good)
    r_flow = _quantile_rank(f_flow, reverse=True)
    r_atr = _quantile_rank(f_atr, reverse=False)
    r_pb = _quantile_rank(f_pb, reverse=True)
    r_davol = _quantile_rank(f_davol, reverse=False)
    r_res = _quantile_rank(f_res, reverse=False)

    # Composite score
    composite = {}
    for s in stocks:
        score, tw = 0.0, 0.0
        if s in r_flow:  score += W_MONEY_FLOW * r_flow[s]; tw += W_MONEY_FLOW
        if s in r_atr:   score += W_ATR * r_atr[s];         tw += W_ATR
        if s in r_pb:    score += W_PB * r_pb[s];           tw += W_PB
        if s in r_davol: score += W_DAVOL * r_davol[s];     tw += W_DAVOL
        if s in r_res:   score += W_RESIDUAL * r_res[s];    tw += W_RESIDUAL
        if tw >= 0.75:
            composite[s] = score / tw

    if len(composite) < g.select_num:
        log.warn("[rebal] composite insufficient %d < %d" % (len(composite), g.select_num))
        return

    selected = _select_with_industry(composite)
    log.info("[pick] top5: %s" % ", ".join(
        ["%s(%.3f)" % (s, composite[s]) for s in selected[:5]]))
    _execute_trades(context, selected)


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
# 5 factor calculators
# ============================================================

def _calc_money_flow(data):
    out, fw, sl = {}, g.flow_window, list(data.keys())
    if sl and len(sl) <= 2000:
        try:
            mf = get_money_flow(sl, fw, fields=['net_mf_amount'])
            if mf is not None and len(mf) > 0:
                nv = 0
                for s in sl:
                    try:
                        if s in mf:
                            t = mf[s]['net_mf_amount'].sum()
                            if t > 0:
                                out[s], nv = t, nv + 1
                    except Exception:
                        continue
                if nv >= 5:
                    log.info("[flow] api %d" % nv); return out
        except Exception:
            pass
    log.info("[flow] proxy")
    for s, d in data.items():
        try:
            c, v = d["close"], d["volume"]
            if len(c) < fw or len(v) < fw:
                continue
            tm = sum(c[i] * v[i] for i in range(-fw, 0))
            if tm > 0:
                out[s] = tm
        except Exception:
            continue
    return out


def _calc_atr_inv(data):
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
    if out: log.info("[atr] %d" % len(out))
    return out


def _calc_pb_pure(context):
    out = {}
    for s, pb in getattr(context, "pb_cache", {}).items():
        if pb is not None and pb > 0 and not math.isnan(pb):
            if pb > 0.1:
                out[s] = 1.0 / float(pb)
    if out: log.info("[pb] %d" % len(out))
    return out


def _calc_davol_inv(data):
    """davol_10: 10d avg vol / 60d avg vol, inverted (A-grade, SR=1.10 OOS)
    Prefer stocks with low relative volume (low speculative froth)."""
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
                ratio = short_avg / long_avg
                out[s] = ratio
        except Exception:
            continue
    if out: log.info("[davol] %d sw=%d lw=%d" % (len(out), sw, lw))
    return out

def _calc_residual_vol(data):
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
    if out: log.info("[res] %d" % len(out))
    return out


# ============================================================
# Trade execution
# ============================================================

def _execute_trades(context, selected):
    dt, total = context.current_dt, context.portfolio.total_value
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


# ============================================================
# Pre/Post market
# ============================================================

def before_trading_start(context):
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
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
