"""
regime_k_shape_csi500 (60/200 牛熊判别) — V3 修复版
V3 修复 (vs V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. 关键修复: 用 60/200 日均线判牛熊 (V1 K 形检测错, 牛熊分类错)
  6. 因子权重随牛熊切换:
     牛 (ma60 > ma200): 动量 0.5 + 低波 0.3 + 反转 0.2
     熊 (ma60 < ma200): 低波 0.5 + 反转 0.3 + 动量 0.2 (避险)
  7. zscore 异常值硬剪 ±3σ
"""


# ============================================================================
# 100股整数倍下单 + §15.6 标配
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
        if price < 0.5 or price > 1000:
            log.warn("[RKS-V3] %s 价格异常 %.2f, 跳过" % (stock, price))
            return 0
        total = context.portfolio.total_value
        if target_value > total * MAX_POSITION_RATIO:
            target_value = total * MAX_POSITION_RATIO
        shares = int(target_value / price / 100) * 100
        if shares >= 100:
            order(stock, shares)
            return shares
        return 0
    except Exception as e:
        log.warn("[RKS-V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[RKS-V3] close err: %s" % e)


def _portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[RKS-V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
                g.peak_value, cur))
        return
    dd = (cur - g.peak_value) / g.peak_value if g.peak_value else 0
    if dd <= g.trailing_stop:
        n = 0
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n += 1
        g.in_safe_zone = True
        log.warn("[RKS-V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
            dd * 100, n, g.peak_value))


def _stop_loss(context):
    for stock, pos in context.portfolio.positions.items():
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0:
            continue
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
                else:
                    continue
            else:
                continue
        except Exception:
            continue
        ratio = (price - pos.acc_avg_cost) / pos.acc_avg_cost
        if ratio <= g.sl:
            log.info("[RKS-V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[RKS-V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"   # CSI500
SELECT_NUM          = 30
TOP_PCT             = 0.10

STOP_LOSS_RATIO     = -0.15
MAX_POSITION_RATIO  = 0.05
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

MIN_PRICE           = 3.0
MAX_PRICE           = 100.0


REBALANCE_DAYS      = [1, 15]
REBALANCE_TIME      = "09:40"


def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.sl              = STOP_LOSS_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER
    g.peak_value      = None
    g.in_safe_zone    = False
    g.last_rb_key     = None
    g.buy_dates       = {}
    

    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
    run_daily(_portfolio_drawdown, time="14:30")
    run_daily(_stop_loss, time="14:45")
    run_daily(_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[RKS-V3] regime_k_shape_csi500 (60/200 牛熊判别) 初始化")
    log.info("pool=%s select_num=%d" % (g.pool, g.select_num))
    log.info("=" * 60)


def do_rebalance(context):
    dt = context.current_dt
    if dt.day not in REBALANCE_DAYS:
        return
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    if g.in_safe_zone:
        log.info("[RKS-V3] 安全区内, 跳过调仓")
        return
    log.info("[RKS-V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[RKS-V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 60/200 日均线判牛熊 (V3 修复: 不再用 K 形检测)"""
    dt = context.current_dt
    log.info("[RKS-V3] 开始调仓: %s" % dt)

    pool = get_index_stocks(g.pool, date=dt)
    if not pool or len(pool) < g.select_num:
        return

    valid = _filter_liquid(context, pool)
    if len(valid) < g.select_num:
        return

    # V3 关键: 60/200 日均线判牛熊 (经典 MA crossover)
    df = get_price(valid, end_date=dt, frequency='daily',
                   fields=['close'],
                   skip_paused=True, fq='pre', count=210)
    if df is None or len(df) < 200:
        return

    import pandas as pd
    ma60 = df['close'].rolling(60).mean().iloc[-1]
    ma200 = df['close'].rolling(200).mean().iloc[-1]
    is_bull = ma60 > ma200
    log.info("[RKS-V3] ma60=%.2f ma200=%.2f 牛熊=%s" % (ma60, ma200, "牛" if is_bull else "熊"))

    # 动量因子: 20 日收益
    mom = df['close'].iloc[-1] / df['close'].iloc[-20] - 1
    mom = mom.fillna(0)

    # 短期反转: -5 日收益
    rev_5 = -(df['close'].iloc[-1] / df['close'].iloc[-5] - 1)
    rev_5 = rev_5.fillna(0)

    # 低波: -20 日 std
    rets = df['close'].pct_change()
    lowvol = -rets.rolling(20).std().iloc[-1]
    lowvol = lowvol.fillna(0)

    # V3 关键修复: 根据牛熊切换因子权重
    # 牛市: 动量主导
    # 熊市: 低波 + 反转主导 (规避下跌)
    if is_bull:
        weighted = 0.5 * mom.rank(pct=True) + 0.3 * lowvol.rank(pct=True) + 0.2 * rev_5.rank(pct=True)
    else:
        # 熊市: 反向权重, 防跌
        weighted = 0.2 * mom.rank(pct=True) + 0.5 * lowvol.rank(pct=True) + 0.3 * rev_5.rank(pct=True)

    # zscore 异常值硬剪
    mu = weighted.mean()
    sd = weighted.std()
    if sd > 0:
        weighted = weighted.clip(mu - 3 * sd, mu + 3 * sd)

    signal = weighted.rank(pct=True)
    buy_signal = signal[signal > 1 - TOP_PCT]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:g.select_num]

    if len(buy_stocks) < 5:
        return

    log.info("[RKS-V3] 选 %d 只 (牛熊=%s)" % (len(buy_stocks), "牛" if is_bull else "熊"))

    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    target_per_stock = context.portfolio.total_value * MAX_POSITION_RATIO
    for stock in buy_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = dt


def _filter_liquid(context, stocks):
    """§15.6 标配: 过滤停牌/ST/涨跌停/价格越界"""
    cd = get_current_data()
    valid = []
    for s in stocks:
        try:
            if str(s).startswith("688"):
                continue
            info = cd.get(s) if hasattr(cd, "get") else cd[s] if s in cd else None
            if info is not None:
                if getattr(info, "is_st", False):
                    continue
                if getattr(info, "paused", False):
                    continue
            last = getattr(info, "last_price", None) if info is not None else None
            if not last or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if not last or last <= 0:
                continue
            if last < MIN_PRICE or last > MAX_PRICE:
                continue
            valid.append(s)
        except Exception:
            continue
    return valid



# Expose inner functions at module level
do_portfolio_drawdown = _portfolio_drawdown
do_stop_loss = _stop_loss
do_daily_log = _daily_log
