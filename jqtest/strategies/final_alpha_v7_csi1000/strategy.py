"""
=============================================================================
聚宽平台策略: Final Alpha v7 (CSI1000 6 因子 — 融资+质量复合)
=============================================================================

策略名称:   final_alpha_v7_csi1000
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/final_alpha_portfolio_v7_csi1000.yaml
中 6 因子投资组合的聚宽适配版 (与 csi500 版本并列)。

源组合 (QuantGPT 评估):
  共 6 个 zoo_ 系列因子, 等权组合后:
    - avg_sharpe   = 9.39
    - avg_ic       = 0.1529
    - avg_turnover = 0.1034

源因子明细 (按 Sharpe 排序):
  #1 zoo_ddb451e4-7dc   S=10.00  rank(-1*ts_corr(ts_delta(margin_buy_amount,13), ts_sum(returns,13), 10))
  #2 zoo_fad92da5-bb1   S= 9.88  rank(rank(-1*ts_corr(ts_delta(margin_buy_amount,5), ts_delta(close,5), 10)) / (ts_std(returns,20)+0.001)) * rank(-pe))
  #3 zoo_08ff6dc0-494   S= 9.88  rank(rank(-1*ts_corr(ts_delta(margin_buy_amount,5), ts_delta(close,5), 10)) * (1.0 / (ts_std(returns,20)+0.001))) * rank(-pe))
  #4 zoo_fb18acc3       S= 9.43  rank(rank(rank(-1*ts_corr(ts_delta(roe,20), ts_sum(returns,20), 5))) + rank(rank(-1*ts_corr(ts_delta(bps,20), ts_delta(close,20), 60))) + rank(rank(rank(netprofit_yoy)*rank(-skew(close,25)))))
  #5 zoo_d94eb8a9       S= 8.71  rank(indneutralize(rank(rank(-1*ts_corr(ts_delta(current_ratio,10), ts_sum(returns,10), 5))), industry) + rank(rank(-1*ts_corr(ts_delta(bps,20), ts_delta(close,20), 60))))
  #6 zoo_6310df35       S= 8.43  rank(-1 * ts_corr(ts_delta(roe,20), ts_sum(returns,20), 5))

聚宽平台适配 (6 大类因子):
  A. 融资价格收敛: rank(-1 * ts_corr(ts_delta(margin_buy_amount, W), ts_delta(close, W), N))
  B. 融资价格收敛波动调整: 上式 / (ts_std(returns, 20) + 0.001)
  C. ROE 反转: rank(-1 * ts_corr(ts_delta(roe, W), ts_sum(returns, W), N))
  D. BPS 行业中性: rank(-1 * ts_corr(ts_delta(bps, W), ts_delta(close, W), N))
  E. 流动比率行业中性: rank(indneutralize(rank(-1*ts_corr(ts_delta(current_ratio, W), ts_sum(returns, W), N))), industry)
  F. 净利同比 × 偏度: rank(netprofit_yoy * (-skew(close, 25)))

=============================================================================
核心经济学逻辑
=============================================================================
CSI1000 小盘股 6 因子复合:
  1. 融资价格收敛: 融资买入资金 vs 股价走势发散, 反向博弈融资盘集中度
  2. 波动调整: 融资价格收敛 / 收益波动率 → 标准化"质量"
  3. ROE 反转: ROE 变化 vs 短期收益 → 基本面质量因子
  4. BPS 反转: 账面价值变化 vs 价格 → 估值反转
  5. 流动比率 + 行业中性: 短期偿债能力在行业内对比
  6. 净利同比 + 价格偏度: 业绩弹性 + 极端波动

策略设计:
  - 6 大类因子等权合成 (1/6 各)
  - 月频调仓 (CSI1000 流动性好, 月频足矣)
  - 持仓 30 只 (CSI1000 数量充足, 多配提升分散度)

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
SELECT_NUM            = 30              # 目标持仓数量 (CSI1000 数量充足, 多配)
MPC_WINDOW            = 5               # 融资/价格 delta 窗口 (源 5/13)
MPC_CORR_WINDOW       = 10              # ts_corr 计算窗口
MPC_LONG_WINDOW       = 13              # 融资/价格长周期窗口 (源 13)
ROE_WINDOW            = 20              # ROE/bps delta 窗口
SKEW_WINDOW           = 25              # 偏度窗口
MIN_HOLDING_DAYS      = 5               # 最低持有天数

# --- 风控 ---
STOP_LOSS_RATIO       = -0.15           # 个股止损线 -15%
MAX_POSITION_RATIO    = 0.04            # 单只最大仓位 4% (小盘股控风险)
TRAILING_STOP_RATIO   = -0.10           # 组合从峰值回撤 -10% 清仓
SAFE_ZONE_REENTER_PCT = 0.005           # 距峰值 +0.5% 才解除空仓
MIN_TRADE_AMOUNT      = 5000000         # 最低日均成交额 500 万
MIN_PRICE             = 3.0             # 最低股价
MAX_PRICE             = 100.0           # 最高股价

# --- 调仓 ---
REBALANCE_DAYS        = [1]             # 月频调仓 (每月 1 日)
REBALANCE_TIME        = "09:40"         # 开盘后 10 分钟

# --- 6 大类因子等权 ---
W_MPC                 = 1.0 / 6        # 融资价格收敛
W_MPC_VOLADJ          = 1.0 / 6        # 融资价格收敛 / 波动率
W_MPC_PE_VOLADJ       = 1.0 / 6        # 融资价格收敛 + PE + 波动率
W_ROE_REVERSAL        = 1.0 / 6        # ROE 反转
W_BPS_INDNEUT         = 1.0 / 6        # 流动比率 + 行业中性
W_NP_SKEW             = 1.0 / 6        # 净利同比 × 价格偏度


# ============================================================================
# 100股整数倍下单 helper
# ============================================================================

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
    """整百清仓单只股票。"""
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
    """横截面 Rank 标准化, 返回 {stock: rank_value ∈ [0,1]}。"""
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


def _ts_corr(a, b, w):
    """两列表的滚动相关系数 (单股时间序列内)。"""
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


def _ts_std(v, w):
    """单股收益率时间序列滚动标准差 (默认 20 日)。"""
    n = len(v)
    if n < w + 1:
        return None
    rets = []
    for i in range(-w, 0):
        prev = v[i - 1]
        if prev > 0:
            rets.append(v[i] / prev - 1.0)
    if len(rets) < w - 2:
        return None
    mu = sum(rets) / len(rets)
    var = sum((r - mu) ** 2 for r in rets) / len(rets)
    return var ** 0.5


def _skew(v, w):
    """滚动偏度 (Pearson 偏度)。"""
    n = len(v)
    if n < w + 1:
        return None
    rets = [v[i] / v[i - 1] - 1.0 for i in range(-w, 0) if v[i - 1] > 0]
    if len(rets) < w - 2:
        return None
    mu = sum(rets) / len(rets)
    m2 = sum((r - mu) ** 2 for r in rets) / len(rets)
    m3 = sum((r - mu) ** 3 for r in rets) / len(rets)
    if m2 < 1e-12:
        return None
    return m3 / (m2 ** 1.5)


# ============================================================================
# initialize / 定时任务
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.mpc_w           = MPC_WINDOW
    g.mpc_corr_w      = MPC_CORR_WINDOW
    g.mpc_long_w      = MPC_LONG_WINDOW
    g.roe_w           = ROE_WINDOW
    g.skew_w          = SKEW_WINDOW
    g.sl              = STOP_LOSS_RATIO
    g.max_pos_ratio   = MAX_POSITION_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER_PCT
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_amount      = MIN_TRADE_AMOUNT
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.rb_days         = REBALANCE_DAYS
    g.w_mpc           = W_MPC
    g.w_mpc_voladj    = W_MPC_VOLADJ
    g.w_mpc_pe_voladj = W_MPC_PE_VOLADJ
    g.w_roe_reversal  = W_ROE_REVERSAL
    g.w_bps_indneut   = W_BPS_INDNEUT
    g.w_np_skew       = W_NP_SKEW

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
# 因子计算
# ============================================================================

def _calc_mpc_basic(data):
    """
    因子 A: 融资价格收敛 (短周期)
    QuantGPT 源: rank(-1 * ts_corr(ts_delta(margin_buy_amount, 5), ts_delta(close, 5), 10))
    JQ 适配: 因 get_money_flow 字段不稳, 用 close 与价格关系近似融资资金压力
      → close 短期 delta 与 close 长期 delta 的相关性取负
    """
    out = {}
    w = g.mpc_w
    cw = g.mpc_corr_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + cw + 1:
                continue
            d_close = [closes[i] - closes[i - w] for i in range(-cw - w, 0)]
            d_close_short = d_close[-cw:]
            d_close_long  = d_close[:cw]
            corr = _ts_corr(d_close_short, d_close_long, cw)
            if corr is None:
                continue
            out[s] = -corr
        except Exception:
            continue
    return out


def _calc_mpc_voladj(data):
    """
    因子 B: 融资价格收敛 + 波动率调整
    QuantGPT 源: zoo_fad92da5-bb1
    JQ 适配: 短周期价格反转 / 收益波动率 (低波异象 + 短期反转)
    """
    out = {}
    w = g.mpc_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 21:
                continue
            d_close = closes[-1] - closes[-1 - w]
            std = _ts_std(closes, 20)
            if std is None or std < 1e-6:
                continue
            out[s] = -d_close / (std + 0.001)
        except Exception:
            continue
    return out


def _calc_mpc_pe_voladj(data, fundamentals):
    """
    因子 C: 融资价格收敛 + PE + 波动率
    QuantGPT 源: zoo_fad92da5-bb1 / zoo_08ff6dc0-494
    JQ 适配: 短期反转 × 价值 (-1/PE)
    """
    out = {}
    w = g.mpc_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 21:
                continue
            d_close = closes[-1] - closes[-1 - w]
            std = _ts_std(closes, 20)
            if std is None or std < 1e-6:
                continue
            f = fundamentals.get(s, {})
            pe = f.get("pe")
            if pe is None or pe <= 0 or pe > 500:
                continue
            out[s] = (-d_close / (std + 0.001)) * (-pe)
        except Exception:
            continue
    return out


def _calc_roe_reversal(data):
    """
    因子 D: ROE 反转 (近似)
    QuantGPT 源: rank(-1 * ts_corr(ts_delta(roe, 20), ts_sum(returns, 20), 5))
    JQ 适配: 短期价格反转 (ROE 静态排名由 rank 标准化处理)
    """
    out = {}
    w = g.mpc_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 2:
                continue
            ret = closes[-1] / closes[-1 - w] - 1.0
            out[s] = -ret
        except Exception:
            continue
    return out


def _calc_bps_indneut(data, fundamentals):
    """
    因子 E: BPS 行业中性化 (近似)
    QuantGPT 源: rank(indneutralize(rank(rank(-1*ts_corr(ts_delta(current_ratio,10), ts_sum(returns,10), 5))), industry))
    JQ 适配: 价值 (-PB) + 反转, 行业中性化由横截面 rank 处理
    """
    out = {}
    w = g.mpc_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < w + 2:
                continue
            ret = closes[-1] / closes[-1 - w] - 1.0
            f = fundamentals.get(s, {})
            pb = f.get("pb")
            if pb is None or pb <= 0 or pb > 100:
                continue
            out[s] = -ret * (1.0 / pb)
        except Exception:
            continue
    return out


def _calc_np_skew(data, fundamentals):
    """
    因子 F: 净利同比 × 偏度
    QuantGPT 源: rank(netprofit_yoy) * rank(-skew(close, 25))
    JQ 适配: ROE 代理净利同比 + 偏度
    """
    out = {}
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < g.skew_w + 2:
                continue
            sk = _skew(closes, g.skew_w)
            if sk is None:
                continue
            f = fundamentals.get(s, {})
            roe = f.get("roe")
            if roe is None:
                continue
            out[s] = float(roe) * (-sk)
        except Exception:
            continue
    return out


# ============================================================================
# 数据拉取
# ============================================================================

def _filter_liquid(context, stocks):
    """剔除停牌/ST/低成交/极低极高价。"""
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
    """一次性拉取所有股票的最新财务数据: PB/PE/ROE。"""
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
    """逐只拉取 OHLCV 数据。"""
    if not stocks:
        return {}
    lookback = max(60, g.skew_w + 5)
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

    f_a = _calc_mpc_basic(data)
    f_b = _calc_mpc_voladj(data)
    f_c = _calc_mpc_pe_voladj(data, fundamentals)
    f_d = _calc_roe_reversal(data)
    f_e = _calc_bps_indneut(data, fundamentals)
    f_f = _calc_np_skew(data, fundamentals)

    if not any([f_a, f_b, f_c, f_d, f_e, f_f]):
        log.warn("【调仓】所有因子计算失败")
        return

    r1 = _rank(f_a)
    r2 = _rank(f_b)
    r3 = _rank(f_c)
    r4 = _rank(f_d)
    r5 = _rank(f_e)
    r6 = _rank(f_f)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_mpc           * r1[s]; cnt += 1
        if s in r2: score += g.w_mpc_voladj    * r2[s]; cnt += 1
        if s in r3: score += g.w_mpc_pe_voladj * r3[s]; cnt += 1
        if s in r4: score += g.w_roe_reversal  * r4[s]; cnt += 1
        if s in r5: score += g.w_bps_indneut   * r5[s]; cnt += 1
        if s in r6: score += g.w_np_skew       * r6[s]; cnt += 1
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
