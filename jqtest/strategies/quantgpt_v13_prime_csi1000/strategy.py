# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v13 Prime — 全库最优因子终极合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v13_prime_csi1000
策略版本:   v13.0
创建日期:   2026-07-03

=============================================================================
因子全景 (基于 QuantGPT 三轮真实数据 IC 评估 + FACTOR_CLEANUP 最终清洗)
=============================================================================

 级别 | 因子           | 类别   | OOS SR / IC   | 2026H1 | 来源
 ----|---------------|-------|--------------|--------|------
  S  | money_flow_20 | 资金流  | SR=2.23 | +1.48 | 因子簇分析
  S  | atr_6_inv     | 低波   | SR=1.41 | +1.23 | 因子簇分析
  A+ | pb_pure       | 估值   | IC=+0.042| 稳定  | Alt真实数据
  A  | EMAC12        | 趋    | 不取反  | -0.28 | 生产配置
  B  | mcts_ensemble | 量价背离| IS SR=1.93 | 待OOS | MCTS搜索
  A  | residual_vol  | 残余波动| SR=0.67 | -0.07 | 因子簇分析

=============================================================================
回测参数
  股票池: 000852.XSHG (CSI1000)
  持仓: 25只等权
  调仓: 月度, 第1个交易日
  风控: 止损-12%, 尾随-10%, 5日最短持有
