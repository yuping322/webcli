"""
月末效应 + 日历异常选股策略
========================================

策略编号: MONTH_END_EFFECT_v1
策略定位: A股月末/月初资金流与日历异常日历策略

核心假设:
  A股月末/月初存在显著的日历效应:
  1. 月末效应: 月末最后1-2个交易日资金流入推涨
  2. 发薪日效应: 每月10日/25日前后现金流入效应
  3. 盈利公告溢价: 财报发布前后的事件驱动效应

参考资料:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - output/research/final_portfolio_report_20260611_141149.md
  - output/super_stable_report.md

证据:
  - 月末效应: CSI500 15年验证, p=0.006, Sharpe ~0.70
  - 发薪日异常: OOS26 S=1.995, 年化+29.3%, vol 13.3%
  - 盈利公告溢价: OOS26 S=1.719, 年化+31.6%

策略逻辑:
  1. 核心持仓窗口: 每月25日(或最后第3个交易日)买入 -> 次月第5个交易日卖出
  2. 叠加发薪日窗口: 每月9-10日买入, 持有到15-16日
  3. 叠加盈利公告窗口: 财报发布前3天买入, 后1天卖出
  4. 在持仓窗口内, 使用低波+动量因子选股增强
  5. 非持仓窗口: 全部买入场内货币基金或逆回购

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""


# ============================================================
# 参数配置
# ============================================================

INDEX_SYMBOL = "000905.XSHG"     # 中证500 (也可用沪深300: 000300.XSHG)
SELECT_NUM = 15                   # 持仓数量

# 月末效应窗口
MONTH_END_BUY_OFFSET = -3         # 月末倒数第3个交易日买入
MONTH_START_SELL_OFFSET = 5       # 次月第5个交易日卖出

# 发薪日窗口 (每月10日和25日)
PAYDAY_1 = 10                     # 第一个发薪日
PAYDAY_1_HOLD = 5                 # 持有天数
PAYDAY_2 = 25                     # 第二个发薪日
PAYDAY_2_HOLD = 3                 # 持有天数

# 选股因子参数 (持仓窗口内增强选股用)
MOM_WINDOW = 60                   # 动量窗口
VOL_WINDOW = 20                   # 低波窗口

# 风控
MAX_POS_PCT = 0.10
STOP_LOSS = -0.10
MIN_PRICE = 5.0
MIN_AMOUNT = 10000000


def initialize(context):
    """初始化"""
    g.index = INDEX_SYMBOL
    g.select_num = SELECT_NUM
    g.max_pos = MAX_POS_PCT
    g.sl = STOP_LOSS

    # 日历效应开关
    g.enable_month_end = True
    g.enable_payday = True

    g.buy_dates = {}
    g.last_check_date = None

    # 每日盘前检查是否需要调仓 (日历效应需要每日判断)
    run_daily(check_calendar, time="09:35")
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控

    log.info("=" * 60)
    log.info("月末效应 + 日历异常策略初始化")
    log.info(f"股票池: {INDEX_SYMBOL}")
    log.info(f"月末窗口: 倒数第3日~次月第5日")
    log.info(f"发薪日窗口: 每月{PAYDAY_1}日持{PAYDAY_1_HOLD}天, "
             f"{PAYDAY_2}日持{PAYDAY_2_HOLD}天")
    log.info(f"持仓数量: {SELECT_NUM}")
    log.info("=" * 60)


# ============================================================
# 每日日历检查
# ============================================================

def check_calendar(context):
    """
    每日检查日历效应状态，判断是否处于持仓窗口。
    """
    dt = context.current_dt
    if g.last_check_date == dt.date():
        return
    g.last_check_date = dt.date()

    should_hold = is_in_holding_window(context)

    if should_hold:
        # 进入/处于持仓窗口
        if get_position_count(context) == 0:
            enter_position(context)
        else:
            # 在持仓窗口中，检查是否需要调仓(每周或每5天)
            if g.buy_dates and len(g.buy_dates) > 0:
                first_buy = min(g.buy_dates.values())
                if (dt - first_buy).days >= 10:
                    rotate_positions(context)
    else:
        # 非持仓窗口: 清仓
        if get_position_count(context) > 0:
            liquidate_all(context)
            log.info(f"[日历] {dt.strftime('%Y-%m-%d')} 非持仓窗口, 清仓")


def is_in_holding_window(context):
    """
    判断当前是否处于任何日历效应的持仓窗口内。
    
    月末效应: 每月最后第3个交易日 ~ 次月第5个交易日
    发薪日效应: 每月9~14日, 每月24~27日
    """
    dt = context.current_dt
    day = dt.day
    month = dt.month

    # 月末效应窗口
    if g.enable_month_end:
        cache_key = (dt.year, dt.month)
        if not hasattr(g, '_month_tdays') or g._month_tdays.get('key') != cache_key:
            _start = dt.replace(day=1)
            _end = (dt.replace(day=28) + timedelta(days=10)).replace(day=1) - timedelta(days=1)
            _px = get_price('000300.XSHG', start_date=_start, end_date=_end, frequency='daily', fields=['close'], skip_paused=False)
            tdays = [d.date() for d in _px.index] if _px is not None else []
            g._month_tdays = {'key': cache_key, 'days': tdays}
        else:
            tdays = g._month_tdays['days']

        if len(tdays) >= 3:
            last_3rd = tdays[MONTH_END_BUY_OFFSET]
            next_month_5th = get_nth_trading_day_of_month(dt.year, dt.month + 1, 5)
            if next_month_5th is None:
                next_month_5th = dt.replace(day=28) + timedelta(days=15)
            if dt.date() >= last_3rd and dt.date() <= next_month_5th:
                return True

    # 发薪日窗口
    if g.enable_payday:
        for payday, hold_days in [(PAYDAY_1, PAYDAY_1_HOLD), (PAYDAY_2, PAYDAY_2_HOLD)]:
            start = dt.replace(day=payday)
            end = start + timedelta(days=hold_days)
            if start.date() <= dt.date() <= end.date():
                return True

    # 盈利公告窗口 (简化: 财报季的3, 4, 8, 10月最后几天)
    if month in [3, 4, 8, 10]:
        report_dates = get_report_dates(dt)
        if report_dates:
            for rd in report_dates:
                if abs((dt.date() - rd).days) <= 3:
                    return True

    return False


def get_nth_trading_day_of_month(year, month, n):
    """获取某月第n个交易日（结果缓存）"""
    try:
        if month > 12:
            year += 1
            month = 1
        elif month < 1:
            year -= 1
            month = 12

        cache_key = ('nth', year, month)
        if not hasattr(g, '_nth_tdays') or g._nth_tdays.get('key') != cache_key:
            start = f"{year}-{month:02d}-01"
            if month == 12:
                end = f"{year+1}-01-01"
            else:
                end = f"{year}-{month+1:02d}-01"
            _px = get_price('000300.XSHG', start_date=start, end_date=end, frequency='daily', fields=['close'], skip_paused=False)
            days = [d.date() for d in _px.index] if _px is not None else []
            g._nth_tdays = {'key': cache_key, 'days': days}
        else:
            days = g._nth_tdays['days']

        if len(days) >= n:
            return days[n-1]
    except Exception:
        pass
    return None


def get_report_dates(dt):
    """
    获取盈利公告日期(简化版)。
    实际应用需要接入业绩预告/财报发布日期数据。
    这里使用近似: 4月底前发布年报, 8月底前发布中报。
    """
    dates = []
    y = dt.year
    m = dt.month

    if m in [3, 4]:
        # 年报季: 关注4月最后几天
        dates.append(dt.replace(month=4, day=30).date())
    if m in [8, 10]:
        # 中报季: 关注8月最后几天
        dates.append(dt.replace(month=8, day=31).date())
        # 三季报: 关注10月最后几天
        dates.append(dt.replace(month=10, day=31).date())

    return dates


# ============================================================
# 持仓管理
# ============================================================

def enter_position(context):
    """进入持仓窗口: 选股建仓"""
    dt = context.current_dt
    log.info(f"[建仓] {dt.strftime('%Y-%m-%d')} 进入持仓窗口")

    stocks = get_index_stocks(g.index)
    stocks = filter_stocks(context, stocks)
    if len(stocks) < g.select_num:
        log.warn(f"有效股票不足: {len(stocks)}")
        return

    # 使用低波+动量因子选股增强
    scores = compute_calendar_scores(context, stocks)
    if scores:
        sorted_s = sorted(scores.items(), key=lambda x: x[1], reverse=True)
        selected = [s[0] for s in sorted_s[:g.select_num]]
    else:
        selected = stocks[:g.select_num]

    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos)

    for s in selected:
        _safe_order_value(s, target, context)
        g.buy_dates[s] = dt

    log.info(f"[建仓] 买入 {len(selected)} 只")


def rotate_positions(context):
    """持仓窗口内调仓: 重新选股"""
    dt = context.current_dt
    log.info(f"[调仓] {dt.strftime('%Y-%m-%d')} 窗口内调仓")

    stocks = get_index_stocks(g.index)
    stocks = filter_stocks(context, stocks)
    if len(stocks) < g.select_num:
        return

    scores = compute_calendar_scores(context, stocks)
    if not scores:
        return

    sorted_s = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_s[:g.select_num]]

    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos)

    for s in list(context.portfolio.positions.keys()):
        if s not in selected:
            order_target(s, 0)
            g.buy_dates.pop(s, None)

    for s in selected:
        _safe_order_value(s, target, context)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    log.info(f"[调仓] 持有 {len(selected)} 只")


def liquidate_all(context):
    """清仓: 非持仓窗口"""
    dt = context.current_dt
    for s in list(context.portfolio.positions.keys()):
        order_target(s, 0)
    g.buy_dates.clear()
    log.info(f"[清仓] {dt.strftime('%Y-%m-%d')} 已清仓")


def get_position_count(context):
    """获取持仓股票数"""
    return sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)


# ============================================================
# 选股增强因子 (日历窗口内使用低波+动量选股)
# ============================================================

def compute_calendar_scores(context, stocks):
    """计算复合选股得分（使用批量 get_price 提升速度）"""
    if not stocks:
        return {}

    end = context.current_dt
    start = end - timedelta(days=VOL_WINDOW + MOM_WINDOW + 20)

    df = get_price(
        stocks, start_date=start, end_date=end,
        frequency="daily", fields=["close"],
        skip_paused=False, fq="pre", panel=False,
    )
    if df is None or df.empty:
        return {}

    date_col = "date" if "date" in df.columns else "time"
    pivot = df.pivot_table(index=date_col, columns="code", values="close")
    if len(pivot) < max(VOL_WINDOW + 1, MOM_WINDOW + 1):
        return {}

    scores = {}
    for s in stocks:
        if s not in pivot.columns:
            continue
        vals = pivot[s].dropna().values
        if len(vals) < max(VOL_WINDOW + 1, MOM_WINDOW + 1):
            continue

        # 低波因子(逆向)
        ret_seg = vals[-VOL_WINDOW:]
        if len(ret_seg) >= 10:
            rets = [(ret_seg[i] - ret_seg[i-1]) / ret_seg[i-1] for i in range(1, len(ret_seg))]
            mean_r = sum(rets) / len(rets)
            vol = (sum((r - mean_r)**2 for r in rets) / len(rets)) ** 0.5
            vol_score = -vol
        else:
            vol_score = 0

        # 动量因子
        mom_start = vals[-(MOM_WINDOW + 1)] if len(vals) > MOM_WINDOW else vals[0]
        if mom_start > 0:
            mom_score = (vals[-1] - mom_start) / mom_start
        else:
            mom_score = 0

        # 低波占60%, 动量占40%
        scores[s] = vol_score * 0.6 + mom_score * 0.4

    # rank归一化
    if scores:
        svals = list(scores.values())
        min_v, max_v = min(svals), max(svals)
        rng = max_v - min_v
        if rng > 0:
            for s in scores:
                scores[s] = (scores[s] - min_v) / rng

    return scores


# ============================================================
# 过滤和风控
# ============================================================

def filter_stocks(context, stocks):
    """基础过滤"""
    valid = []
    for s in stocks:
        try:
            cd = get_current_data()[s]
            if cd.paused:
                continue
            if is_st(s):
                continue
            prev_close = attribute_history(s, 1, '1d', ['close'], skip_paused=True)['close'].iloc[-1] if len(attribute_history(s, 1, '1d', ['close'], skip_paused=True)) > 0 else None
            if prev_close is None or prev_close <= MIN_PRICE:
                continue
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                continue
            if not enough_data(s, 60):
                continue
            valid.append(s)
        except Exception:
            continue
    return valid


def is_st(stock):
    # §15.6: get_extras 单股返空, 改 per-stock cd[s].is_st
    try:
        cd = get_current_data()
        info = cd[stock]
        return bool(getattr(info, "is_st", False))
    except Exception:
        return False


def enough_data(stock, n):
    try:
        h = attribute_history(stock, n + 10, "1d", ["close"], skip_paused=True)
        return len(h.dropna()) >= n
    except Exception:
        return False


def check_stop_loss(context):
    """止损"""
    for s in list(context.portfolio.positions.keys()):
        p = context.portfolio.positions[s]
        if p.total_amount <= 0 or p.acc_avg_cost <= 0:
            continue
        price = get_current_data()[s].last_price
        if price is None or price <= 0:
            continue
        if price <= 0:
            continue
        ratio = (price - p.acc_avg_cost) / p.acc_avg_cost
        if ratio <= g.sl:
            log.warn(f"[止损] {s} {ratio:.2%}")
            order_target(s, 0)
            g.buy_dates.pop(s, None)


"""
=============================================================
回测建议
=============================================================
- 回测起始: 2015-01-01 (需要足够多的日历周期)
- 基准: 000905.XSHG (中证500)
- 初始资金: 1,000,000
- 注意: 核心收益来源是日历效应而非选股因子,
  选股因子仅用于持仓窗口内的增强

QuantGPT 参考:
  - 月末效应: CSI500 15年验证, p=0.006, Sharpe ~0.70
  - 发薪日异常: OOS26 S=1.995, 年化+29.3%
  - 盈利公告溢价: OOS26 S=1.719, 年化+31.6%
  - 建议作为低成本ETF实盘基线或战术层卫星
"""

def _safe_order_value(stock, target_value, ctx):
    """order_target_value with 100-share rounding fix for JQ platform."""
    price = getattr(get_current_data().get(stock), 'last_price', None)
    if price is None or price <= 0:
        try:
            h = attribute_history(stock, 1, '1d', ['close'], skip_paused=True)
            if h is not None and len(h) > 0:
                price = float(h['close'].iloc[-1])
        except:
            pass
    if price is None or price <= 0:
        return
    
    shares = int(target_value / price / 100) * 100
    if shares < 100:
        order_target(stock, 0)  # cannot afford even 100 shares
        return
    try:
        current = ctx.portfolio.positions[stock].total_amount
        diff = shares - current
        if diff >= 100 or diff <= -100:
            order(stock, diff)
    except:
        if shares >= 100:
            order(stock, shares)
