"""
=============================================================================
聚宽平台策略: Regime K-Shape K形分化体制 (CSI500 防御+质量)
=============================================================================

策略名称:   regime_k_shape_csi500
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/regime_k_shape.yaml
K形分化体制下"防御+质量"风格倾斜策略 — 适合熊市/分化市场环境。

源配置 (QuantGPT 评估):
  pools: [csi500, hs300, csi1000]
  horizons: [20]
  weighting: cluster_sharpe
  tech_only: false          # 包含基本面
  load_fundamental: true
  risk_control: true
  target_ann_vol: 0.08      # 低目标波动 (熊市防御)
  base_cash_buffer: 0.10    # 基础现金 10%
  max_cash_ratio: 0.60      # 极端时 60% 现金
  high_vol_threshold: 0.22  # 高波动阈值

  regime_style_multipliers (K形分化时风格乘数):
    defensive: 2.0          # 低波防御权重 x2
    quality:   1.8          # 质量 (ROE) 权重 x1.8
    low_vol:   1.5          # 低波权重 x1.5
    value:     1.3          # 价值权重 x1.3
    reversal:  1.2          # 反转权重 x1.2
    momentum:  0.3          # 动量权重 x0.3 (K形下动量失效)
    growth:    0.6          # 成长权重 x0.6
    volume:    0.8          # 量价权重 x0.8
    tech:      0.5          # 技术权重 x0.5

聚宽平台适配:
  风格乘数 → 因子加权重的实现:
    - low_vol:    rank(-ts_std(returns, 20))                  权重 1.5
    - low_vol_60: rank(-ts_std(returns, 60))                  权重 1.0
    - quality:    rank(ROE)                                   权重 1.8
    - value:      rank(-PB)                                   权重 1.3
    - reversal:   rank(-ts_delta(close, 5))                   权重 1.2
    - cv_stable:  rank(-std(amount)/mean(amount), 20)         权重 1.0
    - momentum:   rank(ts_delta(close, 20))                   权重 0.3 (低配)
    - tech_break: rank(close - boll_mid(close, 20))           权重 0.5 (低配)

  现金层 10% base, 极端时 60% (通过 _calc_cash_buffer 控制)

=============================================================================
核心经济学逻辑
=============================================================================
K 形分化 = 蓝筹/防御股上涨, 中小盘/成长股下跌, 板块/大小盘剧烈分化。

策略原理:
  - 质量+低波双引擎: 在市场分化时, 资金涌向盈利稳定+波动低的"避风港"
  - 价值风格加分: 低估股票在分化市场中估值修复机会
  - 反转加分: K形下超跌反弹频繁, 短期反转有效
  - 抑制动量+成长: 动量在分化市场失效, 成长股被杀估值
  - 现金缓冲: 高波动时增加现金到 60%

策略设计:
  - 8 大类因子 (按 K形乘数加权) 合成
  - 月频调仓
  - 持仓 30 只 (CSI500 中盘股流动性好)
  - 现金缓冲 10%~60% 动态调整

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000905.XSHG (CSI500)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX      = "000905.XSHG"   # CSI500 指数代码
SELECT_NUM            = 30              # 目标持仓数量

# --- 因子窗口 ---
VOL_WINDOW            = 20              # 20 日波动率
VOL_LONG_WINDOW       = 60              # 60 日波动率
REV_WINDOW            = 5               # 5 日反转
MOM_WINDOW            = 20              # 20 日动量
CV_WINDOW             = 20              # 成交变异系数
BOLL_WINDOW           = 20              # 布林带窗口
PEER_LOOKBACK         = 60              # 行业内排名回看
MIN_HOLDING_DAYS      = 5

# --- K形风格乘数 (来自 regime_k_shape.yaml) ---
W_LOW_VOL             = 1.5
W_LOW_VOL_LONG        = 1.0
W_QUALITY             = 1.8
W_VALUE               = 1.3
W_REVERSAL            = 1.2
W_CV_STABLE           = 1.0
W_MOMENTUM            = 0.3
W_TECH_BREAK          = 0.5

# --- 现金缓冲 (K形) ---
BASE_CASH             = 0.10            # 基础 10%
MAX_CASH              = 0.60            # 极端时 60%
HIGH_VOL_THRESHOLD    = 0.22            # 20日年化波动 > 22% 时增加现金

# --- 风控 ---
STOP_LOSS_RATIO       = -0.15
MAX_POSITION_RATIO    = 0.04            # 单只 4% (防御策略严格控仓)
TRAILING_STOP_RATIO   = -0.08
SAFE_ZONE_REENTER_PCT = 0.005
MIN_TRADE_AMOUNT      = 3000000
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0

# --- 调仓 ---
REBALANCE_DAYS        = [1]
REBALANCE_TIME        = "09:40"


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


def _returns(v):
    n = len(v)
    if n < 2:
        return []
    out = []
    for i in range(1, n):
        if v[i - 1] > 0:
            out.append(v[i] / v[i - 1] - 1.0)
    return out


def _std(v, w):
    n = len(v)
    if n < w + 1:
        return None
    rets = _returns(v)[-w:]
    if len(rets) < w - 2:
        return None
    mu = sum(rets) / len(rets)
    var = sum((r - mu) ** 2 for r in rets) / len(rets)
    return var ** 0.5


def _annualized_vol(v, w):
    """年化波动率 = std(daily_ret) * sqrt(252)"""
    s = _std(v, w)
    if s is None:
        return None
    return s * (252 ** 0.5)


# ============================================================================
# 因子计算 (8 大类)
# ============================================================================

def _calc_low_vol(data):
    """因子 1: 低波 (20日) — w=1.5"""
    out = {}
    for s, d in data.items():
        s_val = _std(d["close"], g.vol_w)
        if s_val is None:
            continue
        out[s] = -s_val
    return out


def _calc_low_vol_long(data):
    """因子 2: 长期低波 (60日) — w=1.0"""
    out = {}
    for s, d in data.items():
        s_val = _std(d["close"], g.vol_long_w)
        if s_val is None:
            continue
        out[s] = -s_val
    return out


def _calc_quality(fundamentals):
    """因子 3: 质量 (ROE) — w=1.8"""
    out = {}
    for s, f in fundamentals.items():
        roe = f.get("roe")
        if roe is None:
            continue
        out[s] = float(roe)
    return out


def _calc_value(fundamentals):
    """因子 4: 价值 (-PB) — w=1.3"""
    out = {}
    for s, f in fundamentals.items():
        pb = f.get("pb")
        if pb is None or pb <= 0 or pb > 100:
            continue
        out[s] = -pb
    return out


def _calc_reversal(data):
    """因子 5: 短期反转 (-5日收益) — w=1.2"""
    out = {}
    for s, d in data.items():
        closes = d["close"]
        n = len(closes)
        if n < g.rev_w + 1:
            continue
        if closes[-1 - g.rev_w] <= 0:
            continue
        ret = closes[-1] / closes[-1 - g.rev_w] - 1.0
        out[s] = -ret
    return out


def _calc_cv_stable(data):
    """因子 6: 成交稳定 (-CV) — w=1.0"""
    out = {}
    for s, d in data.items():
        vols = d["volume"]
        n = len(vols)
        if n < g.cv_w + 1:
            continue
        seg = vols[-g.cv_w:]
        mu = sum(seg) / len(seg)
        if mu <= 0:
            continue
        var = sum((v - mu) ** 2 for v in seg) / len(seg)
        std = var ** 0.5
        if std <= 0:
            continue
        out[s] = -std / mu
    return out


def _calc_momentum(data):
    """因子 7: 动量 (20日) — w=0.3 (低配)"""
    out = {}
    for s, d in data.items():
        closes = d["close"]
        n = len(closes)
        if n < g.mom_w + 1:
            continue
        if closes[-1 - g.mom_w] <= 0:
            continue
        ret = closes[-1] / closes[-1 - g.mom_w] - 1.0
        out[s] = ret
    return out


def _calc_tech_break(data):
    """因子 8: 布林带位置 — w=0.5 (低配)"""
    out = {}
    for s, d in data.items():
        closes = d["close"]
        n = len(closes)
        if n < g.boll_w + 1:
            continue
        seg = closes[-g.boll_w:]
        mu = sum(seg) / len(seg)
        var = sum((c - mu) ** 2 for c in seg) / len(seg)
        std = var ** 0.5
        if std <= 0:
            continue
        boll_mid = mu
        out[s] = closes[-1] - boll_mid  # 偏离均线方向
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
                "pb":  row.get("pb"),
                "pe":  row.get("pe_ratio"),
                "roe": row.get("roe"),
            }
        return out
    except Exception as e:
        log.warn("[fundamentals] 拉取失败: %s" % e)
        return {}


def _fetch_data(context, stocks):
    if not stocks:
        return {}
    lookback = max(60, g.vol_long_w + 5)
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
# 现金缓冲动态调整
# ============================================================================

def _calc_cash_buffer(data):
    """
    根据市场整体波动率动态调整现金:
      - 整体年化波动 > HIGH_VOL_THRESHOLD (22%) → 增加现金
      - 否则维持 base_cash (10%)
    """
    if not data:
        return g.base_cash
    vols = []
    for s, d in data.items():
        v = _annualized_vol(d["close"], g.vol_w)
        if v is not None and v > 0:
            vols.append(v)
    if not vols:
        return g.base_cash
    avg_vol = sum(vols) / len(vols)
    if avg_vol > g.high_vol_th * 1.5:
        return min(g.max_cash, 0.50)
    elif avg_vol > g.high_vol_th:
        return min(g.max_cash, 0.30)
    else:
        return g.base_cash


# ============================================================================
# initialize / 定时任务
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.vol_w           = VOL_WINDOW
    g.vol_long_w      = VOL_LONG_WINDOW
    g.rev_w           = REV_WINDOW
    g.mom_w           = MOM_WINDOW
    g.cv_w            = CV_WINDOW
    g.boll_w          = BOLL_WINDOW
    g.sl              = STOP_LOSS_RATIO
    g.max_pos_ratio   = MAX_POSITION_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER_PCT
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_amount      = MIN_TRADE_AMOUNT
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.rb_days         = REBALANCE_DAYS

    # K形风格乘数
    g.w_low_vol       = W_LOW_VOL
    g.w_low_vol_long  = W_LOW_VOL_LONG
    g.w_quality       = W_QUALITY
    g.w_value         = W_VALUE
    g.w_reversal      = W_REVERSAL
    g.w_cv_stable     = W_CV_STABLE
    g.w_momentum      = W_MOMENTUM
    g.w_tech_break    = W_TECH_BREAK

    g.base_cash       = BASE_CASH
    g.max_cash        = MAX_CASH
    g.high_vol_th     = HIGH_VOL_THRESHOLD

    g.buy_dates       = {}
    g.last_rb_key     = None
    g.peak_value      = None
    g.in_safe_zone    = False
    g.safe_zone_days = 0
    g.current_cash    = BASE_CASH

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

    # 计算现金缓冲
    g.current_cash = _calc_cash_buffer(data)
    exposure = 1.0 - g.current_cash
    log.info("【K形体制】市场波动决定现金缓冲=%.0f%%, 暴露=%.0f%%" % (
        g.current_cash * 100, exposure * 100))

    f1 = _calc_low_vol(data)
    f2 = _calc_low_vol_long(data)
    f3 = _calc_quality(fundamentals)
    f4 = _calc_value(fundamentals)
    f5 = _calc_reversal(data)
    f6 = _calc_cv_stable(data)
    f7 = _calc_momentum(data)
    f8 = _calc_tech_break(data)

    if not any([f1, f2, f3, f4, f5, f6, f7, f8]):
        log.warn("【调仓】所有因子计算失败")
        return

    r1 = _rank(f1)
    r2 = _rank(f2)
    r3 = _rank(f3)
    r4 = _rank(f4)
    r5 = _rank(f5)
    r6 = _rank(f6)
    r7 = _rank(f7)
    r8 = _rank(f8)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_low_vol      * r1[s]; cnt += 1
        if s in r2: score += g.w_low_vol_long * r2[s]; cnt += 1
        if s in r3: score += g.w_quality      * r3[s]; cnt += 1
        if s in r4: score += g.w_value        * r4[s]; cnt += 1
        if s in r5: score += g.w_reversal     * r5[s]; cnt += 1
        if s in r6: score += g.w_cv_stable    * r6[s]; cnt += 1
        if s in r7: score += g.w_momentum     * r7[s]; cnt += 1
        if s in r8: score += g.w_tech_break   * r8[s]; cnt += 1
        if cnt >= 3:
            composite[s] = score

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足")
        return

    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))

    _execute_trades(context, selected, exposure=exposure)


def _execute_trades(context, selected, exposure=0.9):
    dt     = context.current_dt
    total  = context.portfolio.total_value
    target = min(total * exposure / len(selected), total * g.max_pos_ratio)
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
        log.info("【买入】%s  目标 %.0f (exp=%.2f)" % (s, target, exposure))
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只  现金比例 %.0f%%" % (
        cnt, (1.0 - exposure) * 100))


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