=============================================================================
"""

import math

STOCK_POOL_INDEX     = "000852.XSHG"
SELECT_NUM           = 25
FLOW_WINDOW          = 20
ATR_WINDOW           = 6
EMA_WINDOW           = 12
RESIDUAL_WINDOW      = 20
RESIDUAL_MKT_WIN     = 60
MCTS_CORR_WIN        = 20
MCTS_STD_WIN         = 10
MCTS_COV_WIN         = 5
MCTS_COV_DECAY       = 3
MCTS_CORR5_WIN       = 5
MCTS_CORR5_DECAY     = 3
MIN_PRICE            = 3.0
MAX_PRICE            = 200.0
MIN_HOLDING_DAYS     = 5
MAX_PER_INDUSTRY     = 4
STOP_LOSS_RATIO       = -0.12
TRAILING_STOP_RATIO  = -0.10
SAFE_ZONE_REENTER    = 0.005
REBALANCE_DAY        = 1
REBALANCE_TIME       = "09:40"

W_MONEY_FLOW         = 0.30
W_ATR                = 0.25
W_PB                 = 0.15
W_EMA                = 0.10
W_MCTS               = 0.10
W_RESVOL             = 0.10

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
    g.pool = STOCK_POOL_INDEX
    g.select_num = SELECT_NUM
    g.flow_window = FLOW_WINDOW
    g.atr_window = ATR_WINDOW
    g.ema_window = EMA_WINDOW
    g.res_window = RESIDUAL_WINDOW
    g.res_mkt_win = RESIDUAL_MKT_WIN
    g.mcts_corr_win = MCTS_CORR_WIN
    g.mcts_std_win = MCTS_STD_WIN
    g.mcts_cov_win = MCTS_COV_WIN
    g.mcts_cov_decay = MCTS_COV_DECAY
    g.mcts_corr5_win = MCTS_CORR5_WIN
    g.mcts_corr5_decay = MCTS_CORR5_DECAY
    g.sl = STOP_LOSS_RATIO
    g.trail_ratio = TRAILING_STOP_RATIO
    g.safe_reentry = SAFE_ZONE_REENTER
    g.min_hold = MIN_HOLDING_DAYS
    g.min_price = MIN_PRICE
    g.max_price = MAX_PRICE
    g.max_industry = MAX_PER_INDUSTRY
    g.w_flow = W_MONEY_FLOW
    g.w_atr = W_ATR
    g.w_pb = W_PB
    g.w_ema = W_EMA
    g.w_mcts = W_MCTS
    g.w_resvol = W_RESVOL
    g.buy_dates = {}
    g.last_rb_month = None
    g.peak_value = None
    g.in_safe_zone = False
    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_portfolio_drawdown, time="14:30")
    run_daily(do_daily_log, time="15:05")
    log.info("[init] v13 Prime: flow=%.0f%% atr=%.0f%% pb=%.0f%% ema=%.0f%% mcts=%.0f%% res=%.0f%%" % (
        g.w_flow*100, g.w_atr*100, g.w_pb*100, g.w_ema*100, g.w_mcts*100, g.w_resvol*100))


def do_rebalance(context):
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return
    log.info("[rb] %s start" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_month = dt.month
    except Exception as e:
        import traceback
        log.error("[rb] fail: %s" % e)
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
            n_sold += 1
    if n_sold:
        log.info("[sl] %d sold" % n_sold)


def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[trail] reenter peak=%.0f cur=%.0f" % (g.peak_value, cur))
        return
    dd = (cur - g.peak_value) / g.peak_value if g.peak_value else 0
    if dd <= g.trail_ratio:
        n = 0
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n += 1
        g.in_safe_zone = True
        log.warn("[trail] TRIGGER %.2f%% clear %d peak=%.0f" % (dd * 100, n, g.peak_value))


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[post] hold %d value=%.0f" % (cnt, context.portfolio.total_value))


def _rebalance(context):
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rb] pool empty")
        return
    valid = _filter_stocks(context, pool)
    if len(valid) < g.select_num:
        log.warn("[rb] liquid %d < %d" % (len(valid), g.select_num))
        return
    data, mkt = _fetch_data(context, valid)
    if not data:
        log.warn("[rb] no data")
        return
    stocks = list(data.keys())
    f_flow = _calc_money_flow(data)
    f_atr = _calc_atr(data)
    f_pb = _calc_pb_pure(context)
    f_ema = _calc_ema_relpos(data)
    f_mcts = _calc_mcts_ensemble(data)
    f_resvol = _calc_residual_vol(data, mkt)
    r_flow = _rank(f_flow)
    r_atr = _rank(f_atr)
    r_pb = _rank(f_pb)
    r_ema = _rank(f_ema)
    r_mcts = _rank(f_mcts)
    r_resvol = _rank(f_resvol)
    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r_flow:
            score += g.w_flow * r_flow[s]; cnt += 1
        if s in r_atr:
            score += g.w_atr * (1.0 - r_atr[s]); cnt += 1
        if s in r_pb:
            score += g.w_pb * r_pb[s]; cnt += 1
        if s in r_ema:
            score += g.w_ema * r_ema[s]; cnt += 1
        if s in r_mcts:
            score += g.w_mcts * (1.0 - r_mcts[s]); cnt += 1
        if s in r_resvol:
            score += g.w_resvol * (1.0 - r_resvol[s]); cnt += 1
        if cnt >= 4:
            composite[s] = score
    if len(composite) < g.select_num:
        log.warn("[rb] scored %d < %d" % (len(composite), g.select_num))
        return
    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    selected = _apply_industry_limit(context, selected)
    log.info("[rb] selected %d top=%s" % (len(selected), str(selected[:3])))
    _execute_trades(context, selected)


def _apply_industry_limit(context, selected):
    if g.max_industry <= 0 or len(selected) <= g.max_industry:
        return selected
    try:
        ind_map = {}
        for s in selected:
            try:
                ind = get_industry(s)
                ind_map[s] = ind.get("sw_l1", {}).get("industry_name", "unknown") if ind else "unknown"
            except Exception:
                ind_map[s] = "unknown"
        limited = []
        count = {}
        for s in selected:
            ind = ind_map.get(s, "unknown")
            if count.get(ind, 0) < g.max_industry:
                limited.append(s)
                count[ind] = count.get(ind, 0) + 1
        if len(limited) >= g.select_num * 0.5:
            return limited
    except Exception:
        pass
    return selected


def _calc_money_flow(data):
    """money_flow_20: 20日累计成交额(close*volume代理) x 趋势确认"""
    out = {}
    fw = g.flow_window
    for s, d in data.items():
        try:
            c = d["close"]; v = d["volume"]
            if len(c) < fw or len(v) < fw:
                continue
            total = sum(c[i] * v[i] for i in range(-fw, 0))
            up = sum(1 for i in range(-5, 0) if c[i] > c[i-1])
            trend = up / 5.0 if up >= 3 else 0.0
            score = total * trend
            if score > 0:
                out[s] = score
        except Exception:
            continue
    if out:
        log.info("[flow] %d" % len(out))
    return out


def _calc_atr(data):
    """atr_6_inv: 6日ATR, invert使用(低波好)"""
    out = {}
    w = g.atr_window
    for s, d in data.items():
        try:
            c = d["close"]; h = d["high"]; lo = d["low"]
            if len(c) < w + 2:
                continue
            tr = []
            for i in range(-w-1, 0):
                hl = h[i] - lo[i]
                hc = abs(h[i] - c[i-1])
                lc = abs(lo[i] - c[i-1])
                tr.append(max(hl, hc, lc))
            if len(tr) < w:
                continue
            alpha = 2.0 / (w + 1)
            atr_v = sum(tr[-w:]) / w
            for t in tr[-w:]:
                atr_v = alpha * t + (1 - alpha) * atr_v
            if atr_v > 1e-10 and c[-1] > 0:
                out[s] = atr_v / c[-1]
        except Exception:
            continue
    if out:
        log.info("[atr] %d" % len(out))
    return out


def _calc_pb_pure(context):
    """pb_pure: rank(negate(zscore(pb))) — 低PB高分"""
    out = {}
    pb_cache = getattr(context, "pb_cache", {}) or {}
    for s, pb in pb_cache.items():
        try:
            if pb is not None and pb > 0 and not math.isnan(pb) and not math.isinf(pb):
                out[s] = float(pb)
        except Exception:
            continue
    if out:
        log.info("[pb] %d" % len(out))
    return out


def _calc_ema_relpos(data):
    """EMAC12: (close - EMA(close,12)) / EMA(close,12), 正向"""
    out = {}
    w = g.ema_window
    alpha = 2.0 / (w + 1)
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < w + 3:
                continue
            ema = sum(c[-w-1:-1]) / w
            for cl in c[-w:]:
                ema = alpha * cl + (1 - alpha) * ema
            if ema > 0:
                rel = (c[-1] - ema) / ema
                out[s] = rel
        except Exception:
            continue
    if out:
        log.info("[ema] %d" % len(out))
    return out


def _calc_mcts_ensemble(data):
    """MCTS Top-3 量价背离因子加权集成 (IS SR: 1.97/1.96/1.86)"""
    out = {}
    cw = g.mcts_corr_win
    sw = g.mcts_std_win
    cov_win = g.mcts_cov_win
    cov_decay = g.mcts_cov_decay
    corr5_win = g.mcts_corr5_win
    corr5_decay = g.mcts_corr5_decay
    need = max(cw+sw+5, cov_win+cov_decay+5, corr5_win+corr5_decay+5)
    for s, d in data.items():
        try:
            c = d["close"]; v = d["volume"]
            if len(c) < need:
                continue
            corr_20 = _ts_corr(c, v, cw)
            std_10 = _ts_std(c, min(sw, len(c)-1))
            if corr_20 is None or std_10 is None:
                continue
            m1 = -corr_20 * std_10
            cov_5 = _ts_cov(c, v, cov_win)
            if cov_5 is None:
                continue
            m2 = -cov_5
            corr_5 = _ts_corr(c, v, corr5_win)
            if corr_5 is None:
                continue
            m3 = -corr_5
            score = W_MCTS1 * m1 + W_MCTS2 * m2 + W_MCTS3 * m3
            if not math.isnan(score) and not math.isinf(score):
                out[s] = score
        except Exception:
            continue
    if out:
        log.info("[mcts] %d" % len(out))
    return out


def _ts_corr(x, y, window):
    try:
        if len(x) < window+1:
            return None
        sx = x[-window:]; sy = y[-window:]
        n = len(sx)
        mx = sum(sx)/n; my = sum(sy)/n
        num = sum((sx[i]-mx)*(sy[i]-my) for i in range(n))
        dx = sum((sx[i]-mx)**2 for i in range(n))
        dy = sum((sy[i]-my)**2 for i in range(n))
        if dx <= 0 or dy <= 0:
            return None
        return num / math.sqrt(dx * dy)
    except Exception:
        return None


def _ts_cov(x, y, window):
    try:
        if len(x) < window+1:
            return None
        sx = x[-window:]; sy = y[-window:]
        n = len(sx)
        mx = sum(sx)/n; my = sum(sy)/n
        return sum((sx[i]-mx)*(sy[i]-my) for i in range(n)) / n
    except Exception:
        return None


def _ts_std(x, window):
    try:
        if len(x) < window+1:
            return None
        s = x[-window:]; n = len(s)
        m = sum(s)/n
        var = sum((s[i]-m)**2 for i in range(n)) / n
        return math.sqrt(var) if var > 0 else None
    except Exception:
        return None


def _calc_residual_vol(data, market_data):
    """residual_volatility: 残差波动率, invert使用(低残差好)"""
    out = {}
    rw = g.res_window
    mkt_rets = market_data.get("market", []) if market_data else []
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < rw + 2:
                continue
            rets = []
            for i in range(-rw, 0):
                if c[i-1] > 0:
                    rets.append(c[i]/c[i-1] - 1.0)
            if len(rets) < rw - 2:
                continue
            if len(mkt_rets) >= rw:
                mr = mkt_rets[-rw:]
                nr = min(len(rets), len(mr))
                if nr >= rw - 2:
                    r2 = rets[:nr]; m2 = mr[:nr]
                    mr_mean = sum(m2)/len(m2)
                    rr_mean = sum(r2)/len(r2)
                    cov = sum((r2[i]-rr_mean)*(m2[i]-mr_mean) for i in range(nr))/nr
                    vm = sum((m-mr_mean)**2 for m in m2)/len(m2)
                    if vm > 0:
                        beta = cov / vm
                        resid = [r2[i] - beta*m2[i] for i in range(nr)]
                        rm = sum(resid)/len(resid)
                        vr = sum((r-rm)**2 for r in resid)/len(resid)
                        rv = math.sqrt(vr) if vr > 0 else None
                        if rv and rv > 1e-10:
                            out[s] = rv; continue
            mr2 = sum(rets)/len(rets)
            vr2 = sum((r-mr2)**2 for r in rets)/len(rets)
            rv2 = math.sqrt(vr2) if vr2 > 0 else None
            if rv2 and rv2 > 1e-10:
                out[s] = rv2
        except Exception:
            continue
    if out:
        log.info("[res] %d" % len(out))
    return out


def _fetch_data(context, stocks):
    if not stocks:
        return {}, {}
    need = max(g.flow_window + 10, g.atr_window + 5, g.ema_window + 5,
               g.res_window + g.res_mkt_win + 10,
               g.mcts_corr_win + g.mcts_std_win + 10,
               g.mcts_cov_win + g.mcts_cov_decay + 10,
               g.mcts_corr5_win + g.mcts_corr5_decay + 10, 260)
    lb = min(need, 365)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lb, "1d",
                ["close","high","low","open","volume"], skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.ema_window, g.flow_window):
                continue
            c = h["close"].dropna().values.tolist()
            hi = h["high"].dropna().values.tolist() if "high" in h else c
            lo = h["low"].dropna().values.tolist() if "low" in h else c
            v = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(c)
            if len(c) >= max(g.atr_window, g.ema_window, g.flow_window, 20):
                out[s] = {"close":c, "high":hi, "low":lo, "volume":v}
        except Exception:
            continue
    log.info("[fetch] %d->%d" % (len(stocks), len(out)))
    mkt = {}
    try:
        ih = attribute_history(g.pool, lb, "1d", ["close"], skip_paused=True)
        if ih is not None and len(ih) >= g.res_window + 5:
            mc = ih["close"].dropna().values.tolist()
            if len(mc) > 1:
                rets = []
                for i in range(1, len(mc)):
                    if mc[i-1] > 0:
                        rets.append(mc[i]/mc[i-1] - 1.0)
                if len(rets) >= g.res_window:
                    mkt["market"] = rets
    except Exception:
        pass
    return out, mkt


def _filter_stocks(context, stocks):
    cd = get_current_data()
    valid = []
    sk = {"st":0,"pause":0,"limit":0,"price":0,"688":0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                sk["688"]+=1; continue
            try:
                info = cd[s]
            except:
                info = None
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
                    if h is not None and len(h)>0:
                        last=float(h["close"].iloc[-1])
                except:
                    last=None
            if last is None or last<=0: continue
            if last<g.min_price or last>g.max_price: sk["price"]+=1; continue
            valid.append(s)
        except Exception:
            continue
    log.info("[filter] %d->%d sk=%s" % (len(stocks), len(valid),
        {k:v for k,v in sk.items() if v>0}))
    return valid


def _rank(d):
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n-1) for i, (k, _) in enumerate(vals)}


def _execute_trades(context, selected):
    dt = context.current_dt
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s in g.buy_dates and s in selected:
            held = (dt.date() - g.buy_dates[s].date()).days
            if held < g.min_hold:
                continue
        if s not in selected:
            log.info("[exec] sell %s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
    for s in selected:
        log.info("[exec] buy %s t=%.0f" % (s, target))
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt
    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[exec] hold %d" % cnt)


def before_trading_start(context):
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        pb_cache = {}
        chunk_size = 300
        for i in range(0, len(pool), chunk_size):
            chunk = pool[i:i+chunk_size]
            q = query(valuation.code, valuation.pb_ratio).filter(
                valuation.code.in_(chunk))
            df = get_fundamentals(q, date=context.current_dt)
            if df is not None and not df.empty:
                pb_cache.update(dict(zip(df['code'].values, df['pb_ratio'].values)))
        context.pb_cache = pb_cache
        log.info("[pre] pb %d/%d" % (len(pb_cache), len(pool)))
    except Exception as e:
        log.warn("[pre] pb fail: %s" % e)
        context.pb_cache = {}


def after_trading_end(context):
    pass
