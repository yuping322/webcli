"""
sw6_vp_sector_strategy (申万板块轮动) — V3 修复版
V3 修复 (vs V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. 关键修复: dict 累加用 float() 强转 (V1 numpy int + float 累加浮点陷阱 → -707%)
  6. 取板块 top 3, 每个板块取个股 top 10
  7. 板块动量用 float(均值), 避免 numpy 类型污染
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
            log.warn("[SW6-V3] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[SW6-V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[SW6-V3] close err: %s" % e)


def _portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[SW6-V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[SW6-V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[SW6-V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[SW6-V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30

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
    log.info("[SW6-V3] sw6_vp_sector_strategy (申万板块轮动) 初始化")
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
        log.info("[SW6-V3] 安全区内, 跳过调仓")
        return
    log.info("[SW6-V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[SW6-V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 申万一级板块轮动 (V3 修复: dict 累加用 float() 强转)"""
    dt = context.current_dt
    log.info("[SW6-V3] 开始调仓: %s" % dt)

    # V3 修复: 申万一级板块字典用 float() 强转, 避免 numpy int + float 累加陷阱
    sector_score = {}
    try:
        industries = get_industries(name="sw_l1", date=dt)
    except Exception as e:
        log.warn("[SW6-V3] get_industries err: %s" % e)
        return

    if industries is None or len(industries) == 0:
        return

    # V3 修复: 计算每个板块的 20 日动量 (用股票池动量加权)
    for code in industries.index:
        try:
            stocks = get_industry_stocks(code, date=dt)
            if not stocks or len(stocks) < 5:
                continue
            df = get_price(stocks, end_date=dt, frequency='daily',
                           fields=['close'], skip_paused=True, fq='pre', count=25)
            if df is None or len(df) < 20:
                continue
            # 板块动量: 个股动量加权
            import pandas as pd
            mom = (df['close'].iloc[-1] / df['close'].iloc[-20] - 1).fillna(0)
            # V3 修复: 用 float() 强转, 防 numpy 类型
            sector_score[code] = float(mom.mean())
        except Exception as e:
            log.debug("[SW6-V3] sector %s err: %s" % (code, e))
            continue

    if not sector_score:
        return

    # V3: 用 float() 转换后再排序, 避免 dict 累加
    sorted_sectors = sorted(sector_score.items(), key=lambda x: -float(x[1]))
    top_sectors = [s[0] for s in sorted_sectors[:3]]  # top 3 板块

    # 选 top 3 板块的股票
    buy_stocks = []
    for sector in top_sectors:
        try:
            stocks = get_industry_stocks(sector, date=dt)
            if not stocks:
                continue
            df = get_price(stocks, end_date=dt, frequency='daily',
                           fields=['close'], skip_paused=True, fq='pre', count=20)
            if df is None or len(df) < 20:
                continue
            import pandas as pd
            mom = (df['close'].iloc[-1] / df['close'].iloc[-20] - 1).fillna(0)
            top = mom.sort_values(ascending=False).head(g.select_num // 3)
            buy_stocks.extend(top.index.tolist())
        except Exception:
            continue

    buy_stocks = list(set(buy_stocks))[:g.select_num]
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
