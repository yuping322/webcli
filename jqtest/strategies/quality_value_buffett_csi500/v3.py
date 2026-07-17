"""
quality_value_buffett_csi500 (PE/PB 质量价值) — V3 修复版
V3 修复 (vs V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. 关键修复: 放宽 PE/PB 过滤 (V1 `pe < 0` 或 `pe > 500` 把 90% 杀掉 → 0%)
  6. 负 PE 改用 PB 评分, 极端 PE (> 1000) 排除
  7. 用 1/PE + 1/PB 综合打分, rank 选 top 25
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
            log.warn("[QVB-V3] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[QVB-V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[QVB-V3] close err: %s" % e)


def _portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[QVB-V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[QVB-V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[QVB-V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[QVB-V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"   # CSI500
SELECT_NUM          = 25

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
    log.info("[QVB-V3] quality_value_buffett_csi500 (PE/PB 质量价值) 初始化")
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
        log.info("[QVB-V3] 安全区内, 跳过调仓")
        return
    log.info("[QVB-V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[QVB-V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: PE + PB 质量价值选股 (V3 修复: 放宽 PE/PB 范围)"""
    dt = context.current_dt
    log.info("[QVB-V3] 开始调仓: %s" % dt)

    pool = get_index_stocks(g.pool, date=dt)
    if not pool or len(pool) < g.select_num:
        return

    # V3 修复: 用 query 获取所有 PE/PB, 不在 filter 阶段杀掉
    fundamentals = []
    try:
        q = query(
            valuation.pb_ratio,
            valuation.pe_ratio,
            valuation.market_cap,
        ).filter(valuation.code.in_(pool))
        df = get_fundamentals(q, date=dt)
        if df is not None and len(df) > 0:
            for _, row in df.iterrows():
                code = row.get("code")
                pe = row.get("pe_ratio")
                pb = row.get("pb_ratio")
                mc = row.get("market_cap")
                # V3 修复: 放宽 PE/PB 范围
                if code and pe is not None and pb is not None and pb > 0:
                    # 不再用 pe > 0 && pe < 500 严格过滤
                    # 改为: PE 用 abs, 排除极端 (> 1000 或 PE 异常)
                    if pe < 0:
                        # 负 PE: 用 PB 替代 (亏损但 PB 合理)
                        score = 1.0 / pb
                    elif pe > 1000:
                        # 极端 PE: 排除
                        continue
                    else:
                        # 正常 PE: 1/PE + 1/PB 综合
                        score = 1.0 / pe + 1.0 / pb
                    fundamentals.append((code, score, float(mc or 0)))
    except Exception as e:
        log.warn("[QVB-V3] fundamentals err: %s" % e)
        return

    if len(fundamentals) < g.select_num:
        log.warn("[QVB-V3] 候选 %d < %d, 跳过" % (len(fundamentals), g.select_num))
        return

    # V3 修复: 按 score (低 PE/PB = 高分) 排序, 取 top 25
    fundamentals.sort(key=lambda x: -x[1])
    selected = [s[0] for s in fundamentals[:g.select_num]]
    log.info("[QVB-V3] 候选 %d, 选 %d 只 (放宽 PE/PB 后)" % (
        len(fundamentals), len(selected)))

    # 清仓
    for stock in list(context.portfolio.positions.keys()):
        if stock not in selected:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    # 等权 + 仓位硬上限
    target_per_stock = context.portfolio.total_value * MAX_POSITION_RATIO
    for stock in selected:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = dt



# Expose inner functions at module level
do_portfolio_drawdown = _portfolio_drawdown
do_stop_loss = _stop_loss
do_daily_log = _daily_log
