#!/usr/bin/env python3
import re

HELPER_CODE = """

# ============================================================
# 100-share helper (v4 fix)
# ============================================================
def _safe_order_value(context, stock, target_value):
    try:
        if target_value is None or target_value <= 0:
            return 0
        cd = get_current_data().get(stock)
        if cd is None:
            return 0
        price = getattr(cd, "last_price", 0) or getattr(cd, "close", 0)
        if price is None or price <= 0:
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order_helper] %s 失败: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close_helper] %s 失败: %s" % (stock, e))


"""

def find_first_def(text):
    m = re.search("\ndef [a-zA-Z_]", text)
    return m.start() if m else -1


def fix_strategy(filepath, pairs):
    with open(filepath, 'r') as f:
        content = f.read()
    if '_safe_order_value' not in content:
        pos = find_first_def(content)
        if pos >= 0:
            content = content[:pos] + HELPER_CODE + content[pos:]
            print("  %s: helper inserted" % filepath)
    n = 0
    for old, new in pairs:
        if old in content:
            content = content.replace(old, new)
            n += 1
            print("    OK: %s" % old[:50])
        else:
            print("    MISS: %s" % old[:50])
    with open(filepath, 'w') as f:
        f.write(content)
    return n

print("\n=== wq_three_factors.py ===")
fix_strategy('wq_three_factors.py', [
    ("""    for stock in list(context.portfolio.positions.keys()):
        if stock not in selected:
            order_target_value(stock, 0)
            g.buy_dates.pop(stock, None)""",
     """    for stock in list(context.portfolio.positions.keys()):
        if stock not in selected:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)"""),
    ("""    for stock in selected:
        order_target_value(stock, target_per_stock)
        if stock not in g.buy_dates:
            g.buy_dates[stock] = dt""",
     """    for stock in selected:
        _safe_order_value(context, stock, target_per_stock)
        if stock not in g.buy_dates:
            g.buy_dates[stock] = dt"""),
])

print("\n=== v7_close_amount_neut.py ===")
fix_strategy('v7_close_amount_neut.py', [
    ("""        for s in list(context.portfolio.positions.keys()):
            if s not in target_stocks:
                order_target_value(s, 0)""",
     """        for s in list(context.portfolio.positions.keys()):
            if s not in target_stocks:
                _safe_close_position(context, s)"""),
    ("""        for s, target in target_stocks.items():
            order_target_value(s, target)""",
     """        for s, target in target_stocks.items():
            _safe_order_value(context, s, target)"""),
])

print("\n=== b_group_fundamental.py ===")
fix_strategy('b_group_fundamental.py', [
    ("""        for s in list(context.portfolio.positions.keys()):
            if s not in target_stocks:
                order_target_value(s, 0)""",
     """        for s in list(context.portfolio.positions.keys()):
            if s not in target_stocks:
                _safe_close_position(context, s)"""),
    ("""        for s, target in target_stocks.items():
            order_target_value(s, target)""",
     """        for s, target in target_stocks.items():
            _safe_order_value(context, s, target)"""),
])

print("\n=== csi1000_lowvol_stable.py ===")
fix_strategy('csi1000_lowvol_stable.py', [
    ("""    # 卖出不在持仓中的股票
    for stock in context.portfolio.positions:
        if stock not in selected:
            order_target_value(stock, 0)
            log.info(f"[调仓] 卖出 {stock}")""",
     """    # 卖出不在持仓中的股票
    for stock in list(context.portfolio.positions.keys()):
        if stock not in selected:
            _safe_close_position(context, stock)
            log.info("[调仓] 卖出 %s" % stock)"""),
    ("""        order_target_value(stock, target_value)
        g.stock_buy_price[stock] = get_current_data()[stock].close
        g.stock_peak_price[stock] = get_current_data()[stock].close""",
     """        _safe_order_value(context, stock, target_value)
        try:
            cd = get_current_data().get(stock)
            if cd:
                g.stock_buy_price[stock] = cd.close
                g.stock_peak_price[stock] = cd.close
        except Exception:
            pass"""),
    ("""                    order_target_value(stock, position.total_amount - sell_value)""",
     """                    try:
                        diff = int((position.total_amount - sell_value) / 100) * 100
                        if diff >= 100:
                            order(stock, -diff)
                    except Exception:
                        pass"""),
])

print("\nAll 4 strategies patched.")
