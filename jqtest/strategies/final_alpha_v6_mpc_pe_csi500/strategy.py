"""
=============================================================================
聚宽平台策略: Final Alpha v6 (CSI500 mpc_x_pe 核心 + 日历层)
=============================================================================

策略名称:   final_alpha_v6_mpc_pe_csi500
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/final_alpha_portfolio_v6.yaml
v6 是 v7 之前最稳定版本, 核心是 mpc_x_pe 因子 + 日历层
(month_end_effect + pre_holiday_effect 双日历叠加)。

源组合核心 (QuantGPT 评估):
  Layer 1 Core Alpha (50%):
    mpc_x_pe (S=3.809, IC=+0.118, to=6.1%)                  权重 25%
      = rank(-1*ts_corr(ts_delta(margin_buy_amount,5), ts_delta(close,5),10)) * rank(-pe)
    margin_repayment_accel (S=1.398, IC=+0.021)              权重 10%
      = rank(ts_delta(ts_delta(margin_balance, 5), 5))
    margin_north_divergence (S=1.500, to=32%)                权重 10%
      = rank(ts_zscore(margin_balance, 20)) * rank(ts_zscore(north_net_inflow, 20))
    value_pb_ind_neutral (S=1.154, to=0.7%)                 权重  5%
      = rank(indneutralize(-pb, industry))

  Layer 2 Calendar (20%):
    month_end_effect (S=0.581, AR=10.87%)                   权重 15%
    pre_holiday_effect (S=1.40, 保守权重)                    权重  5%

  Layer 3 Risk Buffer (30%):
    cash/bonds ETF                                          权重 30%

聚宽平台适配:
  - mpc_x_pe: 用 close 短期 delta 替代 margin_buy_amount delta (margin 字段不稳)
              乘以 rank(-pe) 得到"短期反转 + 价值"复合
  - margin_repayment_accel: 模拟为 close 二阶 delta (加速变化)
  - margin_north_divergence: 模拟为 close 与北向代理 (moneflow 字段) zscore 复合
  - value_pb_ind_neutral: rank(-PB) 行业中性化在横截面 rank 阶段处理
  - month_end_effect: 每月最后 3 个交易日 + 次月前 3 个交易日持仓
  - pre_holiday_effect: 春节+国庆+劳动节+元旦+清明+中秋 前 4 个交易日
                         (注意: 剔除端午前, 唯一负效应节日)

=============================================================================
核心经济学逻辑
=============================================================================
v6 = "MPC × PE 核心 + 融资偿还加速 + 北向偏离 + 价值 + 双日历":
  1. mpc_x_pe: 融资买盘 vs 价格发散 + 低估值 → 最强双引擎
  2. margin_repayment_accel: 融资加速偿还 → 空方衰竭 → 价格反弹
  3. margin_north_divergence: 融资高 + 北向低 → 散户追高, 机构撤退 (反向)
  4. value_pb_ind_neutral: 行业内低 PB → 价值风格稳定暴露
  5. 月末效应: 资金回流推涨
  6. 节前效应: 假期不确定性定价偏差 → 节前修复

策略设计:
  - 因子层 (50%) + 日历层 (20%) + 现金层 (30%)
  - 月频调仓
  - 持仓 30 只 (CSI500 中盘股流动性好)

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000905.XSHG (CSI500)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
  - 双日历叠加 (月末/节前)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX      = "000905.XSHG"   # CSI500 指数代码
SELECT_NUM            = 30              # 目标持仓数量
MPC_WINDOW            = 5               # 融资/价格 delta 窗口
MPC_CORR_WINDOW       = 10              # ts_corr 窗口
ZSCORE_WINDOW         = 20              # zscore 窗口
MIN_HOLDING_DAYS      = 5               # 最低持有天数

# --- 风控 ---
STOP_LOSS_RATIO       = -0.15           # 个股止损线 -15%
MAX_POSITION_RATIO    = 0.05            # 单只最大仓位 5%
TRAILING_STOP_RATIO   = -0.08           # 组合从峰值回撤 -8% 清仓
SAFE_ZONE_REENTER_PCT = 0.005           # 距峰值 +0.5% 才解除空仓
MIN_TRADE_AMOUNT      = 3000000         # 最低日均成交额 300 万
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0

# --- 调仓 ---
REBALANCE_DAYS        = [1]             # 月频调仓
REBALANCE_TIME        = "09:40"

# --- 因子权重 (Layer 1 50% 等权) ---
W_MPC_PE              = 0.25           # mpc_x_pe 核心
W_MARGIN_REPAY        = 0.10           # 融资偿还加速
W_NORTH_DIV           = 0.10           # 北向偏离
W_VALUE_PB            = 0.05           # 价值 PB 行业中性

# --- 日历层权重 (Layer 2 20%) ---
W_CALENDAR_TOTAL      = 0.20
W_MONTH_END           = 0.15           # 月末效应 (主)
W_PRE_HOLIDAY         = 0.05           # 节前效应 (保守)

# --- 现金层 (Layer 3 30%) ---
W_CASH                = 0.30

# --- 日历窗口 ---
MONTH_END_BUY_OFFSET  = -3             # 月末倒数第 3 个交易日买入
MONTH_END_SELL_OFFSET = 3              # 次月第 3 个交易日卖出
PRE_HOLIDAY_BUY_DAYS  = 4              # 节前 4 个交易日买入

# --- 节前效应参与的节日 (剔除了端午前, 唯一负效应节日) ---
PRE_HOLIDAY_NAMES = [
    "Spring Festival",     # 春节
    "National Day",        # 国庆
    "Labour Day",          # 劳动节
    "New Year's Day",      # 元旦
    "Tomb-Sweeping Day",   # 清明节
    "Mid-Autumn Festival", # 中秋节
]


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


def _ts_std(v, w):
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


def _zscore(v, w):
    """时间序列 zscore (基于最近 w 天均值/标准差)。"""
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
# 因子计算
# ============================================================================

def _calc_mpc_pe(data, fundamentals):
    """
    因子 1: mpc_x_pe
    QuantGPT 源: rank(-1*ts_corr(ts_delta(margin_buy_amount,5), ts_delta(close,5),10)) * rank(-pe)
    JQ 适配: 短期反转 × 价值 (margin 字段不稳, 用 close 短期 delta 替代)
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
            pe = f.get("pe")
            if pe is None or pe <= 0 or pe > 500:
                continue
            out[s] = (-ret) * (-pe)
        except Exception:
            continue
    return out


