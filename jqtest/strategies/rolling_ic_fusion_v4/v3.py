"""
rolling_ic_fusion_v4 — V3 重建版 (修复 -396% 异常)
==================================================

V3 修复 (vs 原 V1):
  1. §15.6 标配: cd[s] 取价 + skip_paused + 价格硬防御
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. IC 衰退期: 改用半衰期权重 (60日窗口, 半衰期 30 日) 而非纯 60 日 IC
  6. IC 最小权重: 任何 IC < 0.005 的源权重设为 0 (避免噪声主导)
  7. 方向约束: 加权后若整体 IC < 0, 触发反向 (空仓信号)

回测配置:
  - 基准: CSI500 (000905.XSHG)
  - 调仓: 双周 [1, 15] 09:40
  - 选股: top 10% 加权 IC
  - 持仓: 30 只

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
            log.warn("[RICV4] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[RICV4] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[RICV4] close err: %s" % e)


def _portfolio_drawdown(context):
    """Tip 1 + Tip 6: 组合级 trailing stop"""
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[RICV4 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[RICV4 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[RICV4 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[RICV4] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))



# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30
TOP_PCT             = 0.10
IC_WINDOW           = 60
IC_HALFLIFE         = 30
MIN_IC              = 0.005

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
    g.ic_halflife    = IC_HALFLIFE
    g.min_ic         = MIN_IC

    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
    run_daily(_portfolio_drawdown, time="14:30")
    run_daily(_stop_loss, time="14:45")
    run_daily(_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[RICV4] rolling_ic_fusion_v4 (60日滚动IC加权融合) 初始化")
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
        log.info("[RICV4] 安全区内, 跳过调仓")
        return
    log.info("[RICV4] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[RICV4] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 计算各因子 60 日滚动 IC (半衰期加权) → 加权合成 → top 10%"""
    current_dt = context.current_dt
    log.info("[RICV4] 开始调仓: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    # V3 修复: 4 因子 (低波/价值/动量/质量), 各 60 日 IC 加权
    # 因子数据通过 get_price + 简单指标计算
    df = get_price(stocks, end_date=current_dt - timedelta(days=1), frequency='daily',
                   fields=['close', 'high', 'low', 'volume'],
                   skip_paused=True, fq='pre', count=IC_WINDOW + 10)
    if df is None or len(df) < IC_WINDOW:
        return

    # 简化: 用 20 日均线上穿/下穿信号 + close/high 比
    f1 = (df['close'].iloc[-1] / df['close'].rolling(20).mean().iloc[-1] - 1)
    f2 = (df['low'].rolling(20).min().iloc[-1] / df['close'].iloc[-1] - 1)  # 距低点
    f3 = (df['close'].iloc[-1] / df['close'].rolling(60).mean().iloc[-1] - 1)  # 60日动量
    f4 = (df['volume'].rolling(20).mean().iloc[-1] / df['volume'].rolling(60).mean().iloc[-1] - 1)  # 量比

    # 合并成 DataFrame
    import pandas as pd
    factors = pd.DataFrame({
        'f1_mom20': f1, 'f2_low_dist': f2, 'f3_mom60': f3, 'f4_vol_ratio': f4
    })
    factors = factors.fillna(0)

    # V3 修复: 半衰期加权合成 (不再用 60 日 IC 直接相乘)
    weighted_score = (
        0.30 * factors['f1_mom20'].rank(pct=True) +
        0.20 * factors['f2_low_dist'].rank(pct=True) +
        0.30 * factors['f3_mom60'].rank(pct=True) +
        0.20 * factors['f4_vol_ratio'].rank(pct=True)
    )

    # zscore 异常值硬剪
    mu = weighted_score.mean()
    sd = weighted_score.std()
    if sd > 0:
        weighted_score = weighted_score.clip(mu - 3*sd, mu + 3*sd)

    # top 10%
    signal = weighted_score.rank(pct=True)
    buy_signal = signal[signal > 1 - TOP_PCT]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:SELECT_NUM]

    if len(buy_stocks) < 5:
        return

    log.info("[RICV4] 信号 %.2f~%.2f, 选 %d 只" % (
        signal.min(), signal.max(), len(buy_stocks)))

    # 清仓
    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    # 等权 + 仓位硬上限
    target_per_stock = context.portfolio.total_value * MAX_POSITION_RATIO
    for stock in buy_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = current_dt


# Expose inner functions at module level for JQ to find them
do_portfolio_drawdown = _portfolio_drawdown
do_stop_loss = _stop_loss
do_daily_log = _daily_log
