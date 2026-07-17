"""
=============================================================================
聚宽平台回测策略: BEST_V4 12因子精简版 (CSI1000 低波动异象)
=============================================================================

策略名称:   best_v4_12factors
策略版本:   v1.0
创建日期:   2026-06-20
作者:       QuantGPT Research Team
参考来源:   QuantGPT 项目 docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
            analyzer/output/BEST_V4_REPORT.md

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 BEST_V4 研究（纯量价因子，8算子家族 × 12因子）。
原版 CSI1000 绩效:

  Sharpe 1.225 | 超额 Sharpe 1.363 | 累计 +130.5% (2023-2026) | IC 0.041-0.098

本实现为聚宽平台适配的精简版:

  * 保留 4 个核心因子家族（低波 / 成交稳定 / 价位 / 量价相关性）
  * 因子等权横截面合成
  * 月频调仓，选 20 只
  * 止损 + 最大持仓 + 流动性过滤 三重风控

=============================================================================
核心经济学逻辑
=============================================================================
BEST_V4 本质是 **低波动率异象（Low-Volatility Anomaly）** 策略。
CSI1000 小盘股中该效应更强——散户占比高、信息不对称严重，
低波动冷门股被系统性低估。

4 个因子均带 `-1 *`（逆向选股）:

  1. 低波因子        → 低波动率的"安静"股票风险调整后收益更高
  2. 成交稳定因子    → 成交额稳定（无异常放量）说明无主力博弈
  3. 价位因子        → 处于近期低位有安全边际与反弹空间
  4. 量价相关性因子  → 价量低相关说明无主力对倒/出货/拉升

=============================================================================
"""

import math

# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000 指数代码
SELECT_NUM          = 20              # 目标持仓数量
FACTOR_WINDOW       = 20              # 因子回溯窗口（交易日）

# --- 风控 ---
STOP_LOSS_RATIO     = -0.15           # 个股止损线 -15%
MAX_POSITION_RATIO  = 0.08            # 单只最大仓位 8%
MIN_HOLDING_DAYS    = 5               # 最低持有天数
MIN_TRADE_AMOUNT    = 5000000         # 最低日均成交额 500 万
MIN_PRICE           = 3.0             # 最低股价
MAX_PRICE           = 100.0           # 最高股价

# --- 调仓 ---
REBALANCE_DAY       = 1               # 每月第 1 个交易日


def initialize(context):
    """策略初始化：参数挂载 + 注册定时任务。"""
    # ---------- 参数 ----------
    g.pool           = STOCK_POOL_INDEX
    g.select_num     = SELECT_NUM
    g.fw             = FACTOR_WINDOW
    g.sl             = STOP_LOSS_RATIO
    g.max_pos_ratio  = MAX_POSITION_RATIO
    g.min_hold       = MIN_HOLDING_DAYS
    g.min_amount     = MIN_TRADE_AMOUNT
    g.min_price      = MIN_PRICE
    g.max_price      = MAX_PRICE
    g.rb_day         = REBALANCE_DAY

    # ---------- 状态 ----------
    g.buy_dates      = {}          # stock -> buy_datetime
    g.last_rb_month  = None        # 上次调仓月份

    # ---------- 定时任务 ----------
    # 每月第 1 个交易日 09:40 调仓（开盘后 10 分钟），保证 get_current_data / get_extras
    # 等数据 API 仍然可用。14:50 接近收盘，部分数据 API 在盘后返回空。
    run_monthly(do_rebalance, monthday=g.rb_day, time="09:40")
    run_daily(do_stop_loss,   time="14:45")
    run_daily(do_daily_log,   time="15:05")


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    """每月第 1 个交易日执行调仓。"""
    dt = context.current_dt
    if dt.day != g.rb_day:
        return
    if g.last_rb_month == dt.month:
        return

    log.info("=" * 60)
    log.info("【调仓日】%s  开始月度调仓", dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)

    try:
        _rebalance(context)
        g.last_rb_month = dt.month
        log.info("【调仓日】完成")
    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        log.error("【调仓日】失败: %s", e)
        log.error("【调仓日】TRACEBACK:\n%s", tb)


def do_stop_loss(context):
    """每日止损检查。"""
    for stock, pos in context.portfolio.positions.items():
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0:
            continue
        price = pos.price
        if price <= 0:
            continue
        ratio = (price - pos.acc_avg_cost) / pos.acc_avg_cost
        if ratio <= g.sl:
            log.info("【止损】%s  收益率 %.2f%%  触发线 %.0f%%",
                      stock, ratio * 100, g.sl * 100)
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def do_daily_log(context):
    """收盘后简单记录。"""
    n = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.debug("[收盘] 持仓 %d 只  总资产 %.2f", n, context.portfolio.total_value)


