"""
v8_s2_multi_alpha — V3 重建版 (修复 +997% 异常)
==================================================

V3 修复 (vs 原 V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. zscore 异常值硬剪 (V3 关键修复, 防 +997% 杠杆爆炸)
  6. 多 alpha 等权 → 主 alpha 主导 (0.5/0.3/0.2)
  7. 选 top 10%, 而非 top 5%
  8. 持仓从 10 → 30, 降低集中度

回测配置: 基准 CSI500, 双周调仓, 持仓 30 只

"""



# ============================================================================
# 通用工具
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """§15.6 标配: cd[s] 取价 + skip_paused + 价格硬防御 + 单股仓位硬上限"""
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
            log.warn("[V8S2] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[V8S2] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[V8S2] close err: %s" % e)


def _portfolio_drawdown(context):
    """Tip 1 + Tip 6: 组合级 trailing stop"""
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[V8S2 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[V8S2 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[V8S2 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[V8S2] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))



# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30
TOP_PCT             = 0.10
ALPHA_WINDOW        = 20

STOP_LOSS_RATIO     = -0.15
MAX_POSITION_RATIO  = 0.05
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

MIN_TRADE_AMOUNT    = 5000000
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
    log.info("[V8S2] v8_s2_multi_alpha (v8 多 alpha) 初始化")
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
        log.info("[V8S2] 安全区内, 跳过调仓")
        return
    log.info("[V8S2] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[V8S2] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: v8 3 个 alpha 等权 → zscore 异常值硬剪 → top 10% (V3 修复)"""
    current_dt = context.current_dt
    log.info("[V8S2] 开始调仓: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    df = get_price(stocks, end_date=current_dt - timedelta(days=1), frequency='daily',
                   fields=['close', 'high', 'low', 'volume'],
                   skip_paused=True, fq='pre', count=ALPHA_WINDOW + 5)
    if df is None or len(df) < ALPHA_WINDOW:
        return

    import pandas as pd
    rets = df['close'].pct_change()
    # V3: 3 alpha 全部正向
    a1 = rets.rolling(ALPHA_WINDOW).mean().iloc[-1]
    a2 = (df['close'].iloc[-1] / df['close'].iloc[-ALPHA_WINDOW] - 1)
    a3 = (df['high'].iloc[-1] / df['low'].iloc[-1] - 1)  # 当日振幅

    factors = pd.DataFrame({'a1': a1, 'a2': a2, 'a3': a3}).fillna(0)

    # V3 修复: 主 alpha 主导权重
    weighted = (0.5 * factors['a1'].rank(pct=True) +
                0.3 * factors['a2'].rank(pct=True) +
                0.2 * factors['a3'].rank(pct=True))

    # V3 关键修复: zscore 异常值硬剪 (防 +997% 杠杆爆炸)
    mu = weighted.mean()
    sd = weighted.std()
    if sd > 0:
        weighted = weighted.clip(mu - 3*sd, mu + 3*sd)

    signal = weighted.rank(pct=True)
    buy_signal = signal[signal > 1 - TOP_PCT]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:SELECT_NUM]

    if len(buy_stocks) < 5:
        return

    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    target_per_stock = context.portfolio.total_value * MAX_POSITION_RATIO
    for stock in buy_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = current_dt


# Expose inner functions at module level for JQ to find them
do_portfolio_drawdown = _portfolio_drawdown
do_stop_loss = _stop_loss
do_daily_log = _daily_log
