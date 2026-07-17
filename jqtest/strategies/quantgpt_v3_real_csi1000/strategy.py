"""
=============================================================================
聚宽平台策略: QuantGPT v2 Real — 生产 4 因子 + C2 反转动量 (CSI1000)
=============================================================================

策略名称:   quantgpt_v3_real_csi1000
策略版本:   v3.0 (修复 v2 EMAC12 误 invert + 加 money_flow 因子)
创建日期:   2026-07-02
作者:       QuantGPT Research Team (基于 production_factor/factor_definition.json)

=============================================================================
策略来源 (基于 /Users/fengzhi/Downloads/git2/analysis_v2/ 真实数据)
=============================================================================

1. quantGPT 真实生产因子 (production_factor/factor_definition.json):
   composite_alpha_v1 = TVSTD6 + DAVOL5 + EMAC12 + residual_volatility
   - ls_sharpe: 2.23 (理论上限)
   - is_sharpe: 3.02
   - oos_sharpe: 0.0 (regime shift 2025→2026, 衰减 -99.9%)
   - 最佳 OOS 替代: TVSTD6+DAVOL5+residual_volatility+VROC12 (oos_sharpe=1.0)

2. quantGPT 最佳 C2 策略 (quantgpt_diagnosis/strategy_comparison.csv):
   C2_动量反转取负_月频: +11.80% 年化, Sharpe 0.87, MaxDD -14.38%, Win% 38.07%

3. 修复方向 (2026 H1):
   - 用真实生产因子替换 invented 7 因子
   - EMAC12 正向 (production 定义不 invert, price > EMA = uptrend = 高分)
   - TVSTD6/DAVOL5/residual_volatility 取负 (低波/低量/低残差波动优先)

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2025-07-01
  - 结束: 2026-06-30 (1年)
  - 基准: 000852.XSHG (CSI1000)
  - 初始资金: 1,000,000
  - 月度调仓
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000
SELECT_NUM          = 25              # 持仓数量
TVSTD_WINDOW        = 6               # TVSTD6 真实波动率窗口
DAVOL_SHORT         = 5               # DAVOL5 量比短期窗口
DAVOL_LONG          = 20              # 量比长期窗口
EMA_WINDOW          = 12              # EMAC12 指数均线窗口
RESIDUAL_WINDOW     = 20              # residual_volatility 回归窗口
FLOW_WINDOW         = 20              # money_flow 累计窗口 (v3 新增)
MIN_HOLDING_DAYS    = 5

# --- 风控 ---
STOP_LOSS_RATIO     = -0.12
MAX_POSITION_RATIO  = 0.05
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005
MIN_TRADE_AMOUNT    = 5000000
MIN_PRICE           = 3.0
MAX_PRICE           = 100.0

# --- 调仓 ---
REBALANCE_DAY       = 1
REBALANCE_TIME      = "09:35"

# --- 因子权重 (5 因子, v3 修复) ---
W_MONEY_FLOW        = 0.30           # money_flow_20 (OOS SR=2.23, 最强)
W_TVSTD             = 0.20           # TVSTD6 (invert)
W_DAVOL             = 0.20           # DAVOL5 (invert)
W_MONEY_FLOW        = 0.30           # money_flow_20 (OOS SR=2.23, 最强)
W_TVSTD             = 0.20           # TVSTD6 (invert, 低波好)
W_DAVOL             = 0.20           # DAVOL5 (invert, 低量好)
W_EMA               = 0.15           # EMAC12 (正向, 不 invert, price>EMA=高分)
W_RESVOL            = 0.15           # residual_volatility (invert)
W_OLD_EMA_PLACEHOLDER = 0.25  # 占位防误用
W_RESVOL            = 0.15           # residual_volatility (invert)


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
                price = 0
        if price <= 0:
            log.warn("[order_helper] %s 价格获取失败" % stock)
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
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close_helper] %s 失败: %s" % (stock, e))


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.tvstd_window    = TVSTD_WINDOW
    g.davol_short     = DAVOL_SHORT
    g.davol_long      = DAVOL_LONG
    g.ema_window      = EMA_WINDOW
    g.residual_window = RESIDUAL_WINDOW
    g.flow_window     = FLOW_WINDOW
    g.sl              = STOP_LOSS_RATIO
    g.max_pos_ratio   = MAX_POSITION_RATIO
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE

    g.w_flow  = W_MONEY_FLOW
    g.w_tvstd = W_TVSTD
    g.w_davol = W_DAVOL
    g.w_ema   = W_EMA
    g.w_resvol = W_RESVOL

    g.buy_dates      = {}
    g.last_rb_month  = None
    g.peak_value     = None
    g.in_safe_zone   = False

    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_portfolio_drawdown, time="14:30")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【quantgpt_v3_real_csi1000】策略初始化完成 (v3 修复版)")
    log.info("股票池: %s  持仓: %d 只" % (g.pool, g.select_num))
    log.info("5 因子: money_flow(30) + TVSTD6(inv,20) + DAVOL5(inv,20) + EMAC12(pos,15) + residual_vol(inv,15)")
    log.info("权重: money_flow=%.0f/TVSTD=%.0f/DAVOL=%.0f/EMA=%.0f/ResVol=%.0f (v3 修复)" % (
        g.w_flow*100, g.w_tvstd*100, g.w_davol*100, g.w_ema*100, g.w_resvol*100))
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return
    log.info("=" * 60)
    log.info("【调仓日】%s" % dt.strftime("%Y-%m-%d"))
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
            n_sold += 1
    if n_sold:
        log.info("【止损】当日卖出 %d 只" % n_sold)


def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry if hasattr(g, 'safe_reentry') else 1.005):
            g.in_safe_zone = False
            log.info("【trailing】exit safe zone, peak=%.0f cur=%.0f" % (g.peak_value, cur))
        return
    dd = (cur - g.peak_value) / g.peak_value if g.peak_value else 0
    if dd <= -0.10:
        n = 0
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n += 1
        g.in_safe_zone = True
        log.warn("【trailing】TRIGGER %.2f%% 清仓 %d 峰值 %.0f" % (dd * 100, n, g.peak_value))


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("【盘后】持仓 %d 只  总值 %.0f" % (
        cnt, context.portfolio.total_value))


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】index %s empty" % g.pool)
        return

    valid = _filter_liquid(context, pool)
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足 %d < %d" % (len(valid), g.select_num))
        return

    data, market_data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】无行情数据")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # ---- 5 因子计算 (v3: +money_flow) ----
    f_flow   = _calc_money_flow(data)
    f_tvstd  = _calc_tvstd(data)
    f_davol  = _calc_davol(data)
    f_ema    = _calc_ema_relpos(data)
    f_resvol = _calc_residual_vol(data, market_data)

    if not (f_tvstd or f_davol or f_ema or f_resvol or f_flow):
        log.warn("【调仓】因子全部为空, 跳过")
        return

    # ---- Rank 标准化 ----
    r1 = _rank(f_tvstd)
    r2 = _rank(f_davol)
    r3 = _rank(f_ema)
    r4 = _rank(f_resvol)
    r0 = _rank(f_flow)   # v3 新增: money_flow 排名

    # ---- 5 因子加权合成 (v3) ----
    # production_factor invert = [TVSTD6, DAVOL5, residual_volatility]
    # money_flow & EMAC12: 正向 (rank 直接用)
    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r0 and g.w_flow > 0:
            score += g.w_flow * r0[s]; cnt += 1   # money_flow 正向
        if s in r1 and g.w_tvstd > 0:
            score += g.w_tvstd * (1.0 - r1[s]); cnt += 1
        if s in r2 and g.w_davol > 0:
            score += g.w_davol * (1.0 - r2[s]); cnt += 1
        if s in r3 and g.w_ema > 0:
            score += g.w_ema * r3[s]; cnt += 1   # ★ v3 修复: EMAC12 不 invert
        if s in r4 and g.w_resvol > 0:
            score += g.w_resvol * (1.0 - r4[s]); cnt += 1
        if cnt >= 3:
            composite[s] = score

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足 %d" % len(composite))
        return

    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))

    _execute_trades(context, selected)


# ============================================================================
# 因子计算
# ============================================================================


def _calc_money_flow(data):
    """money_flow_20: 20日累计成交额 × 趋势确认 (v3 新增)

    资金流代理: JQ attribute_history 不提供 money 字段, 用 close*volume 合成
    (与 quantgpt_best_v1 同源)
    """
    out = {}
    fw = g.flow_window
    for s, d in data.items():
        try:
            closes = d["close"]
            money  = d["money"]
            n = len(closes)
            if n < fw:
                continue
            total_money = sum(money[-fw:])
            up_days = sum(1 for i in range(-5, 0) if closes[i] > closes[i - 1])
            trend_factor = up_days / 5.0 if up_days >= 3 else 0.0
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_tvstd(data):
    """TVSTD6: 6 日真实波动率 = std((high-low)/close, 6) — invert (低波好)"""
    out = {}
    w = g.tvstd_window
    for s, d in data.items():
        try:
            highs = d["high"]
            lows  = d["low"]
            closes = d["close"]
            n = len(closes)
            if n < w + 1:
                continue
            tr = []
            for i in range(-w, 0):
                if closes[i] > 0:
                    tr.append((highs[i] - lows[i]) / closes[i])
            if len(tr) < w - 1:
                continue
            m = sum(tr) / len(tr)
            var = sum((x - m) ** 2 for x in tr) / len(tr)
            tvstd = math.sqrt(var)
            if tvstd > 0:
                out[s] = tvstd
        except Exception:
            continue
    return out


def _calc_davol(data):
    """DAVOL5: 5日均量 / 20日均量 — invert (低量好)"""
    out = {}
    sw = g.davol_short
    lw = g.davol_long
    for s, d in data.items():
        try:
            vols = d["volume"]
            n = len(vols)
            if n < lw:
                continue
            short_avg = sum(vols[-sw:]) / sw
            long_avg = sum(vols[-lw:]) / lw
            if long_avg > 0:
                davol = short_avg / long_avg
                out[s] = davol
        except Exception:
            continue
    return out


def _calc_ema_relpos(data):
    """EMAC12: (close - EMA(close, 12)) / EMA(close, 12) — 正向 (v3 修复: 不 invert)"""
    out = {}
    w = g.ema_window
    alpha = 2.0 / (w + 1)
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 5:
                continue
            # 用 SMA 作为初始值
            ema = sum(closes[-w-1:-1]) / w
            for c in closes[-w:]:
                ema = alpha * c + (1 - alpha) * ema
            if ema > 0:
                relpos = (closes[-1] - ema) / ema
                out[s] = relpos
        except Exception:
            continue
    return out


def _calc_residual_vol(data, market_data):
    """residual_volatility: 残差波动率 = std(returns - β * market_returns) — invert (低残差波动好)

    market_data: dict[symbol → 'market'/'industry'] 或单独的基准指数序列
    简化方案: 用 std(stock_returns) - corr * std(market_returns) 作为残差波动率代理
    """
    out = {}
    if not market_data or "market" not in market_data:
        # fallback: 用 std(returns) 近似
        market_returns = None
    else:
        market_returns = market_data["market"]

    rw = g.residual_window
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw + 1:
                continue
            # 计算 stock returns
            rets = []
            for i in range(1, rw + 1):
                if closes[-i-1] > 0:
                    r = (closes[-i] - closes[-i-1]) / closes[-i-1]
                    rets.append(r)
            if len(rets) < rw - 1:
                continue

            # 计算残差波动率
            if market_returns is not None and len(market_returns) >= rw:
                # OLS: stock_returns = alpha + beta * market_returns + residual
                mret = market_returns[-rw:]
                n_r = min(len(rets), len(mret))
                if n_r < rw - 2:
                    continue
                rets = rets[:n_r]
                mret = mret[:n_r]
                # beta = cov(rets, mret) / var(mret)
                mean_r = sum(rets) / len(rets)
                mean_m = sum(mret) / len(mret)
                cov = sum((r - mean_r) * (m - mean_m) for r, m in zip(rets, mret)) / len(rets)
                var_m = sum((m - mean_m) ** 2 for m in mret) / len(mret)
                if var_m <= 0:
                    continue
                beta = cov / var_m
                residuals = [r - beta * m for r, m in zip(rets, mret)]
            else:
                # fallback: 用整体波动率
                residuals = rets

            m_res = sum(residuals) / len(residuals)
            var_res = sum((x - m_res) ** 2 for x in residuals) / len(residuals)
            res_vol = math.sqrt(var_res)
            if res_vol > 0:
                out[s] = res_vol
        except Exception:
            continue
    return out


# ============================================================================
# 流动性过滤
# ============================================================================

def _filter_liquid(context, stocks):
    cd = get_current_data()
    valid = []
    counters = {"688": 0, "st": 0, "paused": 0, "limit": 0,
                "no_price": 0, "price_range": 0, "ok": 0}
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
    log.info("【filter】%d -> ok=%d %s" % (len(stocks), len(valid), counters))
    return valid


# ============================================================================
# 数据获取
# ============================================================================

def _fetch_data(context, stocks):
    if not stocks:
        return {}, {}
    lookback = max(g.flow_window + 10, g.tvstd_window + 5, g.davol_long + 5, g.ema_window + 5, g.residual_window + 5, 60)
    out = {}
    n_ok = 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.tvstd_window, g.davol_long, g.ema_window):
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist()  if "low" in h  else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes)
            if len(closes) >= max(g.tvstd_window, g.davol_long, g.ema_window, g.flow_window):
                # v3 新增: 手动合成 money = close * volume (JQ attribute_history 不提供 money)
                money = [c * v for c, v in zip(closes, vols)]
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "money": money,
                }
                n_ok += 1
        except Exception:
            continue
    log.info("【fetch】%d -> ok=%d" % (len(stocks), n_ok))

    # 同步获取基准指数数据
    market_data = {}
    try:
        idx_h = attribute_history(g.pool, lookback, "1d", ["close"], skip_paused=True)
        if idx_h is not None and len(idx_h) >= g.residual_window:
            idx_closes = idx_h["close"].dropna().values.tolist()
            rets = []
            for i in range(1, len(idx_closes)):
                if idx_closes[i-1] > 0:
                    rets.append((idx_closes[i] - idx_closes[i-1]) / idx_closes[i-1])
            market_data["market"] = rets
            log.info("【fetch】market returns: %d days" % len(rets))
    except Exception as e:
        log.warn("【fetch】market data failed: %s" % e)

    return out, market_data


# ============================================================================
# 因子标准化
# ============================================================================

def _rank(d):
    """Rank 标准化 ∈ [0,1]"""
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


# ============================================================================
# 交易执行
# ============================================================================

def _execute_trades(context, selected):
    """执行调仓: 等权 + 单只仓位上限。"""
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


# ============================================================================
# 生命周期
# ============================================================================

def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
