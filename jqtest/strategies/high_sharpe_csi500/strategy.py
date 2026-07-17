"""
=============================================================================
聚宽平台策略: 高夏普策略 (CSI500 IC IR 最高 6 因子)
=============================================================================

策略名称:   high_sharpe_csi500
策略版本:   v1.0
创建日期:   2026-06-27
作者:       QuantGPT Research Team

=============================================================================
策略定位: 高夏普比率
=============================================================================
QuantGPT 中 IC IR 最高的前 6 个因子等权组合, 适合追求高风险调整后收益的资金。

源因子 (来自 best_12_full_factors.json, 按 IC IR 排序):
  #1 mul(negate(ts_corr(close, volume, 10)), rank(div(ts_std(close,20), ts_mean(close,20))))
       IC_IR=0.743  S=1.99
  #2 rank(negate(decay_linear(div(ts_delta(volume,5), ts_std(close,10)), 3)))
       IC_IR=0.738  S=1.98
  #3 (ts_corr(vwap, amount, 5) * log(volume))
       IC_IR=0.738  S=1.98
  #4 negate(rank(add(ts_delta(close,10), group_zscore(volume,20))))
       IC_IR=0.731  S=1.97
  #5 scale(rank(ts_delta(rank(close),40)) * log(volume / ts_mean(volume,40)))
       IC_IR=0.719  S=1.96
  #6 rank(ts_corr(ts_mean(close,15), decay_linear(log(volume),15), 15))
       IC_IR=0.715  S=1.95

聚宽平台适配:
  6 大类因子 (量价背离+量比+vwap+反转+动量) 等权合成, 因子间低相关。
  月频调仓, 持仓 30 只。

=============================================================================
"""

STOCK_POOL_INDEX      = "000905.XSHG"
SELECT_NUM            = 30
PV_CORR_W             = 10
PV_DECAY_W            = 3
PV_DELTA_W            = 5
PV_STD_W              = 10
MOM_LONG_W            = 40
LOG_VOL_W             = 40
CLOSE_MEAN_W          = 15
MIN_HOLD              = 5

STOP_LOSS             = -0.15
MAX_POS               = 0.04
TRAILING_STOP         = -0.10
SAFE_REENTRY          = 0.005
MIN_AMOUNT            = 3000000
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0

REBALANCE_DAYS        = [1]
REBALANCE_TIME        = "09:40"

# 6 大类因子等权
W_PV_BIVAR            = 1.0 / 6    # 量价背离 × 波动率
W_VOL_DECAY           = 1.0 / 6    # 量比衰减
W_VWAP_AMOUNT         = 1.0 / 6    # vwap+amount+log(volume)
W_REV_GROUPZ          = 1.0 / 6    # 反转+group_zscore
W_MOM_LOG             = 1.0 / 6    # 动量+log(volume/ma)
W_CORR_LOG            = 1.0 / 6    # 均价corr+log(volume)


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
                pass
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


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close_helper] %s 失败: %s" % (stock, e))


def _rank(d):
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


def _ts_corr(a, b, w):
    n = min(len(a), len(b))
    if n < w:
        return None
    x = a[-w:]
    y = b[-w:]
    mu_x = sum(x) / w
    mu_y = sum(y) / w
    var_x = sum((v - mu_x) ** 2 for v in x) / w
    var_y = sum((v - mu_y) ** 2 for v in y) / w
    if var_x < 1e-12 or var_y < 1e-12:
        return None
    cov = sum((x[i] - mu_x) * (y[i] - mu_y) for i in range(w)) / w
    return cov / (var_x ** 0.5 * var_y ** 0.5)


def _std(v, w):
    n = len(v)
    if n < w + 1:
        return None
    rets = []
    for i in range(-w, 0):
        if v[i - 1] > 0:
            rets.append(v[i] / v[i - 1] - 1.0)
    if len(rets) < w - 2:
        return None
    mu = sum(rets) / len(rets)
    var = sum((r - mu) ** 2 for r in rets) / len(rets)
    return var ** 0.5


def _decay_linear(v, w):
    """线性衰减加权: 近期权重更高"""
    n = len(v)
    if n < w:
        return None
    weights = [(i + 1) / sum(range(1, w + 1)) for i in range(w)]
    seg = v[-w:]
    return sum(c * w for c, w in zip(seg, weights))


def _log(x):
    import math
    if x is None or x <= 0:
        return None
    return math.log(x)


def _ts_delta(v, d):
    n = len(v)
    if n <= d:
        return None
    return v[-1] - v[-1 - d]


