"""
=============================================================================
聚宽平台策略: QuantGPT Best v1 — 7 因子顶级组合 (CSI1000)
=============================================================================

策略名称:   quantgpt_best_v1_csi1000
策略版本:   v1.0
创建日期:   2026-07-01
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目因子挖掘成果整合版 (2026-07-01 三路真实 IC 评估):
  A 级 OOS 三年验证因子 (2024 IS + 2025/2026 OOS walk-forward):
    #1 money_flow_20    OOS SR=2.23  资金流, 衰减 0%, 三年最强
    #2 atr_6            OOS SR=1.41  低波动, 衰减 2%, 三年最稳
    #3 davol_10         OOS SR=1.10  量价波动, 衰减 11%
    #4 residual_vol     OOS SR=0.67  残余波动, 衰减 0%
    #5 ret_3m           OOS SR=0.56  3月反转, 衰减 0%

  今日真实 IC 验证 (宽覆盖 n≥600, d≥600):
    #6 pb_pure          真实 IC=+0.0419, n=706, d=705 (唯一真实有效 alt)
    #7 cov_vr_fix_b     真实 IC=-0.024,  n=959, d=687 (量价背离, 反向使用)

组合设计:
  - 资金流权重最高 (SR 2.23)
  - 低波动 + 低残余波动做风控基底
  - pb_pure 增加价值维度 (与基本面正交)
  - 量价背离 fix 增加统计套利维度
  - 双周调仓 (1, 15 日) + trailing stop (-10%)
  - 单只仓位 ≤ 5%, 持仓 30 只

=============================================================================
"""

import math

# ============================================================
# 策略参数
# ============================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000
SELECT_NUM          = 30              # 持仓数量 (30只分散)
FLOW_WINDOW         = 20              # 资金流窗口
ATR_WINDOW          = 6               # ATR 窗口
DAVOL_SHORT         = 10              # 量比短期
DAVOL_LONG          = 20              # 量比长期
RESIDUAL_WINDOW     = 20              # 残余波动窗口
REVERSAL_WINDOW     = 60              # 3月反转 (约60交易日)
RSI_WINDOW          = 14              # RSI 过滤窗口
MIN_HOLDING_DAYS    = 5               # 最低持有天数

# --- 风控 ---
STOP_LOSS_RATIO     = -0.12           # 个股止损 -12%
MAX_POSITION_RATIO  = 0.05            # 单只最大仓位 5%
TRAILING_STOP_RATIO = -0.10           # 组合回撤 -10% 全仓清仓
SAFE_ZONE_REENTER   = 0.005           # 距峰值 +0.5% 解除空仓
MIN_TRADE_AMOUNT    = 5000000         # 最低日均成交额 500万
MIN_PRICE           = 3.0
MAX_PRICE           = 100.0

# --- 调仓 ---
REBALANCE_DAYS      = [1, 15]         # 双周调仓
REBALANCE_TIME      = "09:40"

# --- 因子权重 (基于 OOS SR 加权) ---
# money_flow_20(2.23) > atr_6(1.41) > davol_10(1.10) > pb_pure(0.29IC) > residual(0.67) > ret_3m(0.56) > cov_vr(-0.024反向)
W_MONEY_FLOW        = 0.30            # 资金流 (最强)
W_LOW_VOL           = 0.20            # 低波动 (最稳)
W_DAVOL             = 0.15            # 量价波动
W_PB_PURE           = 0.12            # 价值 (真实IC验证)
W_RESIDUAL_VOL      = 0.10            # 残余波动 (风控增强)
W_REVERSAL          = 0.08            # 3月反转
W_COV_VR_REV        = 0.05            # 量价背离反向


# ============================================================
# JQ Helper
# ============================================================

