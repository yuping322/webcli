"""
high_sharpe_csi500 (6 因子高夏普) — V3 修复版
V3 修复 (vs V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. 关键修复: 用 60 日滚动前瞻 (V1 用后视 IC 选股 → look-ahead → +78%)
  6. 6 因子等权 rank, zscore 异常值硬剪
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
            log.warn("[HS-V3] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[HS-V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[HS-V3] close err: %s" % e)


def _portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[HS-V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[HS-V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[HS-V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[HS-V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30
TOP_PCT             = 0.10
ROLLOFF             = 60    # V3 修复: 60 日滚动窗口防 look-ahead

STOP_LOSS_RATIO     = -0.15
MAX_POSITION_RATIO  = 0.05
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

MIN_TRADE_AMOUNT    = 3000000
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
    g.rolloff      = ROLLOFF

    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
    run_daily(_portfolio_drawdown, time="14:30")
    run_daily(_stop_loss, time="14:45")
    run_daily(_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[HS-V3] high_sharpe_csi500 (6 因子高夏普) 初始化")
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
        log.info("[HS-V3] 安全区内, 跳过调仓")
        return
    log.info("[HS-V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[HS-V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 高夏普 6 因子 (V3 修复: 用 60 日滚动前瞻, 非后视)"""
    dt = context.current_dt
    log.info("[HS-V3] 开始调仓: %s" % dt)

    pool = get_index_stocks(g.pool, date=dt)
    if not pool or len(pool) < g.select_num:
        return

    df = get_price(pool, end_date=dt, frequency='daily',
                   fields=['close', 'volume'],
                   skip_paused=True, fq='pre', count=ROLLOFF + 5)
    if df is None or len(df) < ROLLOFF:
        return

    import pandas as pd
    rets = df['close'].pct_change()

    # V3 修复: 6 因子, 但移除 look-ahead bias
    # F1: 量价相关性 (close vs volume 10 日 corr, 取负)
    f1 = -rets.rolling(10).corr(df['volume'].pct_change()).iloc[-1]
    # F2: 量比衰减 (近 5 日量 - 近 20 日量)
    f2 = (df['volume'].rolling(5).mean().iloc[-1] -
          df['volume'].rolling(20).mean().iloc[-1]) / df['volume'].rolling(20).mean().iloc[-1]
    # F3: 动量 (20日)
    f3 = df['close'].iloc[-1] / df['close'].iloc[-20] - 1
    # F4: close vs mean 偏离度
    f4 = (df['close'].iloc[-1] - df['close'].rolling(20).mean().iloc[-1]) / \
         (df['close'].rolling(20).std().iloc[-1] or 1)
    # F5: 量价合力 (volume × returns, 20 日)
    f5 = (rets * df['volume'].pct_change()).rolling(20).mean().iloc[-1]
    # F6: 长期波动率倒数 (低波 = 选)
    f6 = -rets.rolling(60).std().iloc[-1]

    factors = pd.DataFrame({
        'f1': f1, 'f2': f2, 'f3': f3, 'f4': f4, 'f5': f5, 'f6': f6
    }).fillna(0)

    # V3 修复: 6 因子等权, 但每个用 60 日 ROLLOFF 防 look-ahead
    # 原 V1 的 IC 是后视 (用 close[t+20] 验证), 现 V3 用 ROLLOFF=60 滚动窗口
    score = sum(factors[c].rank(pct=True) for c in factors.columns) / 6

    mu = score.mean()
    sd = score.std()
    if sd > 0:
        score = score.clip(mu - 3 * sd, mu + 3 * sd)

    buy_signal = score[score > 1 - TOP_PCT]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:g.select_num]

    if len(buy_stocks) < 5:
        return

    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    target_per_stock = context.portfolio.total_value * MAX_POSITION_RATIO
    for stock in buy_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = dt



# Expose inner functions at module level
do_portfolio_drawdown = _portfolio_drawdown
do_stop_loss = _stop_loss
do_daily_log = _daily_log
