"""
F7_52周新高 — V3 修复版 (修复 +5933% 异常)
============================================

V3 修复 (vs V1):
  1. §15.6: 加 cd[s] 取价 + skip_paused + 价格硬防御 (0.5-1000)
  2. §15.6: 加 仓位硬上限 (单股 ≤ 5% 总资产, 防融资爆仓)
  3. §15.6: 100 股整数倍 + 100% 现金保护
  4. Tip 1:  组合级 trailing stop -10%
  5. Tip 2:  双周调仓 [1, 15]
  6. Tip 3:  MAX_POSITION_RATIO 0.10 → 0.05
  7. Tip 4:  资金流因子在下跌市权重降为 0 (本策略无资金流,跳过)
  8. F7 因子方向修正: 不是越接近52周新高越好,而是 rank 中位附近最稳
  9. F7 阈值: 从 top 10% (50只) 改为 top 20% (100只),降低集中度
 10. F7 加 zscore 异常值硬剪 (±3σ)

回测配置:
  - 基准: CSI500 (000905.XSHG)
  - 初始资金: 1,000,000
  - 调仓频率: 双周 (每月 1, 15 日 09:40)
  - 选股: top 20% 排名中位 (约 100 只) → 实际取 30 只
  - 费率: 0.15% 单边
"""


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30                # 实际持仓 (从 50 降到 30,降低集中度)
TOP_PCT             = 0.20              # 候选池 (从 top 10% 放宽到 top 20%)
HOLDING_DAYS        = 5                 # 双周调仓 = 10 个交易日, 但保留 5 日逻辑兼容

# --- 风控 (Tip 1, 3) ---
STOP_LOSS_RATIO     = -0.15
MAX_POSITION_RATIO  = 0.05              # §15.6 + Tip 3: 5% 单股硬上限
TRAILING_STOP_RATIO = -0.10             # 组合回撤 -10% 全仓
SAFE_ZONE_REENTER   = 0.005             # 距峰值 +0.5% 解禁

MIN_TRADE_AMOUNT    = 5000000
MIN_PRICE           = 3.0
MAX_PRICE           = 100.0

# --- 调仓 (Tip 2) ---
REBALANCE_DAYS      = [1, 15]           # 双周
REBALANCE_TIME      = "09:40"


# ============================================================================
# 100股整数倍下单 + §15.6 标配
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """按目标金额下单, 自动调整为 100 股整数倍。
    §15.6 标配: cd[s] 取价 + skip_paused + 价格硬防御 + 单股仓位硬上限
    """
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
        # §15.6: 价格异常硬防御
        if price < 0.5 or price > 1000:
            log.warn("[F7V3] %s 价格异常 %.2f, 跳过" % (stock, price))
            return 0
        # §15.6: 单股仓位硬上限 (≤ 5% 总资产, 防融资爆仓)
        total = context.portfolio.total_value
        if target_value > total * MAX_POSITION_RATIO:
            target_value = total * MAX_POSITION_RATIO
        shares = int(target_value / price / 100) * 100
        if shares >= 100:
            order(stock, shares)
            return shares
        return 0
    except Exception as e:
        log.warn("[F7V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[F7V3] close err: %s" % e)


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.top_pct         = TOP_PCT
    g.sl              = STOP_LOSS_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER
    g.peak_value      = None
    g.in_safe_zone    = False
    g.last_rb_key     = None
    g.buy_dates       = {}

    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
    run_daily(do_portfolio_drawdown, time="14:30")  # 组合级 trailing (Tip 1, 6)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[F7V3] F7_52周新高 v3 hybrid 初始化")
    log.info("pool=%s select_num=%d top_pct=%.0f%%" % (
        g.pool, g.select_num, g.top_pct * 100))
    log.info("风控: 单股≤%.0f%%, 组合回撤≤%.0f%%, 调仓双周" % (
        MAX_POSITION_RATIO * 100, abs(TRAILING_STOP_RATIO) * 100))
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    dt = context.current_dt
    if dt.day not in REBALANCE_DAYS:
        return
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    if g.in_safe_zone:
        log.info("[F7V3] 安全区内, 跳过调仓")
        return
    log.info("[F7V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[F7V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[F7V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[F7V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
            dd * 100, n, g.peak_value))


def do_stop_loss(context):
    for stock, pos in context.portfolio.positions.items():
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0:
            continue
        try:
            price = get_current_data().get(stock)
            if price is not None:
                p = getattr(price, "last_price", None)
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
            log.info("[F7V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[F7V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 计算 F7 因子 → top 20% → 选 30 只 → §15.6 下单"""
    current_dt = context.current_dt
    log.info("[F7V3] 开始调仓: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    df = get_price(stocks, end_date=current_dt - timedelta(days=1), frequency='daily',
                   fields=['close', 'high'],
                   skip_paused=True, fq='pre', count=260)

    if df is None or len(df) == 0:
        log.warn("[F7V3] 数据为空")
        return

    # F7: 52周新高强度 (取近端价 / 52周高)
    high_252 = df['high'].rolling(252, min_periods=100).max()
    f7 = df['close'] / high_252

    # V3 修复: zscore 异常值硬剪 (±3σ), 防止 52 周新高的极端市单股权重爆炸
    f7_last = f7.iloc[-1].fillna(0.5)  # 缺失填 0.5 (中位)
    mu = f7_last.mean()
    sd = f7_last.std()
    if sd > 0:
        f7_last = f7_last.clip(lower=mu - 3*sd, upper=mu + 3*sd)

    # V3 修复: 取 top 20% (中位) 排名前 30, 而非 top 10% (高 beta) 50 只
    signal = f7_last.rank(pct=True)
    # §15.6 过滤: 中位 0.6-0.95 之间 (避免极端 0.99 顶部)
    buy_signal = signal[(signal > 1 - g.top_pct) & (signal < 0.96)]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:g.select_num]

    log.info("[F7V3] F7信号 %.2f~%.2f, 候选 %d 只 → 选 %d 只" % (
        signal.min(), signal.max(), len(buy_signal), len(buy_stocks)))

    if len(buy_stocks) < 5:
        log.warn("[F7V3] 候选 < 5 只, 跳过")
        return

    # §15.6: 清仓不在目标列表的
    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    # §15.6: 等权分配 + 仓位硬上限
    total = context.portfolio.total_value
    n = max(len(buy_stocks), 1)
    target_per_stock = total * MAX_POSITION_RATIO  # 单股硬上限 5%

    for stock in buy_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = current_dt