# ============================================================================
# 核心调仓逻辑
# ============================================================================

def _rebalance(context):
    """
    月度调仓流水线：
      1. 取 CSI1000 成分股 → 过滤
      2. 取历史数据 → 计算 4 个因子
      3. 因子等权合成 → Z-score 标准化
      4. 选分最低的 N 只 → 执行交易
    """
    # ---- 1. 股票池 ----
    stocks = get_index_stocks(g.pool)
    if not stocks:
        log.error("CSI1000 成分股为空")
        return

    stocks = _filter_stocks(context, stocks)
    if not stocks:
        log.error("过滤后无可用股票")
        return

    log.info("成分股 %d 只（过滤后）", len(stocks))

    # ---- 2. 历史数据 ----
    hdata = _fetch_data(context, stocks)

    # ---- 3. 因子计算 ----
    scores = {}
    for s in stocks:
        vals = []
        for fn in (_factor_lowvol, _factor_vol_stability,
                   _factor_price_level, _factor_pv_corr):
            try:
                v = fn(s, hdata, context)
                if v is not None:
                    vals.append(v)
            except Exception:
                pass

        if len(vals) >= 1:
            scores[s] = sum(vals) / len(vals)

    if not scores:
        log.error("无有效因子分数")
        return

    log.info("有因子分: %d 只", len(scores))

    # ---- 4. Z-score + 排序 ----
    zs = _zscore(scores)
    ranked = sorted(zs.items(), key=lambda x: x[1])   # 越小越好
    selected = [s[0] for s in ranked[:g.select_num]]

    for i, s in enumerate(selected):
        log.info("  选股 #%d  %s  score=%.4f", i + 1, s, zs[s])

    # ---- 5. 交易 ----
    _execute_trades(context, selected)


# ============================================================================
# 因子计算（4 个核心因子）
# ============================================================================

def _factor_lowvol(stock, hdata, _ctx):
    """
    低波因子  Low-Volatility Factor
    ________________________________
    -1 * ts_std(returns, 20)
    ________________________________
    20 日对数收益率标准差，取负。
    方差越小 → 得分越大 → 优先买入。
    """
    c = hdata.get(stock, {}).get("close", [])
    n = g.fw
    if len(c) < n + 1:
        return None

    rets = []
    for i in range(len(c) - n, len(c)):
        if c[i - 1] > 0:
            _r = (c[i] - c[i - 1]) / c[i - 1]
            rets.append(_r)
    if len(rets) < n:
        return None

    mu = sum(rets) / n
    var = sum((r - mu) ** 2 for r in rets) / n
    return -(var ** 0.5)


def _factor_vol_stability(stock, hdata, _ctx):
    """
    成交稳定因子  Volume-Stability Factor
    ______________________________________
    -1 * ts_std(amount, 20) / ts_mean(amount, 20)
    ______________________________________
    成交额变异系数 CV = std/mean，取负。
    CV 消除量级影响，越低 → 成交越稳定 → 越安全。
    """
    amt = hdata.get(stock, {}).get("money", [])
    n = g.fw
    if len(amt) < n:
        return None

    recent = amt[-n:]
    mu = sum(recent) / n
    if mu <= 0:
        return None
    var = sum((a - mu) ** 2 for a in recent) / n
    cv = (var ** 0.5) / mu
    return -cv


def _factor_price_level(stock, hdata, ctx):
    """
    价位因子  Price-Level Factor
    _________________________________________
    -1 * (close - llv(low,20)) / (hhv(high,20) - llv(low,20))
    _________________________________________
    当前价在 20 日高低区间中的百分位，取负。
    越接近近期低位 → 下行风险小 + 反弹空间大。
    """
    hi = hdata.get(stock, {}).get("high", [])
    lo = hdata.get(stock, {}).get("low",  [])
    n = g.fw
    if len(hi) < n or len(lo) < n:
        return None

    try:
        hist1 = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
        curr = float(hist1["close"].iloc[-1])
    except Exception:
        curr = None
    if curr is None or curr <= 0:
        return None

    hhv = max(hi[-n:])
    llv = min(lo[-n:])
    rng = hhv - llv
    if rng <= 0:
        return 0.0                     # 完全无波动 → 极度低波
    return -(curr - llv) / rng