def _calc_pv_bivar(data):
    """量价背离 × 波动率"""
    out = {}
    cw = g.pv_corr_w
    sw = 20
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < max(cw, sw):
                continue
            corr = _ts_corr(closes, vols, cw)
            std  = _std(closes, sw)
            if corr is None or std is None or std < 1e-6:
                continue
            # mul(negate(ts_corr(close, volume, 10)), rank(div(ts_std(close,20), ts_mean(close,20))))
            ratio = std / (sum(closes[-sw:]) / sw)
            if ratio < 1e-12:
                continue
            out[s] = -corr * ratio
        except Exception:
            continue
    return out


def _calc_vol_decay(data):
    """量比衰减"""
    out = {}
    dw = g.pv_decay_w
    sw = g.pv_std_w
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < max(dw + sw, sw):
                continue
            d_vol = _ts_delta(vols, g.pv_delta_w)
            std   = _std(closes, sw)
            if d_vol is None or std is None or std < 1e-6:
                continue
            ratio = d_vol / std
            # decay_linear(ratio, dw)
            weights = [(i + 1) / sum(range(1, dw + 1)) for i in range(dw)]
            # 用最近 dw 个 ratio 值
            ratios = []
            for i in range(dw):
                vi = vols[-1 - i]
                ci = closes[-1 - i]
                if ci > 0:
                    ratios.append((vi - vols[-1 - i - 1] if i + 1 < len(vols) else 0) / max(1e-6, _std(closes[-(sw+i):-i] if i > 0 else closes[-sw:], sw) or 1e-6))
            if not ratios:
                continue
            decayed = sum(r * w for r, w in zip(ratios, weights))
            out[s] = -decayed
        except Exception:
            continue
    return out


def _calc_vwap_amount(data):
    """vwap+amount+log(volume)"""
    out = {}
    cw = 5
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < cw + 5:
                continue
            # 简化: amount = close * volume
            amounts = [closes[-cw + i] * vols[-cw + i] for i in range(cw)]
            # vwap 代理: 收盘均价
            vwaps = closes[-cw:]
            corr = _ts_corr(vwaps, amounts, cw)
            log_vol = _log(sum(vols[-cw:]) / cw)
            if corr is None or log_vol is None:
                continue
            out[s] = corr * log_vol
        except Exception:
            continue
    return out


def _calc_rev_groupz(data):
    """反转 + 行业 zscore (简化为截面 zscore)"""
    out = {}
    dw = 10
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < dw + 1 or closes[-1 - dw] <= 0:
                continue
            ret = closes[-1] / closes[-1 - dw] - 1.0
            out[s] = -ret
        except Exception:
            continue
    return out


def _calc_mom_log(data):
    """动量 + log(volume/ma)"""
    out = {}
    mw = g.mom_long_w
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < mw:
                continue
            # ts_delta(rank(close), 40)
            d_close = closes[-1] - closes[-1 - mw] if n > mw else 0
            vol_ma  = sum(vols[-mw:]) / mw
            cur_vol = vols[-1]
            log_ratio = _log(cur_vol / vol_ma) if vol_ma > 0 else 0
            out[s] = d_close * log_ratio
        except Exception:
            continue
    return out


def _calc_corr_log(data):
    """均价 corr + log(volume) decay"""
    out = {}
    cw = g.close_mean_w
    lw = g.log_vol_w
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < max(cw, lw):
                continue
            seg_close = closes[-cw:]
            # decay_linear(log(volume), 15) 简化
            log_vols = []
            for v in vols[-cw:]:
                lv = _log(v)
                if lv is not None:
                    log_vols.append(lv)
                else:
                    log_vols.append(0)
            if len(log_vols) < cw:
                continue
            weights = [(i + 1) / sum(range(1, cw + 1)) for i in range(cw)]
            decayed = sum(c * w for c, w in zip(log_vols, weights))
            # ts_corr(close, decayed_log_vol, 15)
            corr = _ts_corr(closes[-cw:], log_vols, cw)
            if corr is None:
                continue
            out[s] = corr
        except Exception:
            continue
    return out


def _filter_liquid(context, stocks):
    cd = get_current_data()
    valid = []
    for s in stocks:
        try:
            if str(s).startswith("688"):
                continue
            info = cd.get(s)
            last = None
            if info is not None:
                if getattr(info, "is_st", False) or getattr(info, "paused", False):
                    continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl:
                    continue
                if ll and last and last <= ll:
                    continue
            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if last is None or last <= 0 or last < g.min_price or last > g.max_price:
                continue
            valid.append(s)
        except Exception:
            continue
    log.info("[filter] %d -> %d" % (len(stocks), len(valid)))
    return valid


def _fetch_data(context, stocks):
    if not stocks:
        return {}
    lookback = 80
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d", ["close", "volume"], skip_paused=True)
            if h is None or len(h) < 50:
                continue
            closes = h["close"].dropna().values.tolist()
            if len(closes) < 50:
                continue
            out[s] = {
                "close": closes,
                "volume": h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes),
            }
        except Exception:
            continue
    return out