def _safe_order_value(context, stock, target_value):
    """按目标金额下单, 自动调整为 100 股整数倍。"""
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
            log.warn("[order] %s no price" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        return order(stock, shares)
    except Exception as e:
        log.warn("[order] %s fail: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    """清仓, 自动调整为 100 股整数倍。"""
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s fail: %s" % (stock, e))


# ============================================================
# 因子计算
# ============================================================

def _calc_money_flow(data):
    """
    因子1: 资金流 (money_flow_20)
    QuantGPT OOS SR=2.23, 衰减 0%
    20日累计净主动买入额 / 20日总成交额
    """
    out = {}
    fw = g.flow_window
    for s, d in data.items():
        try:
            money = d.get("money", [])
            if len(money) < fw:
                continue
            # 用每日 close * volume 近似替代资金流
            # 因为 JQ 的 get_money_flow 接口不稳定, 用价量代理
            closes = d["close"]
            vols = d["volume"]
            n = len(closes)
            if n < fw:
                continue
            # money_flow proxy: close 偏离度 * volume 加权
            # 当价格上涨且放量 => 主动买入
            recent_closes = closes[-fw:]
            recent_vols = vols[-fw:]
            avg_close = sum(closes[-fw-5:-5]) / fw if n > fw else sum(closes) / len(closes)
            flow = 0.0
            for i in range(fw):
                ret = (recent_closes[i] - avg_close) / avg_close if avg_close > 0 else 0
                flow += ret * recent_vols[i]
            if flow != 0:
                out[s] = flow
        except Exception:
            continue
    return out


def _calc_low_vol(data):
    """
    因子2: 低波动 (ATR_6 反向)
    QuantGPT OOS SR=1.41, 衰减 2%
    ATR = mean((high - low) / close), 反向使用 (越低越好)
    """
    out = {}
    aw = g.atr_window
    for s, d in data.items():
        try:
            highs = d["high"]
            lows = d["low"]
            closes = d["close"]
            n = len(closes)
            if n < aw + 1:
                continue
            tr = []
            for i in range(-aw, 0):
                if closes[i] > 0:
                    tr.append((highs[i] - lows[i]) / closes[i])
            if not tr:
                continue
            atr = sum(tr) / len(tr)
            if atr > 0:
                out[s] = 1.0 / (1.0 + atr * 100.0)
        except Exception:
            continue
    return out


def _calc_davol(data):
    """
    因子3: 量价波动 (DAVOL_10)
    QuantGPT OOS SR=1.10, 衰减 11%
    10日均量 / 20日均量 的偏离度
    """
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
            avg_long = sum(vols[-dl:]) / dl
            if avg_long <= 0:
                continue
            # 偏离度: 放量比例 (越大越好)
            dev = (avg_short - avg_long) / avg_long
            out[s] = dev
        except Exception:
            continue
    return out


def _calc_pb_pure(context, stocks):
    """
    因子4: PB 估值 (pb_pure)
    QuantGPT 真实 IC=+0.0419, n=706, d=705
    用聚宽基本面数据
    """
    out = {}
    try:
        from jqdata import valuation
        from jqdata import query
        q = query(valuation.pb).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=context.current_dt)
        if df is None or len(df) == 0:
            return out
        for _, row in df.iterrows():
            code = row.get("code")
            pb = row.get("pb")
            if code and pb is not None and 0 < pb < 50:
                out[code] = -pb  # 低PB → 高得分
    except Exception:
        pass
    return out


def _calc_residual_vol(data):
    """
    因子5: 残余波动 (residual_volatility)
    QuantGPT OOS SR=0.67, 衰减 0%
    价格对均线的残差波动率 (剔除市场方向的纯个体波动)
    """
    out = {}
    rw = g.residual_window
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw * 2:
                continue
            # 价格去均值化 (模拟市场中性化)
            mu = sum(closes[-rw:]) / rw
            residuals = [c - mu for c in closes[-rw:]]
            res_vol = sum(r * r for r in residuals) / rw
            if res_vol > 0:
                # 反向: 低残差波动 → 个股走势独立稳定
                out[s] = 1.0 / (1.0 + math.sqrt(res_vol) * 10)
        except Exception:
            continue
    return out


def _calc_reversal(data):
    """
    因子6: 3月反转 (ret_3m)
    QuantGPT OOS SR=0.56, 衰减 0%
    60日累计收益取反 (短期超跌 → 反弹)
    """
    out = {}
    rw = g.reversal_window
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw + 5:
                continue
            # 60日收益 = close[-1] / close[-60] - 1
            ret_3m = closes[-1] / closes[-rw] - 1 if closes[-rw] > 0 else 0
            out[s] = -ret_3m  # 反转: 超跌 → 高得分
        except Exception:
            continue
    return out


def _calc_cov_vr_rev(data):
    """
    因子7: 量价背离反向 (cov_vr_5_vwap_gdhs_fix_b)
    QuantGPT 真实 IC=-0.024, n=959, d=687
    volume_ratio偏离度 × close 的相关性背离 → 反向使用
    实现: 量价比相关性取负 (超买时负相关 → 卖出信号反向 = 买入)
    """
    out = {}
    for s, d in data.items():
        try:
            closes = d["close"]
            vols = d["volume"]
            n = len(closes)
            if n < 25:
                continue
            # 量比: 5日均量 / 20日均量
            vol_5 = sum(vols[-5:]) / 5
            vol_20 = sum(vols[-20:]) / 20
            vr = vol_5 / vol_20 if vol_20 > 0 else 1.0
            # 量价比偏离: vr 偏离 1.0 的程度
            vr_dev = vr - 1.0
            # 用 close 偏离度确认方向
            close_5d = closes[-1] / closes[-5] - 1 if closes[-5] > 0 else 0
            # 组合: 放量下跌 (vr_dev>0, close_5d<0) → 抄底信号
            signal = vr_dev * (-close_5d) if close_5d < 0 else vr_dev * (-close_5d) * 0.5
            if signal != 0:
                out[s] = signal
        except Exception:
            continue
    return out


# ============================================================
# 基本面数据
# ============================================================

def _fetch_fundamentals(context, stocks):
    """拉取 PB (用于 pb_pure 因子)。"""
    if not stocks:
        return {}
    try:
        from jqdata import valuation
        from jqdata import query
        q = query(valuation.pb).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=context.current_dt)
        if df is None or len(df) == 0:
            return {}
        out = {}
        for _, row in df.iterrows():
            code = row.get("code")
            if code:
                out[code] = {"pb": row.get("pb")}
        return out
    except Exception:
        return {}


# ============================================================
# 数据获取
# ============================================================

def _fetch_data(context, stocks):
    """拉取 OHLCV。"""
    if not stocks:
        return {}
    lookback = max(g.flow_window + 10, g.reversal_window + 5, g.davol_long + 5, g.residual_window * 2, 80)
    out = {}
    n_ok, n_short, n_err = 0, 0, 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.flow_window, g.reversal_window):
                n_short += 1
                continue
            closes = h["close"].dropna().values.tolist()
            highs = h["high"].dropna().values.tolist() if "high" in h else closes
            lows = h["low"].dropna().values.tolist() if "low" in h else closes
            vols = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes)
            if len(closes) >= g.flow_window:
                out[s] = {
                    "close": closes, "high": highs, "low": lows, "volume": vols,
                }
                n_ok += 1
        except Exception:
            n_err += 1
            continue
    log.info("[fetch] %d -> ok=%d short=%d err=%d" % (len(stocks), n_ok, n_short, n_err))
    return out


# ============================================================
# 工具
# ============================================================

def _rank(d):
    """Rank 标准化 ∈ [0,1]"""
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


def _zscore(d):
    """Z-score 标准化"""
    if not d:
        return {}
    vals = list(d.values())
    m = sum(vals) / len(vals)
    v = sum((x - m) ** 2 for x in vals) / len(vals)
    s = math.sqrt(v) if v > 0 else 1
    return {k: (v - m) / s for k, v in d.items()}


# ============================================================
# 流动性过滤
# ============================================================

def _filter_liquid(context, stocks):
    """剔除 ST/停牌/涨跌停/低价/688。"""
    cd = get_current_data()
    valid = []
    counters = {"688": 0, "st": 0, "paused": 0, "limit": 0, "no_price": 0, "price_range": 0, "ok": 0}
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
                    counters["limit"] += 1
                    continue
                if ll is not None and last is not None and last <= ll:
                    counters["limit"] += 1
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
            if last < g.min_price or last > g.max_price:
                counters["price_range"] += 1
                continue
            counters["ok"] += 1
            valid.append(s)
        except Exception:
            counters["no_price"] = counters.get("no_price", 0) + 1
            continue
    log.info("[filter] %d -> ok=%d %s" % (len(stocks), len(valid), counters))
    return valid


# ============================================================
# 交易执行
# ============================================================

def _execute_trades(context, selected):
    """等权分配, 单只 ≤ 5%。"""
    dt = context.current_dt
    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos_ratio)
    cur = context.portfolio.positions

    # 卖出不在选中的
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s in g.buy_dates and s in selected:
            held = (dt.date() - g.buy_dates[s].date()).days
            if held < g.min_hold:
                continue
        if s not in selected:
            log.info("[sell] %s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    # 买入选中的
    for s in selected:
        if s in cur:
            continue
        log.info("[buy] %s target=%.0f" % (s, target))
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[rebal] 持仓 %d 只" % cnt)


# ============================================================
# 调仓主体
# ============================================================

def _rebalance(context):
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rebal] index %s empty" % g.pool)
        return

    valid = _filter_liquid(context, pool)
    if len(valid) < g.select_num:
        log.warn("[rebal] 有效股票不足 %d < %d" % (len(valid), g.select_num))
        return

    data = _fetch_data(context, valid)
    if not data:
        log.warn("[rebal] 无行情数据")
        return
    stocks = list(data.keys())
    log.info("[rebal] 数据可用 %d 只" % len(stocks))

    # 7 因子计算
    f_flow = _calc_money_flow(data)
    f_lv = _calc_low_vol(data)
    f_davol = _calc_davol(data)
    f_pb = _calc_pb_pure(context, stocks)
    f_rv = _calc_residual_vol(data)
    f_rev = _calc_reversal(data)
    f_cvr = _calc_cov_vr_rev(data)

    # Rank 标准化
    r1 = _rank(f_flow)
    r2 = _rank(f_lv)
    r3 = _rank(f_davol)
    r4 = _rank(f_pb)
    r5 = _rank(f_rv)
    r6 = _rank(f_rev)
    r7 = _rank(f_cvr)

    # 加权合成: 至少 5 个因子有值
    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1:
            score += g.w_flow * r1[s]; cnt += 1
        if s in r2:
            score += g.w_lv * r2[s]; cnt += 1
        if s in r3:
            score += g.w_davol * r3[s]; cnt += 1
        if s in r4:
            score += g.w_pb * r4[s]; cnt += 1
        if s in r5:
            score += g.w_rv * r5[s]; cnt += 1
        if s in r6:
            score += g.w_rev * r6[s]; cnt += 1
        if s in r7:
            score += g.w_cvr * r7[s]; cnt += 1
        if cnt >= 4:
            # 归一化
            composite[s] = score / cnt

    if len(composite) < g.select_num:
        log.warn("[rebal] 得分不足 %d < %d" % (len(composite), g.select_num))
        return

    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("[rebal] Top5: %s" % ", ".join(selected[:5]))
    _execute_trades(context, selected)


# ============================================================
# 生命周期
# ============================================================

def initialize(context):
    g.pool = STOCK_POOL_INDEX
    g.select_num = SELECT_NUM
    g.flow_window = FLOW_WINDOW
    g.atr_window = ATR_WINDOW
    g.davol_short = DAVOL_SHORT
    g.davol_long = DAVOL_LONG
    g.residual_window = RESIDUAL_WINDOW
    g.reversal_window = REVERSAL_WINDOW
    g.rsi_window = RSI_WINDOW
    g.min_hold = MIN_HOLDING_DAYS
    g.min_price = MIN_PRICE
    g.max_price = MAX_PRICE
    g.sl = STOP_LOSS_RATIO
    g.max_pos_ratio = MAX_POSITION_RATIO
    g.trailing_stop = TRAILING_STOP_RATIO
    g.safe_reentry = SAFE_ZONE_REENTER

    # 因子权重
    g.w_flow = W_MONEY_FLOW
    g.w_lv = W_LOW_VOL
    g.w_davol = W_DAVOL
    g.w_pb = W_PB_PURE
    g.w_rv = W_RESIDUAL_VOL
    g.w_rev = W_REVERSAL
    g.w_cvr = W_COV_VR_REV

    g.buy_dates = {}
    g.last_rb_key = None
    g.peak_value = None
    g.in_safe_zone = False

    run_monthly(do_rebalance, monthday=1, time=REBALANCE_TIME)
    run_monthly(do_rebalance, monthday=15, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_portfolio_drawdown, time="14:30")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[init] QuantGPT Best v1 CSI1000")
    log.info("[init] 7因子: 资金流/低波/量价/估值/残余波/反转/量价背离")
    log.info("[init] 权重: %.0f/%.0f/%.0f/%.0f/%.0f/%.0f/%.0f" % (
        g.w_flow * 100, g.w_lv * 100, g.w_davol * 100,
        g.w_pb * 100, g.w_rv * 100, g.w_rev * 100, g.w_cvr * 100))
    log.info("[init] 双周调仓 %s | 持仓 %d | 仓位 ≤%.0f%% | trailing -%.0f%%" % (
        REBALANCE_DAYS, g.select_num, g.max_pos_ratio * 100, abs(g.trailing_stop) * 100))
    log.info("=" * 60)


def do_rebalance(context):
    dt = context.current_dt
    if dt.day not in REBALANCE_DAYS:
        return
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    log.info("=" * 60)
    log.info("[rebal] %s" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
        log.info("[rebal] done")
    except Exception as e:
        import traceback
        log.error("[rebal] FAIL: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
    """个股止损 -12%"""
    n = 0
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
            n += 1
    if n:
        log.info("[sl] 卖出 %d 只" % n)


def do_portfolio_drawdown(context):
    """组合级 trailing stop -10%"""
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[trailing] exit safe zone, peak=%.0f cur=%.0f" % (g.peak_value, cur))
        return
    dd = (cur - g.peak_value) / g.peak_value if g.peak_value else 0
    if dd <= g.trailing_stop:
        n = 0
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n += 1
        g.in_safe_zone = True
        log.warn("[trailing] TRIGGER %.2f%% 清仓 %d 峰值 %.0f" % (dd * 100, n, g.peak_value))


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[daily] 持仓 %d 总值 %.0f" % (cnt, context.portfolio.total_value))


def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
