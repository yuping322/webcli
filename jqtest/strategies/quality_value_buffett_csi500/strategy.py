"""
=============================================================================
聚宽平台策略: 质量价值巴菲特风格 (CSI500) - V5 MINIMUM VIABLE
=============================================================================
"""
from jqdata import *  # Import everything at top level (JQ best practice)

STOCK_POOL_INDEX      = "000905.XSHG"
SELECT_NUM            = 25
REBALANCE_DAYS        = [1]
REBALANCE_TIME        = "09:40"


def initialize(context):
    g.pool          = STOCK_POOL_INDEX
    g.select_num    = SELECT_NUM
    g.last_rb_key   = None
    log.info("[QVB-V5] initialize called, pool=%s" % g.pool)
    run_monthly(do_rebalance, monthday=1, time=REBALANCE_TIME)
    run_daily(do_daily_log, time="15:05")


def do_rebalance(context):
    dt = context.current_dt
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    log.info("[QVB-V5] rebalance at %s" % dt)
    pool = get_index_stocks(g.pool, date=dt)
    log.info("[QVB-V5] pool size=%d" % len(pool) if pool else 0)
    if not pool or len(pool) < g.select_num:
        g.last_rb_key = rb_key
        return
    # Fetch PE/PB for all stocks in pool
    fundamentals = {}
    try:
        q = query(
            valuation.pb_ratio,
            valuation.pe_ratio,
        ).filter(valuation.code.in_(pool))
        df = get_fundamentals(q, date=dt)
        log.info("[QVB-V5] fundamentals df len=%d" % len(df) if df is not None else 0)
        if df is not None and len(df) > 0:
            for _, row in df.iterrows():
                code = row.get("code")
                pe = row.get("pe_ratio")
                pb = row.get("pb_ratio")
                if code and pe is not None and pb is not None and pe > 0 and pb > 0 and pe < 500 and pb < 100:
                    fundamentals[code] = {"pe": float(pe), "pb": float(pb)}
    except Exception as e:
        log.warn("[QVB-V5] fundamentals err: %s" % e)
    log.info("[QVB-V5] valid fundamentals=%d" % len(fundamentals))
    if len(fundamentals) < g.select_num:
        g.last_rb_key = rb_key
        return
    # Rank by PE (lowest PE = best value)
    sorted_stocks = sorted(fundamentals.items(), key=lambda x: x[1]["pe"])
    selected = [s for s, _ in sorted_stocks[:g.select_num]]
    log.info("[QVB-V5] selected %d, Top5: %s" % (len(selected), selected[:5]))
    # Execute trades
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions
    for s, pos in list(cur.items()):
        if pos.total_amount > 0 and s not in selected:
            _close(context, s)
    for s in selected:
        _buy(context, s, target)
    g.last_rb_key = rb_key


def _close(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
                log.info("[QVB-V5] SELL %s %d" % (stock, amount))
    except Exception as e:
        log.warn("[QVB-V5] close err: %s" % e)


def _buy(context, stock, target_value):
    """§15.6 强化版 _buy (替代 V5 老版)

    关键升级 (vs V5):
      * 加 cd.get(s).last_price 取价优先 (避免 fallback 慢路径)
      * skip_paused=False → True (停牌股返空, 不返旧 close)
      * §15.6 新增: price<0.5 or price>1000 价格异常硬防御
      * §15.6 新增: 单股仓位硬上限 ≤ 50% 总资产, 防融资爆仓
      * shares<100 → return 0 (统一返回码)
    """
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        # 取价优先: get_current_data().get(s).last_price
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        # 兜底: attribute_history (停牌股返空, skip_paused=True)
        if price <= 0:
            try:
                h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    price = float(h["close"].iloc[-1])
            except Exception:
                pass
        if price <= 0:
            return 0
        # §15.6 新增: 价格异常硬防御
        if price < 0.5 or price > 1000:
            log.warn("[QVB-V6] %s 价格异常 %.2f, 跳过" % (stock, price))
            return 0
        total = context.portfolio.total_value
        shares = int(target_value / price / 100) * 100
        # §15.6 新增: 单股仓位硬上限 (≤ 50% 总资产)
        if shares * price > total * 0.5:
            shares = int(total * 0.5 / price / 100) * 100
        if shares >= 100:
            order(stock, shares)
            log.info("[QVB-V6] BUY %s %d @ %.2f" % (stock, shares, price))
            return shares
        return 0
    except Exception as e:
        log.warn("[QVB-V6] buy err: %s" % e)
        return 0


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[QVB-V5] holdings=%d value=%.0f" % (cnt, context.portfolio.total_value))