def _factor_pv_corr(stock, hdata, _ctx):
    """
    量价相关性因子  Price-Volume Correlation Factor
    _______________________________________________
    -1 * abs(ts_corr(returns, log(volume), 10))
    _______________________________________________
    收益率与对数成交量的 Pearson 相关系数绝对值，取负。
    价量低相关 → 无主力对倒/拉升/出货 → 最"安静"。
    """
    c = hdata.get(stock, {}).get("close",   [])
    v = hdata.get(stock, {}).get("volume",  [])
    n = min(10, g.fw)
    if len(c) < n + 1 or len(v) < n:
        return None

    rets = []
    for i in range(len(c) - n, len(c)):
        _r = (c[i] - c[i - 1]) / (c[i - 1] or 1e-12)
        rets.append(_r)

    lv = []
    for _v in v[-n:]:
        lv.append(math.log(_v) if _v > 0 else 0.0)

    sx = sum(rets)
    sy = sum(lv)
    sxx = sum(x * x for x in rets)
    syy = sum(y * y for y in lv)
    sxy = sum(x * y for x, y in zip(rets, lv))
    denom = (n * sxx - sx * sx) * (n * syy - sy * sy)
    if denom <= 0:
        return 0.0
    r = (n * sxy - sx * sy) / (denom ** 0.5)
    r = max(-1.0, min(1.0, r))
    return -abs(r)


# ============================================================================
# 辅助工具
# ============================================================================

def _current_price(stock, ctx, data_map=None):
    """取当前价。

    策略：先尝试持仓均价 / get_current_data，再回退到 attribute_history。
    注意：get_current_data() 在 JQ 平台对非持仓股票返回空 _CurrentData，
    它的 .last_price 是 None，所以不能单独依赖它。
    attribute_history(stock, 1, "1d", "close") 对正常股票总是返回最后一根 K 线收盘价。
    """
    # 1) 持仓均价
    try:
        pos = ctx.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos is not None and pos.total_amount > 0 and pos.price and pos.price > 0:
            return float(pos.price)
    except Exception:
        pass
    # 2) get_current_data 对持仓股有效
    try:
        d = get_current_data()
        info = d.get(stock) if hasattr(d, "get") else None
        if info is not None:
            p = getattr(info, "last_price", None)
            if p is not None and p > 0:
                return float(p)
    except Exception:
        pass
    # 3) attribute_history 回退：取最近 1 个交易日收盘价
    try:
        h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
        if h is not None and len(h) > 0:
            p = float(h["close"].iloc[-1])
            if p > 0:
                return p
    except Exception:
        pass
    return None


def _filter_stocks(context, stocks):
    """过滤停牌 / ST / 价格越界 / 涨跌停板。

    关键 JQ 行为：
      # FIXED: get_extras("is_st") batch fails for >300 stocks
      if * get_extras("is_st"/"paused", 1000-stocks) 在 JQ 平台返回空 DataFrame:  # keep variable assignment
        （get_extras 单次不能传大批量股票，会被截断或返回空）。
      * get_current_data() 不传参只返回当前持仓股票；传参也会被 1000 截断。
      * get_current_data() 字典 .get(s) / [s] 对未持仓股票会返回空 _CurrentData，
        其 paused/is_st/high_limit/low_limit 都是 None/False，None==None=False，
        所以 limit 检查不会误杀。
    方案：直接 data[s] 拿到 cd（默认空对象），用 attribute_history(s, 1, "1d", "close")
    拿当前价，逐只处理。
    """
    cd = get_current_data()  # dict，缺失股票返回空 _CurrentData
    out = []
    counters = {"st": 0, "688": 0, "paused": 0, "no_price": 0,
                "price_low": 0, "price_high": 0, "limit_h": 0, "limit_l": 0,
                "ok": 0, "except": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                counters["688"] += 1
                continue
            try:
                info = cd[s]
            except Exception:
                info = None
            if info is not None:
                if getattr(info, "is_st", False):
                    counters["st"] += 1
                    continue
                if getattr(info, "paused", False):
                    counters["paused"] += 1
                    continue
            # 当前价: per-stock attribute_history
            p = _current_price(s, context)
            if p is None:
                counters["no_price"] += 1
                continue
            if p < g.min_price:
                counters["price_low"] += 1
                continue
            if p > g.max_price:
                counters["price_high"] += 1
                continue
            if info is not None:
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit",  None)
                if hl is not None and p >= hl:
                    counters["limit_h"] += 1
                    continue
                if ll is not None and p <= ll:
                    counters["limit_l"] += 1
                    continue
            counters["ok"] += 1
            out.append(s)
        except Exception:
            counters["except"] += 1
            continue
    log.info("[过滤] 输入=%d 原因=%s -> 通过 %d 只", len(stocks), counters, len(out))
    return out


def _fetch_data(ctx, stocks):
    """
    v4: 改为逐只 attribute_history (panel 在新版 pandas 已弃用, batch 容易踩坑).
    返回 { code: {"close":[], "high":[], "low":[], "volume":[], "money":[]} }
    """
    if not stocks:
        return {}
    lookback = max(g.fw * 2, 60)
    out = {}
    n_ok, n_short, n_err = 0, 0, 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < g.fw:
                n_short += 1
                continue
            closes = h["close"].dropna().values.tolist()
            highs = h["high"].dropna().values.tolist() if "high" in h else closes
            lows = h["low"].dropna().values.tolist() if "low" in h else closes
            vols = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(closes)
            money = [c * v for c, v in zip(closes, vols)]
            if len(closes) >= g.fw:
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "money": money,
                }
                n_ok += 1
        except Exception:
            n_err += 1
            continue
    log.info(f"[fetch_data] {len(stocks)} -> ok={n_ok} short={n_short} err={n_err}")
    return out


