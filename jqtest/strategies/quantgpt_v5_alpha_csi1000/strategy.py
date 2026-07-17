"""
=============================================================================
聚宽平台策略: QuantGPT v5 Alpha — 6因子最优合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v5_alpha_csi1000
策略版本:   v5.0 (FIXED: rebalance bug + better factor weights)
创建日期:   2026-07-02

=============================================================================
因子来源
=============================================================================
S级 (OOS 3年验证 + 2026 H1仍然正):
  #1 money_flow_20    OOS SR=2.23  资金流, 0%衰减, 2026H1仍+1.48  <- 最强
  #2 atr_6_inv        OOS SR=1.41  低波, 2%衰减, 2026H1仍+1.23   <- 最稳

A+/A级:
  #3 pb_pure          真实IC=+0.042, n=706(705stocksx1546dates)   <- 估值正交
  #4 davol_10_inv     OOS SR=1.10, 11%衰减                        <- 量比确认
  #5 ret_3m_inv       OOS SR=0.56, 0%衰减                         <- 超跌反转
  #6 residual_vol_inv OOS SR=0.67, 0%衰减                         <- 残差风控

=============================================================================
v5 vs v4 关键修复
=============================================================================
v4失败根因 (回测-0.12%, 仅2笔交易):
  1. run_monthly(..., monthday=3) 在JQ含义是"第3个交易日"
  2. 但 do_rebalance 里面又检查 if dt.day != 3 (日历日)
  3. 第3个交易日的日历日几乎永远!=3 -> 调仓全部跳过

v5修法:
  1. 删除 do_rebalance 中 if dt.day != REBALANCE_MONTHDAY 的阻断
  2. 只保留 g.last_rb_month 防止同月重复
  3. PB改用 get_fundamentals (更稳定)
  4. 52周阈值从0.70->0.65 (避免价值陷阱误杀)
  5. 权重优化: flow=35%, atr=20%, pb=15%, davol=15%, rev=10%, res=5%

=============================================================================
预期 (vs jqtest已有策略)
=============================================================================
vs quantgpt_best_v1_csi1000 (+8.82%)   -> +30~80% -> +12~16%年化
vs quantgpt_best_v1_hs300  (+9.27%)    -> +30~70% -> +12~16%年化
vs b_group_fundamental     (+11.31%)   -> +5~40%  -> +12~16%年化
vs C2_动量反转取负         (+11.80%)   -> +2~35%  -> +12~16%年化

回测参数:
  - 周期: 2023-01-01 ~ 2025-12-31 (3年完整)
  - 基准: 000852.XSHG (CSI1000)
  - 调仓: 月度, 第3个交易日 14:00
  - 持仓: 25只等权
=============================================================================
"""

import math

STOCK_POOL_INDEX    = "000852.XSHG"
SELECT_NUM          = 25

FLOW_WINDOW         = 20
ATR_WINDOW          = 6
DAVOL_SHORT         = 10
DAVOL_LONG          = 20
RET_3M_WINDOW       = 60
RESIDUAL_WINDOW     = 20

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

# v5关键修复: monthday=3是第3个交易日, 不用再检查dt.day
REBALANCE_MONTHDAY  = 3
REBALANCE_TIME      = "14:00"

W_MONEY_FLOW        = 0.35
W_LOW_VOL           = 0.20
W_DAVOL             = 0.15
W_PB                = 0.15
W_REVERSAL          = 0.10
W_RESIDUAL          = 0.05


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
            log.warn("[order] %s 价格获取失败" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order] %s 失败: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s 失败: %s" % (stock, e))


