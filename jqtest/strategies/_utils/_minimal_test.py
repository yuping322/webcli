"""Minimal test strategy - just trade top 5 CSI500 stocks monthly."""
import math
from datetime import timedelta

STOCK_POOL_INDEX = "000905.XSHG"
SELECT_NUM = 5
REBALANCE_DAYS = [1]
REBALANCE_TIME = "09:40"

def initialize(context):
    g.pool = STOCK_POOL_INDEX
    g.select_num = SELECT_NUM
    g.last_rb_key = None
    log.info("[TEST] initialize called, pool=%s" % g.pool)
    run_monthly(do_rebalance, monthday=1, time=REBALANCE_TIME)
    run_daily(do_daily_log, time="15:05")

def do_rebalance(context):
    dt = context.current_dt
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    log.info("[TEST] rebalance at %s" % dt)
    pool = get_index_stocks(g.pool, date=dt)
    log.info("[TEST] pool size=%d" % len(pool) if pool else 0)
    if not pool or len(pool) < g.select_num:
        g.last_rb_key = rb_key
        return
    # Just pick first 5 stocks (no filter, no fundamentals)
    selected = pool[:g.select_num]
    log.info("[TEST] selected: %s" % selected)
    total = context.portfolio.total_value
    target = total / len(selected)
    for s in selected:
        try:
            cd = get_current_data()
            p = getattr(cd.get(s), 'last_price', None) if cd else None
            if not p or p <= 0:
                hist = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                if hist is not None and len(hist) > 0:
                    p = float(hist["close"].iloc[-1])
            if p and p > 0:
                shares = int(target / p / 100) * 100
                if shares >= 100:
                    order(s, shares)
                    log.info("[TEST] BUY %s %d shares @ %.2f" % (s, shares, p))
        except Exception as e:
            log.warn("[TEST] order err: %s" % e)
    g.last_rb_key = rb_key

def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[TEST] holdings=%d value=%.0f" % (cnt, context.portfolio.total_value))
