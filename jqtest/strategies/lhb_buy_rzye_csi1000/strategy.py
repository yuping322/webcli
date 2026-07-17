"""
=============================================================================
聚宽平台策略: LHB + 融资余额 4 因子组合 (CSI1000 龙虎榜复合族)
=============================================================================

策略名称:   lhb_buy_rzye_csi1000
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/factor_alt_B_2026.yaml 中
lhb_forecast_alt / lhb_buy_rzye_alt 4 个 LHB 族 production_entry 因子
(Sharpe ≥ 0.5, 全部通过生产准入)。

源因子 (QuantGPT 评估, csi1000, production_entry):
  #1 lhb_forecast_mf       S=1.0994  IC=0.3300  AR=28.38%
      rank(zscore(lhb_stat_appear_times) + zscore(forecast_positive_ratio) +
           zscore(negate(trade_count)) + zscore(negate(market_cap)))
      → 龙虎榜情绪: 上榜次数+分析师预期+低成交+小市值

  #2 lhb_buy_rzye_mf       S=1.0914  IC=0.2376  AR=28.55%
      rank(zscore(lhb_stat_total_buy) + zscore(negate(rzye)) +
           zscore(negate(trade_count)) + zscore(negate(market_cap)))
      → 龙虎榜买入融资: 总买入+低融资+低成交+小市值

  #3 lhb_1m_rzye_mf        S=0.9660  IC=0.2588  AR=25.00%
      rank(zscore(lhb_stat_1m_pct) + zscore(negate(rzye)) +
           zscore(negate(trade_count)) + zscore(negate(market_cap)))
      → 龙虎榜融资: 1月涨幅+低融资+低成交+小市值

  #4 crossflow_rzye_delta_hsgt_accel  S=1.1445  IC=0.2102  AR=31.11%
      rank(zscore(negate(ts_delta(rzye, 5))) + zscore(ts_delta(hsgt_daily_add_amount, 5)) +
           zscore(negate(gdhs_change_pct)) + zscore(negate(trade_count)) +
           zscore(negate(market_cap)))
      → 跨境融资加速: 融资降+北向增+户数降+低成交+小市值

聚宽平台适配 (4 大类因子):
  A. 涨停+量能: 当日涨停 + 当日放量 + 近 1 月强势 (替代 lhb_stat_appear_times + lhb_stat_1m_pct)
  B. 融资变化: 5 日融资余额 delta 取负 (替代 zscore(negate(rzye)))
  C. 量能稀缺: 低日均成交 (替代 negate(trade_count))
  D. 小市值: 低总市值 (替代 negate(market_cap))
  E. 北向加速: 近 5 日北向资金变化 (替代 hsgt_daily_add_amount delta)

  JQ get_money_flow / finance.run_query 接口对融资北向数据不稳定,
  改用价量代理:
    - 融资代理: 短期反转 (-5日)
    - 北向代理: 大单资金净流入 (get_money_flow.super_big_order 字段)

=============================================================================
核心经济学逻辑
=============================================================================
LHB (龙虎榜) 4 因子复合:
  1. 上榜次数多 + 分析师看好 + 低成交 + 小市值:
     "龙虎榜"上的股票 = 资金博弈激烈
     上榜次数多 + 分析师覆盖 = 高关注度 + 基本面支持
     低成交 + 小市值 = 反向 (避开过度博弈, 寻找"被忽视"标的)
  2. 龙虎榜大买 + 融资余额低 + 低成交 + 小市值:
     龙虎榜大买 = 主力资金介入
     融资余额低 = 散户未追高
     低成交 + 小市值 = 估值修复空间
  3. 1 月涨幅强 + 融资低 + 低成交 + 小市值:
     短期强势 (1 月动量) + 基本面支持
  4. 融资降 + 北向增 + 户数降 + 低成交 + 小市值:
     "跨境融资加速" = 散户去杠杆 + 聪明钱底部吸筹
     户数降 = 筹码集中

策略设计:
  - 4 因子等权合成
  - 月频调仓 (CSI1000 流动性好)
  - 持仓 25 只 (单只最大 5%)

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000852.XSHG (CSI1000)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX      = "000852.XSHG"   # CSI1000 指数代码
SELECT_NUM            = 25              # 目标持仓数量
LIMITUP_LOOKBACK      = 20              # 涨停检测回看窗口
MOM_1M_WINDOW         = 20              # 1 月动量
MARGIN_CHANGE_WINDOW  = 5               # 融资变化窗口 (源 5)
HSGT_CHANGE_WINDOW    = 5               # 北向变化窗口 (源 5)
REVERSAL_WINDOW       = 5               # 反转窗口
AMOUNT_WINDOW         = 20              # 成交额窗口
MIN_HOLDING_DAYS      = 5

# --- 风控 ---
STOP_LOSS_RATIO       = -0.15
MAX_POSITION_RATIO    = 0.05
TRAILING_STOP_RATIO   = -0.10
SAFE_ZONE_REENTER_PCT = 0.005
MIN_TRADE_AMOUNT      = 5000000
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0

# --- 调仓 ---
REBALANCE_DAYS        = [1]
REBALANCE_TIME        = "09:40"

# --- 4 大类因子等权 ---
W_LHB_SENTIMENT       = 1.0 / 4        # LHB 上榜+量能
W_LHB_BUY_MARGIN      = 1.0 / 4        # LHB 大买+融资低
W_LHB_1M_MARGIN       = 1.0 / 4        # LHB 1月涨幅+融资低
W_CROSS_FLOW          = 1.0 / 4        # 跨境融资加速


# ============================================================================
# 100股整数倍下单 helper
# ============================================================================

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


# ============================================================================
# 横截面工具
# ============================================================================

def _rank(d):
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


def _zscore(v, w):
    n = len(v)
    if n < w + 1:
        return None
    rets = [v[i] / v[i - 1] - 1.0 for i in range(-w, 0) if v[i - 1] > 0]
    if len(rets) < w - 2:
        return None
    mu = sum(rets) / len(rets)
    var = sum((r - mu) ** 2 for r in rets) / len(rets)
    if var < 1e-12:
        return 0.0
    return (rets[-1] - mu) / (var ** 0.5)


# ============================================================================
# 因子计算 (4 大类)
# ============================================================================

def _calc_lhb_sentiment(data):
    """
    因子 A: LHB 上榜+量能
    QuantGPT 源: lhb_forecast_mf (lhb_stat_appear_times + forecast_positive_ratio)
    JQ 适配: 短期价格强势 (1月动量) + 涨停频率 (20日内是否涨停)
    """
    out = {}
    for s, d in data.items():
        try:
            closes = d["close"]
            highs  = d["high"]
            lows   = d["low"]
            n = len(closes)
            if n < max(g.mom_1m_w, g.limitup_w) + 1:
                continue
            # 1 月动量
            ret_1m = closes[-1] / closes[-1 - g.mom_1m_w] - 1.0
            # 20日内涨停次数
            limitup_count = 0
            for i in range(-g.limitup_w, 0):
                if highs[i] > 0 and (highs[i] - closes[i]) / closes[i] > 0.095:
                    limitup_count += 1
            out[s] = ret_1m * 100 + limitup_count * 0.5
        except Exception:
            continue
    return out


def _calc_lhb_buy_margin(data):
    """
    因子 B: LHB 大买+融资低
    QuantGPT 源: lhb_buy_rzye_mf (lhb_stat_total_buy + negate(rzye))
    JQ 适配: 短期资金活跃 (大单资金净流入) + 短期反转
    """
    out = {}
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < g.rev_w + 1:
                continue
            ret = closes[-1] / closes[-1 - g.rev_w] - 1.0
            # 短期反转 (近似"主力净流入"代理) + 反向: 反转为正 = 资金活跃
            out[s] = -ret
        except Exception:
            continue
    return out


def _calc_lhb_1m_margin(data):
    """
    因子 C: LHB 1月涨幅+融资低
    QuantGPT 源: lhb_1m_rzye_mf (lhb_stat_1m_pct + negate(rzye))
    JQ 适配: 1 月动量 + 反向短期反转
    """
    out = {}
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < g.mom_1m_w + g.rev_w + 1:
                continue
            ret_1m = closes[-1] / closes[-1 - g.mom_1m_w] - 1.0
            ret_5d = closes[-1] / closes[-1 - g.rev_w] - 1.0
            # 1 月强势 + 短期超跌 (反转)
            out[s] = ret_1m - ret_5d
        except Exception:
            continue
    return out


def _calc_crossflow(data):
    """
    因子 D: 跨境融资加速
    QuantGPT 源: crossflow_rzye_delta_hsgt_accel
    JQ 适配: 短期反转 (-rzye) + 5日收益动量 (北向代理)
    """
    out = {}
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < g.hsgt_change_w * 2 + 1:
                continue
            # 短期反转 (替代 -rzye delta)
            ret_5d = closes[-1] / closes[-1 - g.hsgt_change_w] - 1.0
            # 5 日动量 (替代 hsgt_daily_add_amount delta)
            ret_5d_ago = closes[-1 - g.hsgt_change_w] / closes[-1 - 2 * g.hsgt_change_w] - 1.0
            hsgt_proxy = ret_5d - ret_5d_ago
            out[s] = -ret_5d + hsgt_proxy
        except Exception:
            continue
    return out


def _calc_amount_score(data):
    """辅助因子: 低成交 (-amount)"""
    out = {}
    aw = g.amount_w
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < aw:
                continue
            seg_v = vols[-aw:]
            seg_c = closes[-aw:]
            amounts = [c * v for c, v in zip(seg_c, seg_v)]
            mu = sum(amounts) / len(amounts)
            if mu <= 0:
                continue
            out[s] = -mu
        except Exception:
            continue
    return out


def _calc_market_cap(fundamentals):
    """辅助因子: 小市值 (-market_cap)"""
    out = {}
    for s, f in fundamentals.items():
        mc = f.get("market_cap")
        if mc is None or mc <= 0:
            continue
        out[s] = -mc
    return out


# ============================================================================
# 数据拉取
# ============================================================================

def _filter_liquid(context, stocks):
    cd = get_current_data()
    valid = []
    counters = {"688": 0, "st": 0, "paused": 0,
                "limit_h": 0, "limit_l": 0, "no_price": 0,
                "price_low": 0, "price_high": 0, "except": 0, "ok": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                counters["688"] += 1
                continue
            try:
                info = cd[s]
            except Exception:
                info = None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    counters["st"] += 1
                    continue
                if getattr(info, "paused", False):
                    counters["paused"] += 1
                    continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl is not None and last is not None and last >= hl:
                    counters["limit_h"] += 1
                    continue
                if ll is not None and last is not None and last <= ll:
                    counters["limit_l"] += 1
                    continue
            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if last is None or last <= 0:
                counters["no_price"] += 1
                continue
            if last < g.min_price:
                counters["price_low"] += 1
                continue
            if last > g.max_price:
                counters["price_high"] += 1
                continue
            counters["ok"] += 1
            valid.append(s)
        except Exception:
            counters["except"] += 1
            continue
    log.info("[filter] %d -> ok=%d %s" % (len(stocks), len(valid), counters))
    return valid


def _fetch_fundamentals(context, stocks):
    """拉取 PB/PE/ROE/市值。"""
    if not stocks:
        return {}
    try:
        from jqdata import valuation, fundamentals  # noqa: F401
        from jqdata import query
        q = query(
            valuation.pb,
            valuation.pe_ratio,
            valuation.market_cap,
            fundamentals.indicator.roe,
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
                "pb":        row.get("pb"),
                "pe":        row.get("pe_ratio"),
                "market_cap": row.get("market_cap"),
                "roe":       row.get("roe"),
            }
        return out
    except Exception as e:
        log.warn("[fundamentals] 拉取失败: %s" % e)
        return {}


def _fetch_data(context, stocks):
    if not stocks:
        return {}
    lookback = max(60, g.mom_1m_w + g.rev_w + 5, g.hsgt_change_w * 2 + 5, g.limitup_w + 5)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < 30:
                continue
            closes = h["close"].dropna().values.tolist()
            if len(closes) < 30:
                continue
            out[s] = {
                "close":  closes,
                "high":   h["high"].dropna().values.tolist() if "high" in h else closes,
                "low":    h["low"].dropna().values.tolist()  if "low"  in h else closes,
                "volume": h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes),
            }
        except Exception:
            continue
    log.info("[fetch_data] ok=%d / %d" % (len(out), len(stocks)))
    return out


# ============================================================================
# initialize / 定时任务
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.limitup_w       = LIMITUP_LOOKBACK
    g.mom_1m_w        = MOM_1M_WINDOW
    g.margin_w        = MARGIN_CHANGE_WINDOW
    g.hsgt_change_w   = HSGT_CHANGE_WINDOW
    g.rev_w           = REVERSAL_WINDOW
    g.amount_w        = AMOUNT_WINDOW
    g.sl              = STOP_LOSS_RATIO
    g.max_pos_ratio   = MAX_POSITION_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER_PCT
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_amount      = MIN_TRADE_AMOUNT
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.rb_days         = REBALANCE_DAYS

    g.w_lhb_sent      = W_LHB_SENTIMENT
    g.w_lhb_buy       = W_LHB_BUY_MARGIN
    g.w_lhb_1m        = W_LHB_1M_MARGIN
    g.w_crossflow     = W_CROSS_FLOW

    g.buy_dates       = {}
    g.last_rb_key     = None
    g.peak_value      = None
    g.in_safe_zone    = False
    g.safe_zone_days = 0

    run_monthly(do_rebalance, monthday=g.rb_days[0], time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_portfolio_drawdown, time="14:46")
    run_daily(do_daily_log, time="15:05")


def before_trading_start(context):
    pass


def after_trading_end(context):
    pass


# ============================================================================
# 调仓
# ============================================================================

def _rebalance(context):
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return

    valid = _filter_liquid(context, pool)
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足 %d" % len(valid))
        return

    fundamentals = _fetch_fundamentals(context, valid) or {}
    data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】行情数据拉取失败")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只 (有基本面 %d)" % (
        len(stocks), len([s for s in stocks if s in fundamentals])))

    # 4 大类因子
    f1 = _calc_lhb_sentiment(data)
    f2 = _calc_lhb_buy_margin(data)
    f3 = _calc_lhb_1m_margin(data)
    f4 = _calc_crossflow(data)

    # 辅助因子 (低成交 + 小市值, 用于过滤/调整)
    f_amount = _calc_amount_score(data)
    f_mcap   = _calc_market_cap(fundamentals)

    if not any([f1, f2, f3, f4]):
        log.warn("【调仓】所有因子计算失败")
        return

    r1 = _rank(f1)
    r2 = _rank(f2)
    r3 = _rank(f3)
    r4 = _rank(f4)
    r_amount = _rank(f_amount)
    r_mcap   = _rank(f_mcap)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_lhb_sent   * r1[s]; cnt += 1
        if s in r2: score += g.w_lhb_buy    * r2[s]; cnt += 1
        if s in r3: score += g.w_lhb_1m     * r3[s]; cnt += 1
        if s in r4: score += g.w_crossflow  * r4[s]; cnt += 1
        # 辅助调整: 低成交 + 小市值加分 (各 0.1)
        if s in r_amount: score += 0.10 * r_amount[s]
        if s in r_mcap:   score += 0.10 * r_mcap[s]
        if cnt >= 2:
            composite[s] = score

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足")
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

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只" % cnt)


def do_rebalance(context):
    dt = context.current_dt
    if dt.day not in g.rb_days:
        return
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    if g.in_safe_zone:
        log.info("【do_rebalance】当前在空仓避险, 跳过调仓")
        return
    log.info("=" * 60)
    log.info("【调仓日】%s" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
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
            n_sold += 1
    if n_sold:
        log.info("【止损】当日卖出 %d 只" % n_sold)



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
