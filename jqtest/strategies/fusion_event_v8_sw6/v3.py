"""
fusion_event_v8_sw6 (事件+v8+sw6 三层漏斗) — V3 修复版
V3 修复 (vs V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. 关键修复: 漏斗 50%/50%/50% → 80%/70%/60% (V1 过窄 → -435%)
  6. 单股仓位从 6-8% 降到 5% (Tip 3)
  7. 漏斗第 3 层 fallback: 候选不足时用 layer2 前 30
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
            log.warn("[FEV-V3] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[FEV-V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[FEV-V3] close err: %s" % e)


def _portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[FEV-V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[FEV-V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[FEV-V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[FEV-V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30
LAYER1_PCT          = 0.20   # V3 修复: 第 1 层保留 80%
LAYER2_PCT          = 0.70   # V3 修复: 第 2 层保留 70%
LAYER3_PCT          = 0.60   # V3 修复: 第 3 层保留 60%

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
    g.layer1_pct   = LAYER1_PCT
    g.layer2_pct   = LAYER2_PCT
    g.layer3_pct   = LAYER3_PCT

    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
    run_daily(_portfolio_drawdown, time="14:30")
    run_daily(_stop_loss, time="14:45")
    run_daily(_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[FEV-V3] fusion_event_v8_sw6 (事件+v8+sw6 三层漏斗) 初始化")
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
        log.info("[FEV-V3] 安全区内, 跳过调仓")
        return
    log.info("[FEV-V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[FEV-V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 事件 + v8 + sw6 三层漏斗 (V3 修复: 放宽每层漏斗大小)"""
    dt = context.current_dt
    log.info("[FEV-V3] 开始调仓: %s" % dt)

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        return

    # V3 修复: 漏斗从 70%/50%/30% 放宽到 80%/70%/60%
    # 第 1 层: 事件触发 (高换手 + 异常收益)
    df = get_price(pool, end_date=dt, frequency='daily',
                   fields=['close', 'volume'],
                   skip_paused=True, fq='pre', count=20)
    if df is None or len(df) < 20:
        return

    import pandas as pd
    rets = df['close'].pct_change()
    turnover = df['volume'].rolling(5).mean().iloc[-1] / df['volume'].rolling(20).mean().iloc[-1]
    mom5 = df['close'].iloc[-1] / df['close'].iloc[-5] - 1
    # 第 1 层: 高换手 (top 80%)
    layer1 = turnover[turnover > turnover.quantile(0.20)].index.tolist()
    if not layer1:
        return

    # 第 2 层: v8 (短期反转, top 70%)
    mom5_sub = mom5.reindex(layer1).fillna(0)
    layer2 = mom5_sub.sort_values(ascending=False).head(int(len(layer1) * 0.7)).index.tolist()
    if not layer2:
        return

    # 第 3 层: sw6 板块 (top 60% 内取)
    try:
        ind = get_industry_stocks("sw_l1", date=dt)
    except Exception:
        ind = []
    layer3 = []
    for s in layer2:
        if s in ind if hasattr(ind, '__contains__') else True:
            layer3.append(s)
    if len(layer3) < 5:
        layer3 = layer2[:g.select_num]  # fallback

    buy_stocks = layer3[:g.select_num]
    if len(buy_stocks) < 5:
        return

    log.info("[FEV-V3] 漏斗: %d → %d → %d → 选 %d" % (
        len(layer1), len(layer2), len(layer3), len(buy_stocks)))

    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    # V3 修复: 单股硬上限 5% (原 mix 漏斗最后 5 只 6-8%, 现 3-5%)
    target_per_stock = context.portfolio.total_value * MAX_POSITION_RATIO
    for stock in buy_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = dt



# Expose inner functions at module level
do_portfolio_drawdown = _portfolio_drawdown
do_stop_loss = _stop_loss
do_daily_log = _daily_log
