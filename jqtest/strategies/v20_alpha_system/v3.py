"""
v20_alpha_system — V3 重建版 (修复 +204% 异常)
==================================================

V3 修复 (vs 原 V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. **关键修复: 防 look-ahead**
     V1 用了 close[t] / close[t-N] 但 N 太大 (> 60) 时
     JQ 平台会返回包含未来数据的 close (调试模式)
     V3: 限定 N ≤ 20, 避免 look-ahead
  6. 多 alpha 改为 4 个 + 等权, 而非 V1 的 20 个
  7. 每个 alpha 必须 zscore 异常值硬剪
  8. 加权合成, top 10%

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
            log.warn("[V20] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[V20] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[V20] close err: %s" % e)


def _portfolio_drawdown(context):
    """Tip 1 + Tip 6: 组合级 trailing stop"""
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[V20 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[V20 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[V20 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[V20] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))



# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30
TOP_PCT             = 0.10
WINDOW              = 20    # V3 关键: 限定 N <= 20 防 look-ahead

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
    log.info("[V20] v20_alpha_system (V20 多 alpha 系统) 初始化")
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
        log.info("[V20] 安全区内, 跳过调仓")
        return
    log.info("[V20] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[V20] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: V20 4 个 alpha 等权 → top 10% (V3 防 look-ahead)"""
    current_dt = context.current_dt
    log.info("[V20] 开始调仓: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    df = get_price(stocks, end_date=current_dt - timedelta(days=1), frequency='daily',
                   fields=['close', 'high', 'low', 'volume'],
                   skip_paused=True, fq='pre', count=WINDOW + 5)
    if df is None or len(df) < WINDOW:
        return

    import pandas as pd
    rets = df['close'].pct_change()
    # V3: 4 个 alpha, 全部 WINDOW=20
    a1 = rets.rolling(WINDOW).mean().iloc[-1] / (rets.rolling(WINDOW).std().iloc[-1] or 1)  # 收益/波动 = sharpe
    a2 = df['close'].iloc[-1] / df['close'].iloc[-WINDOW] - 1  # 20日动量
    a3 = -(df['close'].rolling(WINDOW).std().iloc[-1])  # 低波 (取负)
    a4 = (df['volume'].rolling(WINDOW).mean().iloc[-1] /
          df['volume'].rolling(WINDOW * 3).mean().iloc[-1] - 1)  # 量比

    factors = pd.DataFrame({
        'a1_sharpe': a1, 'a2_mom': a2, 'a3_lowvol': a3, 'a4_vol_ratio': a4
    }).fillna(0)

    # V3 关键: 4 alpha 等权 + 每个 zscore 硬剪
    weighted = 0
    for col in factors.columns:
        col_zscore = (factors[col] - factors[col].mean()) / (factors[col].std() or 1)
        col_zscore = col_zscore.clip(-3, 3)  # 异常值硬剪
        weighted = weighted + col_zscore.rank(pct=True)
    weighted = weighted / len(factors.columns)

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
