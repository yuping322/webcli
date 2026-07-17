from datetime import timedelta
"""
F15_资金流强度 — V3 修复版 (修复 -1812% 异常)
==============================================

V3 修复 (vs V1):
  1. §15.6: cd[s] 取价 + skip_paused + 价格硬防御 (0.5-1000)
  2. §15.6: 仓位硬上限 5%
  3. §15.6: 100 股整数倍
  4. Tip 1:  组合级 trailing stop -10%
  5. Tip 2:  双周调仓
  6. Tip 3:  MAX_POSITION_RATIO 0.10 → 0.05
  7. F15 因子方向修正:
     - V1: ratio = net_amount_l / total, 在熊市"大单持续卖出"期选 top
     - V3: 改成 rank(net_amount_l) 绝对值, 选真正 net buyers
     - V3: 加 zscore 异常值硬剪 ±3σ
     - V3: 加 |net_amount_l| > 总成交 1% 的最小交易过滤 (避免低流动性股入选)
  8. F15 加 trend filter: 近 5 日收益率必须 > 0 (避免选"大单持续卖出"的票)

回测配置:
  - 基准: CSI500 (000905.XSHG)
  - 初始资金: 1,000,000
  - 调仓频率: 双周
  - 选股: top 10% 净买入 + 动量确认 → 取 30 只
"""


# JQ 平台: get_money_flow 是全局函数, 但部分环境需显式导入
try:
    from jqdata import get_money_flow
except ImportError:
    pass


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"
SELECT_NUM          = 30
TOP_PCT             = 0.10
HOLDING_DAYS        = 10                # 双周 = 10 个交易日
PERIOD              = 20                # 资金流统计天数
MIN_FLOW_ABS        = 1e6               # 最小净流入 100 万 (避免低流动性股入选)
MOM_WINDOW          = 5                 # 短期动量窗口

# --- 风控 (Tip 1, 3) ---
STOP_LOSS_RATIO     = -0.15
MAX_POSITION_RATIO  = 0.05
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

MIN_TRADE_AMOUNT    = 5000000
MIN_PRICE           = 3.0
MAX_PRICE           = 100.0

# --- 调仓 (Tip 2) ---
REBALANCE_DAYS      = [1, 15]
REBALANCE_TIME      = "09:40"


# ============================================================================
# 工具函数
# ============================================================================

def _to_stock_code(c):
    """int -> str code like '000108.XSHE'"""
    try:
        s = str(int(c)).zfill(6)
        if s.startswith(('60', '68', '90')):
            return s + '.XSHG'
        return s + '.XSHE'
    except Exception:
        return c


def _norm_idx(idx):
    try:
        return pd.Index([_to_stock_code(str(int(c))) for c in idx])
    except Exception:
        return idx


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
            log.warn("[F15V3] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[F15V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[F15V3] close err: %s" % e)


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    g.pool            = STOCK_POOL_INDEX
    g.select_num      = SELECT_NUM
    g.top_pct         = TOP_PCT
    g.period          = PERIOD
    g.min_flow        = MIN_FLOW_ABS
    g.mom_w           = MOM_WINDOW
    g.sl              = STOP_LOSS_RATIO
    g.trailing_stop   = TRAILING_STOP_RATIO
    g.safe_reentry    = SAFE_ZONE_REENTER
    g.peak_value      = None
    g.in_safe_zone    = False
    g.last_rb_key     = None
    g.buy_dates       = {}

    run_monthly(do_rebalance, monthday=REBALANCE_DAYS, time=REBALANCE_TIME)
    run_daily(do_portfolio_drawdown, time="14:30")
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("[F15V3] F15_资金流强度 v3 hybrid 初始化")
    log.info("pool=%s select_num=%d period=%d" % (g.pool, g.select_num, g.period))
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
        log.info("[F15V3] 安全区内, 跳过调仓")
        return
    log.info("[F15V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[F15V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[F15V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[F15V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
            dd * 100, n, g.peak_value))


def do_stop_loss(context):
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
            log.info("[F15V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[F15V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: F15 资金流因子 → 选 top 10% + 动量确认 → 取 30 只 → §15.6 下单"""
    current_dt = context.current_dt
    log.info("[F15V3] 开始调仓: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    try:
        mf = get_money_flow(stocks, end_date=current_dt - timedelta(days=1), count=g.period + 5,
                            fields=['net_amount_l', 'net_amount_main'])
    except Exception as e:
        log.error("[F15V3] get_money_flow failed: %s" % e)
        return

    if mf is None or len(mf) == 0:
        log.warn("[F15V3] 资金流数据为空")
        return

    # 取最近一天的截面
    if isinstance(mf.index, pd.MultiIndex):
        last_date = mf.index.get_level_values(0).max()
        df_last = mf.xs(last_date, level=0)
    else:
        df_last = mf

    # V3 修复 1: 用绝对值 (净流入), 而非 ratio (在熊市 ratio 失真)
    f15_latest = df_last['net_amount_l'].copy()

    # 索引归一化
    try:
        new_idx = _norm_idx(f15_latest.index)
        f15_latest.index = new_idx
    except Exception:
        pass
    f15_latest = f15_latest.reindex(stocks).fillna(0)  # V3: 缺失填 0 而非 0.5

    # V3 修复 2: 过滤低流动性股 (|net_amount_l| < 100 万)
    f15_latest[f15_latest.abs() < g.min_flow] = 0

    # V3 修复 3: zscore 异常值硬剪
    mu = f15_latest.mean()
    sd = f15_latest.std()
    if sd > 0:
        f15_latest = f15_latest.clip(lower=mu - 3*sd, upper=mu + 3*sd)

    # V3 修复 4: 选真正的 net buyers (top 10%)
    if not isinstance(f15_latest, pd.Series):
        f15_latest = pd.Series(f15_latest)
    signal = f15_latest.rank(pct=True)
    buy_signal = signal[signal > 1 - g.top_pct]
    candidate_stocks = buy_signal.sort_values(ascending=False).index.tolist()

    # V3 修复 5: 动量过滤 (近 5 日收益 > 0)
    final_stocks = []
    for stock in candidate_stocks:
        try:
            h = attribute_history(stock, g.mom_w, "1d", ["close"], skip_paused=True)
            if h is None or len(h) < g.mom_w:
                continue
            ret_5d = (h["close"].iloc[-1] / h["close"].iloc[0]) - 1.0
            if ret_5d > 0:
                final_stocks.append(stock)
                if len(final_stocks) >= g.select_num:
                    break
        except Exception:
            continue

    if len(final_stocks) < 5:
        log.warn("[F15V3] 动量过滤后 < 5 只, 跳过")
        return

    log.info("[F15V3] F15信号 %.0f~%.0f, 候选 %d 只 → 动量过滤后 %d 只" % (
        f15_latest.min(), f15_latest.max(), len(candidate_stocks), len(final_stocks)))

    # 清仓不在目标列表的
    for stock in list(context.portfolio.positions.keys()):
        if stock not in final_stocks:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    # §15.6: 等权 + 仓位硬上限
    total = context.portfolio.total_value
    n = max(len(final_stocks), 1)
    target_per_stock = total * MAX_POSITION_RATIO

    for stock in final_stocks:
        _safe_order_value(context, stock, target_per_stock)
        g.buy_dates[stock] = current_dt