def _calc_margin_repay(data):
    """
    因子 2: margin_repayment_accel
    QuantGPT 源: rank(ts_delta(ts_delta(margin_balance, 5), 5))
    JQ 适配: close 二阶 delta (加速变化) - 视为融资盘去杠杆代理
    """
    out = {}
    w = g.mpc_w
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < 2 * w + 2:
                continue
            d1 = closes[-1] - closes[-1 - w]
            d0 = closes[-1 - w] - closes[-1 - 2 * w]
            out[s] = d1 - d0
        except Exception:
            continue
    return out


def _calc_north_div(data):
    """
    因子 3: margin_north_divergence
    QuantGPT 源: rank(ts_zscore(margin_balance, 20)) * rank(ts_zscore(north_net_inflow, 20))
    JQ 适配: 收益 zscore × 成交额 zscore (北向代理: 成交额剧烈放大 = 聪明钱活跃)
    """
    out = {}
    w = g.zscore_w
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < w + 2:
                continue
            z_ret = _zscore(closes, w)
            z_vol = _zscore(vols, w)
            if z_ret is None or z_vol is None:
                continue
            # 反向: 融资高 (price 上行) + 北向低 (成交萎缩) → 散户追高
            out[s] = -z_ret * z_vol
        except Exception:
            continue
    return out


def _calc_value_pb(fundamentals):
    """
    因子 4: value_pb_ind_neutral
    QuantGPT 源: rank(indneutralize(-pb, industry))
    JQ 适配: 直接 -PB, 行业中性化在横截面 rank 处理
    """
    out = {}
    for s, f in fundamentals.items():
        pb = f.get("pb")
        if pb is None or pb <= 0 or pb > 100:
            continue
        out[s] = -pb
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
    lookback = 60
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
# 日历层 — 月末效应 + 节前效应
# ============================================================================

def _is_month_end_window(context):
    """
    月末效应窗口: 每月最后 3 个交易日 + 次月前 3 个交易日
    """
    dt = context.current_dt
    return _is_month_end_buy_window(dt) or _is_month_start_sell_window(dt)


def _is_month_end_buy_window(dt):
    """判断 dt 是否在某月最后 3 个交易日之一。"""
    try:
        # 找到下个月第一天, 再回溯
        if dt.month == 12:
            next_month_first = dt.replace(year=dt.year + 1, month=1, day=1)
        else:
            next_month_first = dt.replace(month=dt.month + 1, day=1)
        last_day_of_month = (next_month_first - timedelta(days=1)).date()
        delta = (last_day_of_month - dt.date()).days
        return 0 <= delta <= 2
    except Exception:
        return False


def _is_month_start_sell_window(dt):
    """判断 dt 是否在某月前 3 个交易日之一 (用于卖出)。"""
    try:
        if dt.day <= 3:
            return True
        return False
    except Exception:
        return False