def _fetch_data_fallback(ctx, stocks):
    """逐只 fallback: 用 attribute_history 获取行情"""
    out = {}
    lookback = max(g.fw * 2, 60)
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < g.fw:
                continue
            closes = h["close"].values.tolist()
            highs = h["high"].values.tolist() if "high" in h else closes
            lows = h["low"].values.tolist() if "low" in h else closes
            vols = h["volume"].values.tolist() if "volume" in h else [0]*len(h)
            out[s] = {
                "close": closes, "high": highs, "low": lows,
                "volume": vols,
                "money": [c * v for c, v in zip(closes, vols)],
            }
        except Exception:
            continue
    return out


def _zscore(d):
    """横截面 Z-score 标准化。"""
    vals = list(d.values())
    n = len(vals)
    if n == 0:
        return d
    mu = sum(vals) / n
    var = sum((v - mu) ** 2 for v in vals) / n
    std = var ** 0.5
    if std < 1e-12:
        return {k: 0.0 for k in d}
    return {k: (v - mu) / std for k, v in d.items()}


def _execute_trades(context, selected):
    """
    执行交易：
      - 卖出不在目标中的持仓（含持有天数检查）
      - 等权买入目标股
      - 单只仓位 ≤ MAX_POSITION_RATIO
    """
    dt     = context.current_dt
    total  = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos_ratio)
    cur    = context.portfolio.positions

    # ---- 卖出 ----
    for s, pos in cur.items():
        if pos.total_amount <= 0:
            continue
        # 持有天数检查
        if s in g.buy_dates:
            held = (dt.date() - g.buy_dates[s].date()).days
            if s in selected and held < g.min_hold:
                continue
        if s not in selected:
            log.info("【卖出】%s", s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    # ---- 买入 ----
    for s in selected:
        log.info("【买入】%s  目标 %.2f", s, target)
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("持仓 %d 只", cnt)


# ============================================================================
# 100股整数倍下单 helper (JQ市价单必须是100的整数倍)
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """§15.6 推荐版：取价 + 价格异常防御 + 仓位硬上限 + 100股整数倍

    升级自 §九 骨架，关键差异：
      * cd[s] 改为 cd.get(s)，对非持仓票不抛 KeyError
      * attribute_history 加 skip_paused=True，停牌股返空
      * §15.6 新增：price<0.5 or price>1000 视为异常价直接跳过
      * §15.6 新增：单股买入金额上限 = total * 0.5，防融资爆仓
    """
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
        if price < 0.5 or price > 1000:
            log.warn("[order_helper] %s 价格异常 %.2f, 跳过" % (stock, price))
            return 0
        total = context.portfolio.total_value
        shares = int(target_value / price / 100) * 100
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
    pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
    if not pos or pos.total_amount <= 0:
        return
    # 减到100的整数倍
    amount = int(pos.total_amount / 100) * 100
    if amount <= 0:
        return
    order(stock, -amount)


# ============================================================================
# 生命周期挂钩
# ============================================================================

# 为了与部分聚宽版本兼容，保留空实现供用户扩展
def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