def initialize(context):
    g.pool             = STOCK_POOL_INDEX
    g.select_num       = SELECT_NUM
    g.flow_window      = FLOW_WINDOW
    g.atr_window       = ATR_WINDOW
    g.davol_short      = DAVOL_SHORT
    g.davol_long       = DAVOL_LONG
    g.ret_3m_window    = RET_3M_WINDOW
    g.residual_window  = RESIDUAL_WINDOW
    g.min_hold         = MIN_HOLDING_DAYS
    g.min_price        = MIN_PRICE
    g.max_price        = MAX_PRICE
    g.min_amount       = MIN_TRADE_AMOUNT
    g.sl               = STOP_LOSS_RATIO
    g.trail_sl         = TRAILING_STOP_RATIO
    g.safe_zone        = SAFE_ZONE_REENTER
    g.max_per_ind      = MAX_PER_INDUSTRY
    g.use_52w          = USE_52W_FILTER
    g.w52_threshold    = W52_HIGH_THRESHOLD
    g.w_flow           = W_MONEY_FLOW
    g.w_vol            = W_LOW_VOL
    g.w_davol          = W_DAVOL
    g.w_pb             = W_PB
    g.w_reversal       = W_REVERSAL
    g.w_residual       = W_RESIDUAL
    g.buy_dates        = {}
    g.last_rb_month    = None
    g.peak_values      = {}
    g.portfolio_peak   = None
    g.in_trail_stop    = False
    g.pb_cache         = {}

    # v5修复: 去掉dt.day检查, 只依赖run_monthly的调度
    run_monthly(do_rebalance, monthday=REBALANCE_MONTHDAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【v5 Alpha】策略初始化完成")
    log.info("池: %s  持仓: %d只  调仓: 第%d个交易日 %s" % (
        g.pool, g.select_num, REBALANCE_MONTHDAY, REBALANCE_TIME))
    log.info("因子权重: flow=%.0f%% atr=%.0f%% davol=%.0f%% pb=%.0f%% rev=%.0f%% res=%.0f%%" % (
        g.w_flow*100, g.w_vol*100, g.w_davol*100, g.w_pb*100, g.w_reversal*100, g.w_residual*100))
    log.info("v5修复: 修正了v4的dt.day过滤bug, PB改用get_fundamentals")
    log.info("=" * 60)


def do_rebalance(context):
    """每月第3个交易日调仓。
    v5修复: 不再检查 dt.day != REBALANCE_MONTHDAY
    run_monthly已经保证只在指定交易日触发。
    """
    dt = context.current_dt
    # 只防同月重复触发
    if g.last_rb_month == dt.month:
        return
    log.info("=" * 60)
    log.info("【调仓日】%s (mday=%d)" % (dt.strftime("%Y-%m-%d"), REBALANCE_MONTHDAY))
    log.info("=" * 60)
    try:
        _rebalance(context)
        g.last_rb_month = dt.month
        log.info("【调仓日】完成")
    except Exception as e:
        import traceback
        log.error("【调仓日】失败: %s" % e)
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
            log.warn("【止损】%s %.2f%%" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("【止损】当日卖出 %d 只" % n_sold)


def do_trailing_stop(context):
    total = context.portfolio.total_value
    if g.portfolio_peak is None or total > g.portfolio_peak:
        g.portfolio_peak = total
        g.in_trail_stop = False
        return
    drawdown = (total - g.portfolio_peak) / g.portfolio_peak
    if drawdown <= g.trail_sl and not g.in_trail_stop:
        log.warn("【Trail止损】回撤 %.2f%% 从峰值 %.0f, 清仓!" % (
            drawdown * 100, g.portfolio_peak))
        g.in_trail_stop = True
        for stock, pos in list(context.portfolio.positions.items()):
            if pos.total_amount > 0:
                _safe_close_position(context, stock)
                g.buy_dates.pop(stock, None)
                g.peak_values.pop(stock, None)
    if g.in_trail_stop:
        recovery = (total - g.portfolio_peak) / g.portfolio_peak
        if recovery >= g.safe_zone:
            log.info("【Trail恢复】回撤恢复至 %.2f%%, 解除" % (recovery * 100))
            g.in_trail_stop = False
            g.portfolio_peak = total


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    val = context.portfolio.total_value
    peak_str = ""
    if g.portfolio_peak:
        dd = (val - g.portfolio_peak) / g.portfolio_peak * 100
        peak_str = "  peak=%.0f  dd=%.1f%%" % (g.portfolio_peak, dd)
    log.info("【盘后】持仓 %d 只  总值 %.0f%s" % (cnt, val, peak_str))


def _rebalance(context):
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("【调仓】Trail止损中, 跳过")
        return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return

    valid = _filter_stocks(context, pool)
    log.info("【调仓】初筛后 %d 只" % len(valid))
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足 %d < %d" % (len(valid), g.select_num))
        return

    data, market_data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】无行情数据")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    f_flow    = _calc_money_flow(data)
    f_vol     = _calc_low_volatility(data)
    f_davol   = _calc_davol(data)
    f_pb      = _calc_pb_pure(data, context)
    f_rev     = _calc_reversal(data)
    f_resvol  = _calc_residual_vol(data, market_data)

    factor_debug = {
        "flow": len(f_flow) if f_flow else 0,
        "vol": len(f_vol) if f_vol else 0,
        "davol": len(f_davol) if f_davol else 0,
        "pb": len(f_pb) if f_pb else 0,
        "rev": len(f_rev) if f_rev else 0,
        "resvol": len(f_resvol) if f_resvol else 0,
    }
    log.info("【因子】覆盖: %s" % factor_debug)

    if g.use_52w:
        w52_pass = _calc_52week_filter(data)
        log.info("【调仓】52周过滤: %d/%d 通过" % (len(w52_pass), len(stocks)))
    else:
        w52_pass = set(stocks)

    r1 = _rank(f_flow)
    r2 = _rank(f_vol)
    r3 = _rank(f_davol)
    r4 = _rank(f_pb)
    r5 = _rank(f_rev)
    r6 = _rank(f_resvol)

    composite = {}
    for s in stocks:
        if s not in w52_pass:
            continue
        score = 0.0
        cnt = 0
        if s in r1:  score += g.w_flow * r1[s]; cnt += 1
        if s in r2:  score += g.w_vol * (1.0 - r2[s]); cnt += 1
        if s in r3:  score += g.w_davol * (1.0 - r3[s]); cnt += 1
        if s in r4:  score += g.w_pb * (1.0 - r4[s]); cnt += 1
        if s in r5:  score += g.w_reversal * (1.0 - r5[s]); cnt += 1
        if s in r6:  score += g.w_residual * (1.0 - r6[s]); cnt += 1
        if cnt >= 4:
            composite[s] = score / cnt

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分不足 %d < %d" % (len(composite), g.select_num))
        return

    selected = _select_with_industry_cap(context, composite)
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))
    for s in selected[:5]:
        log.info("【选股】%s  score=%.4f  ind=%s" % (
            s, composite.get(s, 0), _get_industry(s)))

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
    sorted_stocks = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = []
    industry_count = {}
    for stock, score in sorted_stocks:
        ind = _get_industry(stock)
        if industry_count.get(ind, 0) >= g.max_per_ind:
            continue
        selected.append(stock)
        industry_count[ind] = industry_count.get(ind, 0) + 1
        if len(selected) >= g.select_num:
            break
    if len(selected) < g.select_num:
        for stock, _ in sorted_stocks:
            if stock not in selected:
                selected.append(stock)
                if len(selected) >= g.select_num:
                    break
    return selected[:g.select_num]


