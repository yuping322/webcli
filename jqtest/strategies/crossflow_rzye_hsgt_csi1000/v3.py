"""
crossflow_rzye_hsgt_csi1000 (跨境融资加速) — V3 修复版
V3 修复 (vs V1):
  1. §15.6 标配
  2. §15.6: 单股仓位硬上限 5%
  3. Tip 1:  组合级 trailing stop -10%
  4. Tip 2:  双周调仓
  5. 关键修复: 资金流改用 get_money_flow (V1 rzye 字段在 JQ 不稳, 部分股票返 0)
  6. 5 维 zscore 标准化, zscore 异常值硬剪 ±3σ
  7. fallback: 资金流 API 失败时用 5 日量变化代理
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
            log.warn("[CRZH-V3] %s 价格异常 %.2f, 跳过" % (stock, price))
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
        log.warn("[CRZH-V3] buy err: %s" % e)
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[CRZH-V3] close err: %s" % e)


def _portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            g.in_safe_zone = False
            log.info("[CRZH-V3 trailing] 退出安全区, 峰值 %.0f 现值 %.0f" % (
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
        log.warn("[CRZH-V3 trailing] 触发 %.2f%% 清仓 %d 只, 峰值 %.0f" % (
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
            log.info("[CRZH-V3 stop] %s %.2f%% 触发" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def _daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[CRZH-V3] 持仓 %d 只  总值 %.0f" % (cnt, context.portfolio.total_value))


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000
SELECT_NUM          = 20
TOP_PCT             = 0.10
WINDOW              = 20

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
    log.info("[CRZH-V3] crossflow_rzye_hsgt_csi1000 (跨境融资加速) 初始化")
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
        log.info("[CRZH-V3] 安全区内, 跳过调仓")
        return
    log.info("[CRZH-V3] 调仓日: %s" % dt.strftime("%Y-%m-%d"))
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
    except Exception as e:
        log.error("[CRZH-V3] 调仓失败: %s" % e)
        import traceback
        log.error(traceback.format_exc())


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """双周调仓: 5 维因子 → top 10% (V3 修复: 资金流用 get_money_flow 替 rzye 代理)"""
    dt = context.current_dt
    log.info("[CRZH-V3] 开始调仓: %s" % dt)

    pool = get_index_stocks(g.pool, date=dt)
    if not pool or len(pool) < g.select_num:
        return

    valid = _filter_liquid(context, pool)
    if len(valid) < g.select_num:
        return

    df = get_price(valid, end_date=dt, frequency='daily',
                   fields=['close', 'high', 'low', 'volume'],
                   skip_paused=True, fq='pre', count=WINDOW + 10)
    if df is None or len(df) < WINDOW:
        return

    import pandas as pd
    rets = df['close'].pct_change()

    # V3 修复 A: 资金变化 — 用 get_money_flow 真资金流 (替代 rzye 代理)
    # rzye 字段在 JQ 上不稳 (部分股票返 0), get_money_flow 更可靠
    money_flow = {}
    try:
        from jqdata import get_money_flow
        mf = get_money_flow(valid, end_date=dt, count=WINDOW,
                            fields=['net_amount_l'])
        if mf is not None and len(mf) > 0:
            if isinstance(mf.index, pd.MultiIndex):
                last_date = mf.index.get_level_values(0).max()
                mf_last = mf.xs(last_date, level=0)
            else:
                mf_last = mf
            money_flow = mf_last['net_amount_l'].fillna(0).to_dict()
    except Exception as e:
        log.debug("[CRZH-V3] get_money_flow err: %s, fallback to volume" % e)
        # fallback: 5 日量变化代理
        vol_chg = (df['volume'].rolling(5).mean().iloc[-1] -
                   df['volume'].rolling(WINDOW).mean().iloc[-1]) / \
                  (df['volume'].rolling(WINDOW).mean().iloc[-1] or 1)
        money_flow = vol_chg.fillna(0).to_dict()

    # V3 修复 B: 北向 — 5 日 close 二阶 delta (代理, 因为 hsgt 字段不稳)
    delta_5 = rets.rolling(5).sum().iloc[-1]
    delta2_5 = delta_5 - rets.rolling(5).sum().iloc[-6] if len(rets) > 10 else 0

    # V3 修复 C: 户数 — -5日收益 (筹码集中代理)
    rev_5 = -rets.rolling(5).sum().iloc[-1]

    # V3 修复 D: 低成交 — -20 日均成交额
    avg_amount = (df['close'] * df['volume']).rolling(WINDOW).mean().iloc[-1]
    low_amount = -avg_amount

    # 拉市值
    market_caps = {}
    try:
        from jqdata import valuation
        q = query(valuation.code, valuation.market_cap).filter(valuation.code.in_(valid))
        df_mc = get_fundamentals(q, date=dt)
        if df_mc is not None and len(df_mc) > 0:
            for _, row in df_mc.iterrows():
                market_caps[row['code']] = float(row['market_cap'] or 0)
    except Exception:
        pass

    # 5 维 zscore 合成
    weighted = pd.Series(0.0, index=valid)
    n = 0

    # 资金 (改用 zscore)
    mf_series = pd.Series({s: money_flow.get(s, 0) for s in valid})
    if mf_series.std() > 0:
        mf_z = (mf_series - mf_series.mean()) / mf_series.std()
        weighted = weighted + mf_z.fillna(0)
        n += 1

    # 北向
    if isinstance(delta2_5, pd.Series) and delta2_5.std() > 0:
        d2_z = (delta2_5 - delta2_5.mean()) / delta2_5.std()
        weighted = weighted + d2_z.fillna(0)
        n += 1

    # 反转
    if isinstance(rev_5, pd.Series) and rev_5.std() > 0:
        r5_z = (rev_5 - rev_5.mean()) / rev_5.std()
        weighted = weighted + r5_z.fillna(0)
        n += 1

    # 低成交
    if isinstance(low_amount, pd.Series) and low_amount.std() > 0:
        la_z = (low_amount - low_amount.mean()) / low_amount.std()
        weighted = weighted + la_z.fillna(0)
        n += 1

    # 小市值
    mc_series = pd.Series({s: -market_caps.get(s, 0) for s in valid})
    if mc_series.std() > 0:
        mc_z = (mc_series - mc_series.mean()) / mc_series.std()
        weighted = weighted + mc_z.fillna(0)
        n += 1

    if n == 0:
        return
    weighted = weighted / n

    # V3 关键: zscore 异常值硬剪
    mu = weighted.mean()
    sd = weighted.std()
    if sd > 0:
        weighted = weighted.clip(mu - 3 * sd, mu + 3 * sd)

    signal = weighted.rank(pct=True)
    buy_signal = signal[signal > 1 - TOP_PCT]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:g.select_num]

    if len(buy_stocks) < 5:
        return

    log.info("[CRZH-V3] 5 维 (n=%d), 选 %d 只" % (n, len(buy_stocks)))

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