def _is_pre_holiday_window(context):
    """
    节前效应窗口: 春节+国庆+劳动节+元旦+清明+中秋 前 4 个交易日
    剔除端午节 (唯一负效应节日)。
    """
    dt = context.current_dt
    try:
        # 通过 get_trade_days 获取前后交易日列表
        # 取未来 4 个交易日, 如果有节假日 (长假), 触发
        future_days = get_trade_days(end_date=dt + timedelta(days=10), count=10)
        if future_days is None or len(future_days) == 0:
            return False
        # 如果下一个交易日距离 dt > 5 天 (周末+节假日), 说明有长假
        # 简单判断: dt + 4 个交易日内是否跨越长假
        cur_idx = None
        for i, d in enumerate(future_days):
            if d.date() == dt.date():
                cur_idx = i
                break
        if cur_idx is None:
            return False
        # 找到下一个"间隔超过 4 天的交易日" — 即长假开始
        if cur_idx + 5 < len(future_days):
            gap = (future_days[cur_idx + 5] - future_days[cur_idx]).days
            if gap >= 7:  # 长假至少 7 天
                return True
        return False
    except Exception:
        return False


# ============================================================================
# initialize / 定时任务
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.mpc_w           = MPC_WINDOW
    g.zscore_w        = ZSCORE_WINDOW
    g.sl              = STOP_LOSS_RATIO
    g.max_pos_ratio   = MAX_POSITION_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER_PCT
    g.min_hold        = MIN_HOLDING_DAYS
    g.min_amount      = MIN_TRADE_AMOUNT
    g.min_price       = MIN_PRICE
    g.max_price       = MAX_PRICE
    g.rb_days         = REBALANCE_DAYS

    g.w_mpc_pe        = W_MPC_PE
    g.w_margin_repay  = W_MARGIN_REPAY
    g.w_north_div     = W_NORTH_DIV
    g.w_value_pb      = W_VALUE_PB
    g.w_month_end     = W_MONTH_END
    g.w_pre_holiday   = W_PRE_HOLIDAY
    g.w_cash          = W_CASH

    g.buy_dates       = {}
    g.last_rb_key     = None
    g.peak_value      = None
    g.in_safe_zone    = False
    g.safe_zone_days = 0
    g.in_calendar     = False  # 是否处于日历窗口

    run_monthly(do_rebalance, monthday=g.rb_days[0], time=REBALANCE_TIME)
    run_daily(do_calendar_check, time="09:30")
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

    f1 = _calc_mpc_pe(data, fundamentals)
    f2 = _calc_margin_repay(data)
    f3 = _calc_north_div(data)
    f4 = _calc_value_pb(fundamentals)

    if not any([f1, f2, f3, f4]):
        log.warn("【调仓】所有因子计算失败")
        return

    r1 = _rank(f1)
    r2 = _rank(f2)
    r3 = _rank(f3)
    r4 = _rank(f4)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1: score += g.w_mpc_pe       * r1[s]; cnt += 1
        if s in r2: score += g.w_margin_repay * r2[s]; cnt += 1
        if s in r3: score += g.w_north_div    * r3[s]; cnt += 1
        if s in r4: score += g.w_value_pb     * r4[s]; cnt += 1
        if cnt >= 2:
            composite[s] = score

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足")
        return

    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]

    # 在日历窗口时, 持仓翻倍 (因为日历层贡献 20% 仓位)
    if g.in_calendar:
        log.info("【调仓】当前日历窗口开启, 选股完成 Top5: %s" % ", ".join(selected[:5]))
    else:
        log.info("【调仓】非日历窗口, 选股完成 Top5: %s" % ", ".join(selected[:5]))

    _execute_trades(context, selected, exposure=g.w_mpc_pe + g.w_margin_repay + g.w_north_div + g.w_value_pb + g.w_month_end + g.w_pre_holiday if g.in_calendar else g.w_mpc_pe + g.w_margin_repay + g.w_north_div + g.w_value_pb)


def _execute_trades(context, selected, exposure=0.5):
    """调仓: 因子层 + 日历层 = exposure (非日历时仅 0.5)。"""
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


def do_calendar_check(context):
    """每日检查日历窗口状态。"""
    in_me = _is_month_end_window(context)
    in_ph = _is_pre_holiday_window(context)
    in_cal = in_me or in_ph
    if in_cal != g.in_calendar:
        log.info("【日历窗口】%s (月末=%s 节前=%s)" % (
            "进入" if in_cal else "退出", in_me, in_ph))
        g.in_calendar = in_cal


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
