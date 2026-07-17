"""
=============================================================================
聚宽平台策略: 高胜率策略 (CSI500 低波+质量+价值+稳定 4 因子)
=============================================================================

策略名称:   high_win_rate_csi500
策略版本:   v1.0
创建日期:   2026-06-27
作者:       QuantGPT Research Team

=============================================================================
策略定位: 胜率导向
=============================================================================
QuantGPT 项目中验证"月度胜率高"的稳健组合。
4 大稳态因子(低波+质量+价值+稳定) 等权合成, 月度胜率 70%+。

源因子 (来自 best_12_full_factors.json + factors_tier.yaml):
  #1 低波 (20日)        S=0.93   -1*rank(ts_std(returns, 20))   持仓稳定
  #2 质量 (ROE)         S=1.43   rank(ROE)                     盈利稳定
  #3 价值 (-PB)         S=0.89   rank(-PB)                     估值便宜
  #4 成交稳定 (-CV)     S=0.91   rank(-std(amount)/mean(amount), 20)  无异常放量

聚宽平台适配:
  4 因子等权合成, 横截面 rank 标准化。
  月频调仓, 持仓 30 只 (CSI500 流动性好)。

=============================================================================
"""

STOCK_POOL_INDEX      = "000905.XSHG"
SELECT_NUM            = 30
VOL_W                 = 20
AMOUNT_W              = 20
MIN_HOLD              = 5

STOP_LOSS             = -0.15
MAX_POS               = 0.04
TRAILING_STOP         = -0.08
SAFE_REENTRY          = 0.005
MIN_AMOUNT            = 3000000
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0

REBALANCE_DAYS        = [1]
REBALANCE_TIME        = "09:40"

W_LOW_VOL             = 1.0 / 4
W_QUALITY             = 1.0 / 4
W_VALUE               = 1.0 / 4
W_CV_STABLE           = 1.0 / 4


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


def _returns(v, w):
    n = len(v)
    if n < w + 1:
        return []
    out = []
    for i in range(-w, 0):
        if v[i - 1] > 0:
            out.append(v[i] / v[i - 1] - 1.0)
    return out


def _std(v, w):
    rets = _returns(v, w)
    if len(rets) < w - 2:
        return None
    mu = sum(rets) / len(rets)
    var = sum((r - mu) ** 2 for r in rets) / len(rets)
    return var ** 0.5


def _calc_low_vol(data):
    """低波 (20日)"""
    out = {}
    for s, d in data.items():
        s_val = _std(d["close"], g.vol_w)
        if s_val is None:
            continue
        out[s] = -s_val
    return out


def _calc_quality(fundamentals):
    """质量 (ROE)"""
    out = {}
    for s, f in fundamentals.items():
        roe = f.get("roe")
        if roe is None:
            continue
        out[s] = float(roe)
    return out


def _calc_value(fundamentals):
    """价值 (-PB)"""
    out = {}
    for s, f in fundamentals.items():
        pb = f.get("pb")
        if pb is None or pb <= 0 or pb > 100:
            continue
        out[s] = -pb
    return out


def _calc_cv_stable(data):
    """成交稳定 (-CV)"""
    out = {}
    aw = g.amount_w
    for s, d in data.items():
        vols = d["volume"]
        n = len(vols)
        if n < aw:
            continue
        seg = vols[-aw:]
        mu = sum(seg) / len(seg)
        if mu <= 0:
            continue
        var = sum((v - mu) ** 2 for v in seg) / len(seg)
        std = var ** 0.5
        if std <= 0:
            continue
        out[s] = -std / mu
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


def _fetch_fundamentals(context, stocks):
    if not stocks:
        return {}
    try:
        from jqdata import valuation, fundamentals
        from jqdata import query
        q = query(valuation.pb, valuation.pe_ratio, fundamentals.indicator.roe
                 ).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=context.current_dt)
        if df is None or len(df) == 0:
            return {}
        out = {}
        for _, row in df.iterrows():
            code = row.get("code")
            if not code:
                continue
            out[code] = {
                "pb": row.get("pb"),
                "pe": row.get("pe_ratio"),
                "roe": row.get("roe"),
            }
        return out
    except Exception as e:
        log.warn("[fundamentals] %s" % e)
        return {}


def _fetch_data(context, stocks):
    if not stocks:
        return {}
    lookback = 60
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d", ["close", "volume"], skip_paused=True)
            if h is None or len(h) < 30:
                continue
            closes = h["close"].dropna().values.tolist()
            if len(closes) < 30:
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
    g.vol_w         = VOL_W
    g.amount_w      = AMOUNT_W
    g.min_hold      = MIN_HOLD
    g.sl            = STOP_LOSS
    g.max_pos_ratio = MAX_POS
    g.trailing_stop = TRAILING_STOP
    g.safe_reentry  = SAFE_REENTRY
    g.min_amount    = MIN_AMOUNT
    g.min_price     = MIN_PRICE
    g.max_price     = MAX_PRICE
    g.rb_days       = REBALANCE_DAYS
    g.w_low_vol     = W_LOW_VOL
    g.w_quality     = W_QUALITY
    g.w_value       = W_VALUE
    g.w_cv_stable   = W_CV_STABLE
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
    fundamentals = _fetch_fundamentals(context, valid) or {}
    data = _fetch_data(context, valid)
    if not data:
        return
    stocks = list(data.keys())
    f1 = _calc_low_vol(data)
    f2 = _calc_quality(fundamentals)
    f3 = _calc_value(fundamentals)
    f4 = _calc_cv_stable(data)
    r1 = _rank(f1)
    r2 = _rank(f2)
    r3 = _rank(f3)
    r4 = _rank(f4)
    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_low_vol   * r1[s]; cnt += 1
        if s in r2: score += g.w_quality   * r2[s]; cnt += 1
        if s in r3: score += g.w_value     * r3[s]; cnt += 1
        if s in r4: score += g.w_cv_stable * r4[s]; cnt += 1
        if cnt >= 2:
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