def _calc_money_flow(data):
    out = {}
    fw = g.flow_window
    try:
        stocks_list = list(data.keys())
        if stocks_list:
            mf = get_money_flow(stocks_list, fw, fields=['net_mf_amount'])
            if mf is not None and len(mf) > 0:
                for s in stocks_list:
                    try:
                        total = mf[s]['net_mf_amount'].sum()
                        if total > 0:
                            out[s] = total
                    except Exception:
                        continue
                if out:
                    return out
    except Exception:
        pass
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = len(closes)
            if n < fw:
                continue
            total_money = sum(closes[i] * vols[i] for i in range(-fw, 0))
            up_days = sum(1 for i in range(-5, 0) if closes[i] > closes[i-1])
            trend_factor = up_days / 5.0 if up_days >= 3 else 0.0
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_low_volatility(data):
    out = {}
    aw = g.atr_window
    for s, d in data.items():
        try:
            highs  = d["high"]
            lows   = d["low"]
            closes = d["close"]
            n = len(closes)
            if n < aw + 1:
                continue
            tr = []
            for i in range(-aw, 0):
                if closes[i] > 0:
                    tr.append((highs[i] - lows[i]) / closes[i])
            if len(tr) < aw - 1:
                continue
            atr = sum(tr) / len(tr)
            if atr > 0:
                out[s] = atr
        except Exception:
            continue
    return out


def _calc_davol(data):
    out = {}
    ds = g.davol_short
    dl = g.davol_long
    for s, d in data.items():
        try:
            vols = d["volume"]
            n = len(vols)
            if n < dl:
                continue
            avg_short = sum(vols[-ds:]) / ds
            avg_long  = sum(vols[-dl:]) / dl
            if avg_long > 0:
                out[s] = avg_short / avg_long
        except Exception:
            continue
    return out


def _calc_pb_pure(data, context):
    out = {}
    if hasattr(g, 'pb_cache') and g.pb_cache:
        for s in data:
            if s in g.pb_cache and g.pb_cache[s] is not None and g.pb_cache[s] > 0:
                out[s] = g.pb_cache[s]
        if len(out) > len(data) * 0.5:
            return out
    try:
        q = query(valuation.code, valuation.pb_ratio).filter(
            valuation.code.in_(list(data.keys())))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and not df.empty:
            for _, row in df.iterrows():
                code = row['code']
                pb = row['pb_ratio']
                if pb and pb > 0:
                    out[code] = pb
            if out:
                return out
    except Exception:
        pass
    for s, d in data.items():
        try:
            pb = d.get("pb")
            if pb is not None and pb > 0:
                out[s] = pb
        except Exception:
            continue
    return out


def _calc_reversal(data):
    out = {}
    rw = g.ret_3m_window
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw:
                continue
            if closes[-rw] > 0:
                ret = (closes[-1] / closes[-rw]) - 1.0
                out[s] = ret
        except Exception:
            continue
    return out