def initialize(context):
    g.pool          = STOCK_POOL_INDEX
    g.select_num    = SELECT_NUM
    g.pv_corr_w     = PV_CORR_W
    g.pv_decay_w    = PV_DECAY_W
    g.pv_delta_w    = PV_DELTA_W
    g.pv_std_w      = PV_STD_W
    g.mom_long_w    = MOM_LONG_W
    g.log_vol_w     = LOG_VOL_W
    g.close_mean_w  = CLOSE_MEAN_W
    g.min_hold      = MIN_HOLD
    g.sl            = STOP_LOSS
    g.max_pos_ratio = MAX_POS
    g.trailing_stop = TRAILING_STOP
    g.safe_reentry  = SAFE_REENTRY
    g.min_amount    = MIN_AMOUNT
    g.min_price     = MIN_PRICE
    g.max_price     = MAX_PRICE
    g.rb_days       = REBALANCE_DAYS
    g.w_pv_bivar    = W_PV_BIVAR
    g.w_vol_decay   = W_VOL_DECAY
    g.w_vwap_amount = W_VWAP_AMOUNT
    g.w_rev_groupz  = W_REV_GROUPZ
    g.w_mom_log     = W_MOM_LOG
    g.w_corr_log    = W_CORR_LOG
    g.buy_dates     = {}
    g.last_rb_key   = None
    g.peak_value    = None
    g.in_safe_zone  = False
    g.safe_zone_days = 0
    run_monthly(do_rebalance, monthday=g.rb_days[0], time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_portfolio_drawdown, time="14:46")
    run_daily(do_daily_log, time="15:05")


def _rebalance(context):
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        return
    valid = _filter_liquid(context, pool)
    if len(valid) < g.select_num:
        return
    data = _fetch_data(context, valid)
    if not data:
        return
    stocks = list(data.keys())
    f1 = _calc_pv_bivar(data)
    f2 = _calc_vol_decay(data)
    f3 = _calc_vwap_amount(data)
    f4 = _calc_rev_groupz(data)
    f5 = _calc_mom_log(data)
    f6 = _calc_corr_log(data)
    if not any([f1, f2, f3, f4, f5, f6]):
        return
    r1 = _rank(f1)
    r2 = _rank(f2)
    r3 = _rank(f3)
    r4 = _rank(f4)
    r5 = _rank(f5)
    r6 = _rank(f6)
    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_pv_bivar    * r1[s]; cnt += 1
        if s in r2: score += g.w_vol_decay   * r2[s]; cnt += 1
        if s in r3: score += g.w_vwap_amount * r3[s]; cnt += 1
        if s in r4: score += g.w_rev_groupz  * r4[s]; cnt += 1
        if s in r5: score += g.w_mom_log     * r5[s]; cnt += 1
        if s in r6: score += g.w_corr_log    * r6[s]; cnt += 1
        if cnt >= 3:
            composite[s] = score
    if len(composite) < g.select_num:
        return
    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))
    _execute_trades(context, selected)


def _execute_trades(context, selected):
    dt     = context.current_dt
    total  = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos_ratio)
    cur    = context.portfolio.positions
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s in g.buy_dates and s in selected:
            held = (dt.date() - g.buy_dates[s].date()).days
            if held < g.min_hold:
                continue
        if s not in selected:
            log.info("【卖出】%s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
    for s in selected:
        log.info("【买入】%s  目标 %.0f" % (s, target))
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt


def do_rebalance(context):
    dt = context.current_dt
    if dt.day not in g.rb_days:
        return
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key or g.in_safe_zone:
        return
    log.info("=" * 50)
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        import traceback
        log.error("【调仓】%s\n%s" % (e, traceback.format_exc()))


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
            log.warn("【止损】%s %.2f%%" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("【止损】卖出 %d 只" % n_sold)



def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if cur is None or cur <= 0:
        return
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        g.safe_zone_days += 1
        if cur >= g.peak_value * 0.85 or g.safe_zone_days > 20:
            g.in_safe_zone = False
            g.safe_zone_days = 0
            g.peak_value = cur
            log.info("【trailing_stop】解空仓 (auto-recovery)")
        return
    # 持仓为0时不触发trailing stop(已在最低现金位)
    if g.peak_value and g.peak_value > 0:
        _cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
        if _cnt == 0:
            g.peak_value = cur
            return
        dd = (cur - g.peak_value) / g.peak_value
        if dd <= g.trailing_stop:
            log.warn("【trailing_stop】触发! cur=%.0f peak=%.0f dd=%.2f%%, 全仓清仓" % (cur, g.peak_value, dd * 100))
            for stock in list(context.portfolio.positions.keys()):
                _safe_close_position(context, stock)
                g.buy_dates.pop(stock, None)
            g.in_safe_zone = True
            g.safe_zone_days = 0

def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("【盘后】持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))
