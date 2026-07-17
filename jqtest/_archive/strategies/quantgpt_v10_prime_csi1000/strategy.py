# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v10 Prime — 全级因子最优合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v10_prime_csi1000
策略版本:   v10.0
创建日期:   2026-07-03
"""

import math
import numpy as np
import traceback


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"    # CSI1000
SELECT_NUM          = 25

FLOW_WINDOW         = 20
ATR_WINDOW          = 6

MCTS_CORR_WIN       = 20
MCTS_STD_WIN        = 10
MCTS_COV_WIN        = 5
MCTS_COV_DECAY      = 3
MCTS_CORR5_WIN      = 5
MCTS_CORR5_DECAY    = 3

RESIDUAL_WINDOW     = 20
RESIDUAL_MKT_WIN    = 60

DAVOL_SHORT         = 10
DAVOL_LONG          = 20

MIN_PRICE           = 3.0
MAX_PRICE           = 100.0
MIN_TRADE_AMOUNT    = 5000000
MIN_HOLDING_DAYS    = 5
MAX_PER_INDUSTRY    = 4
USE_52W_FILTER      = True
W52_HIGH_THRESHOLD  = 0.65

STOP_LOSS_RATIO     = -0.12
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

REBALANCE_MONTHDAY  = 1
REBALANCE_TIME      = "09:40"

# ============================================================================
# 因子权重 (v10: 6因子 × 4类别)
# ============================================================================
W_MONEY_FLOW        = 0.30     # S级  资金流   OOS SR=2.23
W_LOW_VOL           = 0.20     # S级  低波     OOS SR=1.41
W_MCTS_ENSEMBLE     = 0.20     # B级  量价背离 IS SR=1.93(avg)
W_PB                = 0.10     # A+级 估值     IC=+0.042
W_RESIDUAL_VOL      = 0.10     # A级  残余波动 OOS SR=0.67
W_DAVOL             = 0.10     # A级  量比     OOS SR=1.10

MCTS_SR = [1.97, 1.96, 1.86]
MCTS_W_SUM = sum(MCTS_SR)
W_MCTS1 = MCTS_SR[0] / MCTS_W_SUM
W_MCTS2 = MCTS_SR[1] / MCTS_W_SUM
W_MCTS3 = MCTS_SR[2] / MCTS_W_SUM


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
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s err: %s" % (stock, e))


def initialize(context):
    g.pool             = STOCK_POOL_INDEX
    g.select_num       = SELECT_NUM
    g.flow_window      = FLOW_WINDOW
    g.atr_window       = ATR_WINDOW
    g.mcts_corr_win    = MCTS_CORR_WIN
    g.mcts_std_win     = MCTS_STD_WIN
    g.mcts_cov_win     = MCTS_COV_WIN
    g.mcts_cov_decay   = MCTS_COV_DECAY
    g.mcts_corr5_win   = MCTS_CORR5_WIN
    g.mcts_corr5_decay = MCTS_CORR5_DECAY
    g.res_window       = RESIDUAL_WINDOW
    g.res_mkt_win      = RESIDUAL_MKT_WIN
    g.davol_short      = DAVOL_SHORT
    g.davol_long       = DAVOL_LONG
    g.use_52w          = USE_52W_FILTER
    g.w52_thresh       = W52_HIGH_THRESHOLD
    g.min_hold         = MIN_HOLDING_DAYS
    g.min_price        = MIN_PRICE
    g.max_price        = MAX_PRICE
    g.min_amount       = MIN_TRADE_AMOUNT
    g.sl               = STOP_LOSS_RATIO
    g.trail_sl         = TRAILING_STOP_RATIO
    g.safe_zone        = SAFE_ZONE_REENTER
    g.max_per_ind      = MAX_PER_INDUSTRY
    g.w_flow           = W_MONEY_FLOW
    g.w_vol            = W_LOW_VOL
    g.w_mcts           = W_MCTS_ENSEMBLE
    g.w_pb             = W_PB
    g.w_residual       = W_RESIDUAL_VOL
    g.w_davol          = W_DAVOL
    g.buy_dates        = {}
    g.last_rb_month    = None
    g.peak_values      = {}
    g.portfolio_peak   = None
    g.in_trail_stop    = False
    g.pb_cache         = {}
    g.rebalance_count  = 0

    run_monthly(do_rebalance, monthday=REBALANCE_MONTHDAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 66)
    log.info("[v10 Prime] init OK")
    log.info("pool=%s hold=%d rebal=d%d %s" % (g.pool, g.select_num, REBALANCE_MONTHDAY, REBALANCE_TIME))
    log.info("weights: flow=%.0f%% mcts=%.0f%% atr=%.0f%% pb=%.0f%% res=%.0f%% davol=%.0f%%" % (
        g.w_flow*100, g.w_mcts*100, g.w_vol*100, g.w_pb*100, g.w_residual*100, g.w_davol*100))
    log.info("v10: +residual_vol(SR=0.67) +davol_10(SR=1.10) 6factorsx4cat")
    log.info("=" * 66)


def do_rebalance(context):
    dt = context.current_dt
    if g.last_rb_month == dt.month:
        return
    log.info("=" * 66)
    log.info("[rebal] %s (#%d)" % (dt.strftime("%Y-%m-%d"), g.rebalance_count + 1))
    log.info("=" * 66)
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
            log.warn("[sl] %s %.2f%%" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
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
        log.warn("[trail] dd=%.2f%% peak=%.0f clear!" % (dd * 100, g.portfolio_peak))
        g.in_trail_stop = True
        for stock, pos in list(context.portfolio.positions.items()):
            if pos.total_amount > 0:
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
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    val = context.portfolio.total_value
    ps = ""
    if g.portfolio_peak:
        dd = (val - g.portfolio_peak) / g.portfolio_peak * 100
        ps = " peak=%.0f dd=%.1f%%" % (g.portfolio_peak, dd)
    log.info("[eod] hold=%d val=%.0f%s" % (cnt, val, ps))


def _rebalance(context):
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("[rebal] in trail stop, skip")
        return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rebal] empty pool")
        return
    log.info("[rebal] index %d stocks" % len(pool))

    valid = _filter_stocks(context, pool, dt)
    log.info("[rebal] after filter %d" % len(valid))
    if len(valid) < g.select_num * 1.5:
        log.warn("[rebal] low count %d < %d" % (len(valid), g.select_num * 1.5))
    if len(valid) < g.select_num:
        log.warn("[rebal] insufficient %d < %d skip" % (len(valid), g.select_num))
        return

    data, mkt_data = _fetch_data(context, valid)
    if not data:
        log.warn("[rebal] no data")
        return
    stocks = list(data.keys())
    log.info("[rebal] data ready %d" % len(stocks))

    f_flow  = _calc_money_flow(data)
    f_vol   = _calc_low_volatility(data)
    f_mcts  = _calc_mcts_ensemble(data)
    f_pb    = _calc_pb_pure(data)
    f_res   = _calc_residual_vol(data, mkt_data)
    f_davol = _calc_davol(data)

    cov = {"flow":len(f_flow or {}),"mcts":len(f_mcts or {}),"vol":len(f_vol or {}),
           "pb":len(f_pb or {}),"res":len(f_res or {}),"davol":len(f_davol or {})}
    log.info("[cov] %s" % cov)

    r_flow  = _quantile_rank(f_flow)
    r_mcts  = _quantile_rank(f_mcts, reverse=True)
    r_vol   = _quantile_rank(f_vol, reverse=True)
    r_pb    = _quantile_rank(f_pb, reverse=True)
    r_res   = _quantile_rank(f_res, reverse=True)
    r_davol = _quantile_rank(f_davol)

    composite = {}
    for s in stocks:
        sc = 0.0; tw = 0.0
        if s in r_flow:  sc += g.w_flow * r_flow[s];  tw += g.w_flow
        if s in r_mcts:  sc += g.w_mcts * r_mcts[s];  tw += g.w_mcts
        if s in r_vol:   sc += g.w_vol * r_vol[s];    tw += g.w_vol
        if s in r_pb:    sc += g.w_pb * r_pb[s];      tw += g.w_pb
        if s in r_res:   sc += g.w_residual * r_res[s]; tw += g.w_residual
        if s in r_davol: sc += g.w_davol * r_davol[s]; tw += g.w_davol
        if tw >= 0.60:
            composite[s] = sc / tw

    if len(composite) < g.select_num:
        log.warn("[rebal] composite insufficient %d < %d" % (len(composite), g.select_num))
        return

    selected = _select_with_industry_cap(context, composite)
    log.info("[pick] top5: %s" % ", ".join(selected[:5]))
    _execute_trades(context, selected)


def _get_industry(stock):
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


def _select_with_industry_cap(context, composite):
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


def _calc_money_flow(data):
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
                                    out[s] = t; nv += 1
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
            if len(c) < fw: continue
            tm = sum(c[i]*v[i] for i in range(-fw, 0))
            up = sum(1 for i in range(-5,0) if c[i] > c[i-1])
            tf = up/5.0 if up >= 3 else 0.3
            sc = tm * tf
            if sc > 0: out[s] = sc
        except Exception:
            continue
    return out


def _calc_low_volatility(data):
    out = {}
    aw = g.atr_window
    for s, d in data.items():
        try:
            h = d["high"]; l = d["low"]; c = d["close"]
            if len(c) < aw + 1: continue
            tr = [(h[i]-l[i])/c[i] for i in range(-aw,0) if c[i] > 0]
            if len(tr) < aw - 1: continue
            atr = sum(tr)/len(tr)
            if atr > 0: out[s] = atr
        except Exception:
            continue
    return out


def _calc_mcts_ensemble(data):
    out = {}
    cw=g.mcts_corr_win; sw=g.mcts_std_win
    cw2=g.mcts_cov_win; dc2=g.mcts_cov_decay
    cw3=g.mcts_corr5_win; dc3=g.mcts_corr5_decay
    need = max(cw+sw+5, cw2+dc2+5, cw3+dc3+5)
    for s, d in data.items():
        try:
            c = np.array(d["close"],dtype=np.float64)
            v = np.array(d["volume"],dtype=np.float64)
            n = len(c)
            if n < need: continue
            m1=None
            if np.std(c[-cw:])>1e-10 and np.std(v[-cw:])>1e-10:
                cor = np.corrcoef(c[-cw:],v[-cw:])[0,1]
                sc = np.std(c[-sw:])
                m1 = -(cor * sc / c[-1])
            m2=None
            cv = []
            for i in range(cw2):
                idx = -(dc2+i)
                if idx+1 <= -n: continue
                seg_c = c[idx:idx+cw2]
                seg_v = v[idx:idx+cw2]
                if len(seg_c)>=2:
                    cm = np.mean(seg_c); vm = np.mean(seg_v)
                    cov = np.mean((seg_c-cm)*(seg_v-vm))
                    if not np.isnan(cov): cv.append(cov)
            if len(cv)>=2:
                wgt = np.arange(1,len(cv)+1,dtype=np.float64)
                wgt /= wgt.sum()
                m2 = -np.sum(np.array(cv)*wgt)
            m3=None
            c5=[]
            for i in range(cw3):
                idx = -(dc3+i)
                if idx+1 <= -n: continue
                seg_c=c[idx:idx+cw3]; seg_v=v[idx:idx+cw3]
                if len(seg_c)>=3 and np.std(seg_c)>1e-10 and np.std(seg_v)>1e-10:
                    cr=np.corrcoef(seg_c,seg_v)[0,1]
                    if not np.isnan(cr): c5.append(cr)
            if len(c5)>=2:
                w3=np.arange(1,len(c5)+1,dtype=np.float64); w3/=w3.sum()
                m3=-np.sum(np.array(c5)*w3)
            scs=[]; tw=0.0
            if m1 is not None: scs.append(W_MCTS1*m1); tw+=W_MCTS1
            if m2 is not None: scs.append(W_MCTS2*m2); tw+=W_MCTS2
            if m3 is not None: scs.append(W_MCTS3*m3); tw+=W_MCTS3
            if tw >= max(W_MCTS1,W_MCTS2):
                e = sum(scs)/tw
                if not np.isnan(e) and abs(e)>1e-10: out[s]=e
        except Exception:
            continue
    if out: log.info("[mcts] %d" % len(out))
    return out


def _calc_pb_pure(data):
    out = {}
    pb_cache = getattr(g, 'pb_cache', {})
    for s in data:
        try:
            pb = pb_cache.get(s)
            if pb is not None and pb > 0: out[s] = pb
        except Exception: continue
    return out


def _calc_residual_vol(data, mkt_data):
    out = {}
    rw = g.res_window
    mkt_c = mkt_data.get("close", []) if mkt_data else []
    if len(mkt_c) < rw + 5: return out
    mr = []
    for i in range(min(len(mkt_c)-1, rw+5)):
        if mkt_c[i]>0 and mkt_c[i-1]>0:
            mr.append(mkt_c[i]/mkt_c[i-1]-1.0)
    if len(mr) < rw: return out
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < rw+5: continue
            sr = []
            for i in range(-rw,0):
                if c[i-1]>0: sr.append(c[i]/c[i-1]-1.0)
            if len(sr) < rw-2: continue
            nr = min(len(sr), len(mr))
            res = [sr[i]-mr[i] for i in range(nr)]
            if len(res) < 5: continue
            rv = np.std(res)
            if rv > 1e-10: out[s] = rv
        except Exception: continue
    if out: log.info("[res] %d" % len(out))
    return out


def _calc_davol(data):
    out = {}
    ds=g.davol_short; dl=g.davol_long
    for s, d in data.items():
        try:
            v = d["volume"]
            if len(v) < dl: continue
            as_ = sum(v[-ds:])/ds
            al = sum(v[-dl:])/dl
            if al<=0: continue
            r = as_/al
            if r>0: out[s]=r
        except Exception: continue
    return out


def _filter_stocks(context, stocks, dt):
    cd = get_current_data()
    valid = []
    sk = {"st":0,"pause":0,"limit":0,"price":0,"688":0,"52w":0}
    for s in stocks:
        try:
            if str(s).startswith("688"): sk["688"]+=1; continue
            try: info = cd[s]
            except: info = None
            last = None
            if info is not None:
                if getattr(info,"is_st",False): sk["st"]+=1; continue
                if getattr(info,"paused",False): sk["pause"]+=1; continue
                hl=getattr(info,"high_limit",None)
                ll=getattr(info,"low_limit",None)
                last=getattr(info,"last_price",None)
                if hl and last and last>=hl: sk["limit"]+=1; continue
                if ll and last and last<=ll: sk["limit"]+=1; continue
            if last is None or last<=0:
                try:
                    h=attribute_history(s,1,"1d",["close"],skip_paused=True)
                    if h is not None and len(h)>0: last=float(h["close"].iloc[-1])
                except: last=None
            if last is None or last<=0: continue
            if last<g.min_price or last>g.max_price: sk["price"]+=1; continue
            if g.use_52w:
                try:
                    h52=attribute_history(s,252,"1d",["close","high"],skip_paused=True)
                    if h52 is not None and len(h52)>=60:
                        h52w=h52["high"].max()
                        if h52w>0 and last<h52w*g.w52_thresh: sk["52w"]+=1; continue
                except: pass
            valid.append(s)
        except Exception: continue
    log.info("[filter] %d->%d skip=%s" % (len(stocks), len(valid), {k:v for k,v in sk.items() if v>0}))
    return valid


def _fetch_data(context, stocks):
    if not stocks: return {}, {}
    need = max(g.flow_window+10, g.atr_window+5,
               g.mcts_corr_win+g.mcts_std_win+10,
               g.mcts_cov_win+g.mcts_cov_decay+10,
               g.mcts_corr5_win+g.mcts_corr5_decay+10,
               g.res_window+g.res_mkt_win+10, g.davol_long+5, 260)
    lb = min(need, 365)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lb, "1d", ["close","high","low","volume"], skip_paused=True)
            if h is None or len(h) < max(g.atr_window,g.mcts_corr_win+g.mcts_std_win): continue
            c = h["close"].dropna().values.tolist()
            hi = h["high"].dropna().values.tolist() if "high" in h else c
            lo = h["low"].dropna().values.tolist() if "low" in h else c
            v = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(c)
            if len(c) >= max(g.atr_window,g.mcts_corr_win+g.mcts_std_win,g.res_window+5):
                out[s] = {"close":c,"high":hi,"low":lo,"volume":v}
        except Exception: continue
    log.info("[fetch] %d->%d" % (len(stocks), len(out)))
    mkt = {}
    try:
        ih = attribute_history(g.pool, lb, "1d", ["close"], skip_paused=True)
        if ih is not None and len(ih) >= g.res_window+5:
            mkt["close"] = ih["close"].dropna().values.tolist()
    except Exception: pass
    return out, mkt


def _quantile_rank(d, reverse=False):
    if not d: return {}
    items = sorted(d.items(), key=lambda x: x[1], reverse=not reverse)
    n = len(items)
    if n <= 1: return {k:0.5 for k in d}
    return {k:i/(n-1) for i,(k,_) in enumerate(items)}


def _execute_trades(context, selected):
    dt = context.current_dt
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions

    for s, pos in list(cur.items()):
        if pos.total_amount <= 0: continue
        if s not in selected:
            if s in g.buy_dates:
                held = (dt.date() - g.buy_dates[s].date()).days
                if held < g.min_hold: continue
            log.info("[sell] %s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
        else:
            if s not in g.buy_dates: g.buy_dates[s] = dt

    for s in selected:
        pos = cur.get(s)
        if pos and pos.total_amount > 0: continue
        log.info("[buy] %s target=%.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates: g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[trade] final hold %d" % cnt)


def before_trading_start(context):
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        q = query(valuation.code, valuation.pb_ratio).filter(
            valuation.code.in_(pool[:500]))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and not df.empty:
            context.g.pb_cache = dict(zip(df['code'].values, df['pb_ratio'].values))
            log.info("[pre] pb cache %d" % len(context.g.pb_cache))
    except Exception as e:
        log.warn("[pre] pb fail: %s" % e)
        context.g.pb_cache = {}


def after_trading_end(context):
    pass