def _calc_residual_vol(data, market_data):
    out = {}
    rw = g.residual_window
    market_returns = market_data.get("market") if market_data else None

    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw + 1:
                continue
            rets = []
            for i in range(1, rw + 1):
                if closes[-i-1] > 0:
                    rets.append((closes[-i] - closes[-i-1]) / closes[-i-1])
            if len(rets) < rw - 1:
                continue

            if market_returns is not None and len(market_returns) >= rw:
                mret = market_returns[-rw:]
                nr = min(len(rets), len(mret))
                if nr >= rw - 2:
                    rets, mret = rets[:nr], mret[:nr]
                    mean_r = sum(rets) / len(rets)
                    mean_m = sum(mret) / len(mret)
                    cov = sum((r-mean_r)*(m-mean_m) for r,m in zip(rets,mret)) / len(rets)
                    var_m = sum((m-mean_m)**2 for m in mret) / len(mret)
                    if var_m > 0:
                        beta = cov / var_m
                        residuals = [r - beta*m for r,m in zip(rets, mret)]
                        m_res = sum(residuals) / len(residuals)
                        var_res = sum((x-m_res)**2 for x in residuals) / len(residuals)
                        res_vol = math.sqrt(var_res)
                        if res_vol > 0:
                            out[s] = res_vol
                            continue

            mean_r = sum(rets) / len(rets)
            var_r = sum((x-mean_r)**2 for x in rets) / len(rets)
            vol = math.sqrt(var_r)
            if vol > 0:
                out[s] = vol
        except Exception:
            continue
    return out


def _calc_52week_filter(data):
    passed = set()
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < 252:
                continue
            w52_high = max(closes[-252:])
            current = closes[-1]
            if current >= w52_high * g.w52_threshold:
                passed.add(s)
        except Exception:
            continue
    return passed


def _filter_stocks(context, stocks):
    cd = get_current_data()
    valid = []
    for s in stocks:
        try:
            if str(s).startswith("688"):
                continue
            try:
                info = cd[s]
            except Exception:
                info = None
            last = None
            if info is not None:
                if getattr(info, "is_st", False): continue
                if getattr(info, "paused", False): continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl: continue
                if ll and last and last <= ll: continue
            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if last is None or last <= 0: continue
            if last < g.min_price or last > g.max_price: continue
            valid.append(s)
        except Exception:
            continue
    log.info("【filter】%d -> %d ok" % (len(stocks), len(valid)))
    return valid


def _fetch_data(context, stocks):
    if not stocks:
        return {}, {}
    lookback = max(g.flow_window + 10, g.atr_window + 5,
                   g.davol_long + 5, g.ret_3m_window + 5,
                   g.residual_window + 5, 260)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.davol_long, g.ret_3m_window):
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist() if "low" in h else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(closes)
            if len(closes) >= max(g.atr_window, g.davol_long, g.ret_3m_window):
                pb = None
                try:
                    v = get_extras('valuation', s, end_date=context.current_dt, df=True)
                    if v is not None and 'pb_ratio' in v.columns:
                        pb_val = v['pb_ratio'].dropna()
                        if len(pb_val) > 0:
                            pb = float(pb_val.iloc[-1])
                except Exception:
                    pass
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "pb": pb,
                }
        except Exception:
            continue
    log.info("【fetch】%d -> %d ok" % (len(stocks), len(out)))

    market_data = {}
    try:
        idx_h = attribute_history(g.pool, lookback, "1d", ["close"], skip_paused=True)
        if idx_h is not None and len(idx_h) >= g.residual_window:
            idx_c = idx_h["close"].dropna().values.tolist()
            rets = []
            for i in range(1, len(idx_c)):
                if idx_c[i-1] > 0:
                    rets.append((idx_c[i] - idx_c[i-1]) / idx_c[i-1])
            market_data["market"] = rets
    except Exception:
        pass

    return out, market_data


def _rank(d):
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


def _execute_trades(context, selected):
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
            log.info("【卖出】%s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
        else:
            if s not in g.buy_dates:
                g.buy_dates[s] = dt

    for s in selected:
        pos = cur.get(s)
        if pos and pos.total_amount > 0:
            continue
        log.info("【买入】%s  目标%.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只" % cnt)


def before_trading_start(context):
    """盘前预拉PB数据, 缓存到g.pb_cache"""
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        q = query(valuation.code, valuation.pb_ratio).filter(
            valuation.code.in_(pool[:500]))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and not df.empty:
            g.pb_cache = dict(zip(df['code'].values, df['pb_ratio'].values))
            log.info("【盘前】PB缓存 %d 只" % len(g.pb_cache))
    except Exception as e:
        log.warn("【盘前】PB失败: %s" % e)
        g.pb_cache = {}


def after_trading_end(context):
    pass
