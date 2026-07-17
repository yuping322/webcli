"""
=============================================================================
聚宽平台策略: 跨境融资加速 crossflow_rzye_delta_hsgt_accel (CSI1000 单因子)
=============================================================================

策略名称:   crossflow_rzye_hsgt_csi1000
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/factor_alt_B_2026.yaml 中
crossflow_rzye_delta_hsgt_accel production_entry 因子
(跨境融资加速族 — 融资降+北向增+户数降+低成交+小市值)。

源因子 (QuantGPT 评估, csi1000, production_entry):
  crossflow_rzye_delta_hsgt_accel   S=1.1445  IC=0.2102  AR=31.11%
    = rank(
        zscore(negate(ts_delta(rzye, 5))) +
        zscore(ts_delta(hsgt_daily_add_amount, 5)) +
        zscore(negate(gdhs_change_pct)) +
        zscore(negate(trade_count)) +
        zscore(negate(market_cap))
      )
  描述: 跨境融资加速: 融资降+北向增+户数降+低成交+小市值

聚宽平台适配 (5 维度):
  A. 融资变化 (zscore(negate(ts_delta(rzye, 5))))
     → JQ 代理: 5 日 close delta × (-1) (融资变化代理)

  B. 北向资金 (zscore(ts_delta(hsgt_daily_add_amount, 5)))
     → JQ 代理: 5 日 close 二阶 delta (北向变化代理)
     注意: 真实北向字段 finance.run_query 历史数据不全

  C. 股东户数 (zscore(negate(gdhs_change_pct)))
     → JQ 代理: 短期反转 (-5日收益) (筹码集中代理)

  D. 低成交 (zscore(negate(trade_count)))
     → JQ 代理: -20 日均成交额

  E. 小市值 (zscore(negate(market_cap)))
     → JQ 代理: -总市值 (直接拉取)

=============================================================================
核心经济学逻辑
=============================================================================
"跨境融资加速" 单因子表达:
  1. 融资降 (rzye delta < 0): 散户去杠杆, 卖压释放
  2. 北向增 (hsgt_daily_add_amount delta > 0): 聪明钱底部吸筹
  3. 户数降 (gdhs_change_pct < 0): 筹码集中, 主力持有比例提升
  4. 低成交 (trade_count 小): "被忽视" 标的, 估值修复空间
  5. 小市值 (market_cap 小): 高弹性, 资金流入后涨幅大

五维信号同时触发 = 散户撤离 + 机构吸筹 + 筹码集中 + 被低估
→ 后续超额收益最强 (QuantGPT 验证 AR=31.11%)

策略设计:
  - 5 维度 zscore 求和后横截面 rank
  - 月频调仓
  - 持仓 20 只 (小市值集中, 单只最大 6%)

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
SELECT_NUM            = 20              # 持仓数量 (单因子精选 20 只)
MARGIN_DELTA_W        = 5               # 融资 delta 窗口
HSGT_DELTA_W          = 5               # 北向 delta 窗口
SHORT_REV_W           = 5               # 短期反转窗口
AMOUNT_W              = 20              # 成交额回看
MIN_HOLDING_DAYS      = 5

# --- 风控 ---
STOP_LOSS_RATIO       = -0.15
MAX_POSITION_RATIO    = 0.06
TRAILING_STOP_RATIO   = -0.10
SAFE_ZONE_REENTER_PCT = 0.005
MIN_TRADE_AMOUNT      = 5000000
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0

# --- 调仓 ---
REBALANCE_DAYS        = [1]
REBALANCE_TIME        = "09:40"

# --- 5 维度等权 ---
W_MARGIN_DELTA        = 1.0 / 5        # 融资变化
W_HSGT_DELTA          = 1.0 / 5        # 北向变化
W_SHORT_REV           = 1.0 / 5        # 短期反转 (户数代理)
W_LOW_AMOUNT          = 1.0 / 5        # 低成交
W_SMALL_CAP           = 1.0 / 5        # 小市值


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
        # §15.6 新增：价格异常硬防御
        if price < 0.5 or price > 1000:
            log.warn("[order_helper] %s 价格异常 %.2f, 跳过" % (stock, price))
            return 0
        shares = int(target_value / price / 100) * 100
        # §15.6 新增：单股仓位硬上限（≤ 50% 总资产），防融资爆仓
        total = context.portfolio.total_value
        if shares * price > total * 0.5:
            shares = int(total * 0.5 / price / 100) * 100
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


def _zscore_value(v, w):
    """对原始值列表 (非收益率) 做 zscore。"""
    n = len(v)
    if n < w:
        return None
    seg = v[-w:]
    mu = sum(seg) / len(seg)
    var = sum((x - mu) ** 2 for x in seg) / len(seg)
    if var < 1e-12:
        return 0.0
    return (seg[-1] - mu) / (var ** 0.5)


def _zscore_ret(v, w):
    """对收益率时间序列做 zscore。"""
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
# 5 维度因子
# ============================================================================

def _calc_margin_delta(data):
    """
    维度 A: 融资变化 (zscore(negate(ts_delta(rzye, 5))))
    JQ 代理: 5 日 close 收益 zscore × (-1)
    物理含义: close 快速下跌 → 散户去杠杆 → 卖压释放
    """
    out = {}
    w = g.margin_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 1:
                continue
            z = _zscore_ret(closes, w)
            if z is None:
                continue
            out[s] = -z
        except Exception:
            continue
    return out


def _calc_hsgt_delta(data):
    """
    维度 B: 北向变化 (zscore(ts_delta(hsgt_daily_add_amount, 5)))
    JQ 代理: close 二阶 delta 的 zscore
    物理含义: 价格加速上行 = 聪明钱加速吸筹
    """
    out = {}
    w = g.hsgt_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < 2 * w + 1:
                continue
            d_recent = closes[-1] - closes[-1 - w]
            d_prior  = closes[-1 - w] - closes[-1 - 2 * w]
            accel = d_recent - d_prior
            z = _zscore_value([accel], 1)
            if z is None:
                z = 0.0
            # 标准化: 用过去 w 日 accel 的均值/方差
            accels = []
            for i in range(-w, 0):
                if i - w - 1 >= -n:
                    a = closes[i] - closes[i - w] - (closes[i - w] - closes[i - 2 * w])
                    accels.append(a)
            if len(accels) >= 3:
                mu = sum(accels) / len(accels)
                var = sum((a - mu) ** 2 for a in accels) / len(accels)
                if var > 1e-12:
                    z = (accel - mu) / (var ** 0.5)
            out[s] = z
        except Exception:
            continue
    return out


def _calc_short_reversal(data):
    """
    维度 C: 短期反转 (zscore(negate(gdhs_change_pct)))
    JQ 代理: -5 日 close 收益的 zscore
    物理含义: 短期超跌 + 户数减少 = 筹码集中
    """
    out = {}
    w = g.rev_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 1:
                continue
            z = _zscore_ret(closes, w)
            if z is None:
                continue
            out[s] = -z
        except Exception:
            continue
    return out


def _calc_low_amount(data):
    """
    维度 D: 低成交 (zscore(negate(trade_count)))
    JQ 代理: -20 日均成交额 的 zscore
    物理含义: 低成交 = "被忽视" 标的, 估值修复空间
    """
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


def _calc_small_cap(fundamentals):
    """
    维度 E: 小市值 (zscore(negate(market_cap)))
    JQ 适配: 直接 -总市值
    """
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
    lookback = max(60, g.amount_w + 5)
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
    g.margin_w        = MARGIN_DELTA_W
    g.hsgt_w          = HSGT_DELTA_W
    g.rev_w           = SHORT_REV_W
    g.amount_w        = AMOUNT_W
    g.sl              = STOP_LOSS_RATIO
    g.max_pos_ratio   = MAX_POSITION_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER_PCT
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_amount      = MIN_TRADE_AMOUNT
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.rb_days         = REBALANCE_DAYS

    g.w_margin_delta  = W_MARGIN_DELTA
    g.w_hsgt_delta    = W_HSGT_DELTA
    g.w_short_rev     = W_SHORT_REV
    g.w_low_amount    = W_LOW_AMOUNT
    g.w_small_cap     = W_SMALL_CAP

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

    # 5 维度因子
    f1 = _calc_margin_delta(data)
    f2 = _calc_hsgt_delta(data)
    f3 = _calc_short_reversal(data)
    f4 = _calc_low_amount(data)
    f5 = _calc_small_cap(fundamentals)

    if not any([f1, f2, f3, f4, f5]):
        log.warn("【调仓】所有因子计算失败")
        return

    r1 = _rank(f1)
    r2 = _rank(f2)
    r3 = _rank(f3)
    r4 = _rank(f4)
    r5 = _rank(f5)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_margin_delta * r1[s]; cnt += 1
        if s in r2: score += g.w_hsgt_delta   * r2[s]; cnt += 1
        if s in r3: score += g.w_short_rev    * r3[s]; cnt += 1
        if s in r4: score += g.w_low_amount   * r4[s]; cnt += 1
        if s in r5: score += g.w_small_cap    * r5[s]; cnt += 1
        if cnt >= 3:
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
