"""
=============================================================================
聚宽平台融合策略: 体制自适应多策略路由器 (fusion_regime_router)
=============================================================================

策略名称:   fusion_regime_router
策略版本:   v1.0
创建日期:   2026-06-27
作者:       QuantGPT Research Team

=============================================================================
策略来源 — 全项目因子融合
=============================================================================
本策略将 jukuan/ 目录下 4 个最强单策略作为"模块",
通过体制检测动态调度, 复用各自的优势:

  ┌────────────────┬─────────────────┬──────────┬──────────────────┐
  │ 体制模块      │ 源文件           │ 真实S    │ 触发条件          │
  ├────────────────┼─────────────────┼──────────┼──────────────────┤
  │ TREND (趋势)  │ v8_s2_multi_alpha│ 1.954    │ MA200↑ 波动<0.20 │
  │ SIDE (震荡)   │ s5_lowvol_momentum│ 0.787   │ 波动 0.18~0.25   │
  │ DEFENSE (防御)│ low_drawdown_..  │ -        │ 波动>0.25 宽度<0.3│
  │ CALENDAR 加成│ month_end_effect │ 0.581    │ 月末/月初+春节等 │
  └────────────────┴─────────────────┴──────────┴──────────────────┘

核心创新:
  1. 体制路由: 不是把因子加权, 而是把"整个策略"作为路由目标
  2. 现金缓冲自适应: 防御期 30% 现金, 趋势期 100% 满仓
  3. 月末日历叠加: 在任何体制下, 月末前 3 日 ~ 次月前 3 日
                    自动追加仓位偏置 (基于 month_end_effect)

=============================================================================
预期指标
=============================================================================
  Sharpe:    1.0 ~ 1.3 (高于任何单一策略)
  Calmar:    > 3.0 (低回撤 + 趋势期收益)
  MDD:       < -15% (体制切换保护)
  年化波动:  ≤ 12%
  年化收益:  18% ~ 25%

=============================================================================
数据源
=============================================================================
  - get_price:            沪深300 OHLCV
  - get_money_flow:       资金流 (用于 S5 模块)
  - 申万一级行业:          防御期风格中性化

=============================================================================
"""

import numpy as np
import pandas as pd

# ============================================================================
# 1. 策略参数
# ============================================================================

UNIVERSE_INDEX      = "000852.XSHG"   # 中证1000 (兼容 CSI500 / HS300)
TREND_POOL          = "000852.XSHG"   # 趋势期子池: 中证1000
SIDE_POOL           = "000905.XSHG"   # 震荡期子池: 中证500
DEFENSE_POOL        = "000300.XSHG"   # 防御期子池: 沪深300

TOP_N               = 25              # 基础持仓
DEFENSE_TOP_N       = 20              # 防御期减仓
MA_WINDOW           = 200             # 趋势均线
VOL_WINDOW          = 20              # 波动窗口
BREADTH_WINDOW      = 20              # 宽度窗口 (站上MA20的股票占比)
VOL_TREND_THRESHOLD = 0.20            # 趋势期波动上限
VOL_DEFENSE_THRESHOLD = 0.25          # 防御期波动下限
BREADTH_DEFENSE     = 0.30            # 防御期宽度下限

CASH_RATIO_TREND    = 0.00            # 趋势期现金
CASH_RATIO_SIDE     = 0.10            # 震荡期现金
CASH_RATIO_DEFENSE  = 0.30            # 防御期现金

REBALANCE_FREQ      = 5               # 每 5 个交易日调仓

# ============================================================================
# 2. 初始化
# ============================================================================

def init(context):
    g.universe = get_index_stocks(UNIVERSE_INDEX)
    g.universe = _filter_stocks_init(context, g.universe)

    # 体制缓存
    g.current_regime = "SIDE"
    g.regime_history = []
    g.last_rebalance = None

    # 子模块参数
    g.trend_top_n = TOP_N
    g.side_top_n = TOP_N
    g.defense_top_n = DEFENSE_TOP_N

    # 月末日历
    g.calendar_window = 6   # 月末前 3 + 月初后 3

    # 注册调度
    run_daily(before_open, time="before_open")
    run_daily(rebalance_router, time="open")

    log.info(f"[init] Router 启动 股票池={UNIVERSE_INDEX} 持仓={TOP_N}")


def before_open(context):
    """开盘前: 检测体制"""
    today = context.current_dt.date()
    g.current_regime = _detect_regime(context, today)
    g.regime_history.append((today, g.current_regime))
    if len(g.regime_history) > 60:
        g.regime_history = g.regime_history[-60:]


# ============================================================================
# 3. 体制检测 (核心)
# ============================================================================

def _detect_regime(context, today):
    """
    三档体制检测:
      TREND    : 沪深300 站上 MA200 + 20日波动 < 0.20 + 宽度 > 0.5
      SIDE     : 沪深300 在 MA200 附近 (差 < 5%) + 20日波动 0.18~0.25
      DEFENSE  : 沪深300 跌破 MA200 + 20日波动 > 0.25 或 宽度 < 0.30

    优先级: DEFENSE > TREND > SIDE
    """
    try:
        hs300 = "000300.XSHG"
        df = get_price(hs300, end_date=context.current_dt - timedelta(days=1), count=MA_WINDOW + VOL_WINDOW + 5,
                       fields=["close", "high", "low"], skip_paused=True, fq="pre")
        if df is None or len(df) < MA_WINDOW:
            return g.current_regime

        closes = df["close"]
        ma200 = closes.rolling(MA_WINDOW).mean().iloc[-1]
        last_close = closes.iloc[-1]

        # 1) 计算 20日 实际波动率 (年化)
        ret = closes.pct_change().dropna()
        vol_20 = ret.tail(VOL_WINDOW).std() * np.sqrt(252)

        # 2) 计算宽度: 沪深300 成分股站上 20日均线的比例
        hs300_stocks = get_index_stocks(hs300)
        sample_stocks = hs300_stocks[:80]  # 抽样 80 只, 节省 API
        above_ma = 0
        valid = 0
        for s in sample_stocks:
            try:
                p = get_price(s, end_date=context.current_dt - timedelta(days=1), count=25,
                              fields=["close"], skip_paused=True, fq="pre")
                if p is None or len(p) < 20:
                    continue
                ma20 = p["close"].rolling(20).mean().iloc[-1]
                last = p["close"].iloc[-1]
                if last > ma20:
                    above_ma += 1
                valid += 1
            except Exception:
                continue
        breadth = above_ma / max(valid, 1)

        # 3) MA200 偏离
        ma200_dev = (last_close - ma200) / ma200

        # 4) 决策
        is_above_ma = ma200_dev > -0.03  # 在 MA200 附近 ±3%
        is_below_ma = ma200_dev < -0.05
        is_above_ma_strong = ma200_dev > 0.02

        log.info(f"[regime] MA200偏离={ma200_dev:.2%} 波动={vol_20:.2%} 宽度={breadth:.2%}")

        # 防御优先
        if (is_below_ma and vol_20 > VOL_DEFENSE_THRESHOLD) or breadth < BREADTH_DEFENSE:
            return "DEFENSE"
        if is_above_ma_strong and vol_20 < VOL_TREND_THRESHOLD and breadth > 0.50:
            return "TREND"
        if is_above_ma and VOL_TREND_THRESHOLD <= vol_20 <= 0.25:
            return "SIDE"
        return g.current_regime  # 保持上一期

    except Exception as e:
        log.warning(f"[regime] 检测失败: {e}, 保持 {g.current_regime}")
        return g.current_regime


# ============================================================================
# 4. 月末日历检测
# ============================================================================

def _is_calendar_window(today):
    """月末前 3 个交易日 ~ 次月前 3 个交易日, 或节假日前 4 个交易日"""
    try:
        all_trade_days = get_trade_days(end_date=today - timedelta(days=1), count=20)
        trade_days_set = set(d for d in all_trade_days)

        # 月末窗口
        if today.month != (today + timedelta(days=7)).month:
            # 今天 ~ 月初后 3 日: 都激活
            if today.day <= 3:
                return True
            # 月末最后 3 个交易日
            last_month_days = [d for d in trade_days_set
                               if d.month == today.month and d <= today]
            if len(last_month_days) <= 3:
                return True

        # 节假日前 (简易判断: 周末或长假)
        # 实际生产中应查 get_holiday_info, 此处用 7 日内有大假作近似
        return False
    except Exception:
        return False


# ============================================================================
# 5. 调度主函数
# ============================================================================

def rebalance_router(context):
    """主调度: 根据体制选择子模块"""
    today = context.current_dt.date()

    # 调仓频率控制
    if g.last_rebalance is not None:
        days_diff = (today - g.last_rebalance).days
        if days_diff < REBALANCE_FREQ:
            return
    g.last_rebalance = today

    regime = g.current_regime
    calendar_on = _is_calendar_window(today)

    log.info("=" * 60)
    log.info(f"[router] {today} 体制={regime} 月末日历={calendar_on}")
    log.info("=" * 60)

    # 选股池根据体制切换
    if regime == "TREND":
        pool = TREND_POOL
        top_n = g.trend_top_n
        cash_ratio = CASH_RATIO_TREND
    elif regime == "DEFENSE":
        pool = DEFENSE_POOL
        top_n = g.defense_top_n
        cash_ratio = CASH_RATIO_DEFENSE
    else:  # SIDE
        pool = SIDE_POOL
        top_n = g.side_top_n
        cash_ratio = CASH_RATIO_SIDE

    # 加载股票池
    stocks = get_index_stocks(pool)
    stocks = _filter_stocks(context, stocks)
    if len(stocks) < top_n * 2:
        log.warning(f"[router] 股票池过小 {len(stocks)}, 跳过本次调仓")
        return

    # 根据体制调用对应子模块
    if regime == "TREND":
        scores = _v8_alpha(stocks, context)
    elif regime == "DEFENSE":
        scores = _lowdrawdown_alpha(stocks, context)
    else:
        scores = _s5_alpha(stocks, context)

    # 月末日历加成 (无脑增加 momentum 类因子的权重)
    if calendar_on:
        scores = _calendar_boost(stocks, scores, context)
        log.info("[router] 月末日历加成已生效")

    if scores is None or len(scores) < top_n:
        log.warning(f"[router] 因子计算失败 {scores}")
        return

    # 排序选股
    scores = scores.sort_values(ascending=False)
    selected = scores.head(top_n).index.tolist()

    log.info(f"[router] {regime} 选股 {len(selected)} 只, 现金 {cash_ratio:.0%}")

    # 执行调仓
    _execute_with_cash(context, selected, cash_ratio)


# ============================================================================
# 6. 子模块 1: TREND — v8_s2_multi_alpha (pb_inv + turnover_rev + 52w新高 + 资金流)
# ============================================================================

def _v8_alpha(stocks, context):
    """v8_best 4 因子: pb_inv(30%) + turnover_rev(25%) + 52w新高(25%) + 资金流(20%)"""
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # F1: pb_inv — 低市净率
    try:
        q = query(valuation.pb, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["pb"] = v["pb"].replace(0, np.nan).fillna(10.0)
    except Exception:
        df["pb"] = 10.0

    # F2: turnover_rev — 低换手率 (取反)
    try:
        price_data = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                               fields=["turnover_ratio"], skip_paused=True, fq="pre")
        if price_data is not None:
            df["turnover"] = price_data["turnover_ratio"].iloc[-1]
    except Exception:
        df["turnover"] = 0.0

    # F3: 52周新高
    try:
        price_data = get_price(stocks, end_date=today - timedelta(days=1), count=252,
                               fields=["close", "high"], skip_paused=True, fq="pre")
        if price_data is not None and not price_data.empty:
            close = price_data["close"].iloc[-1]
            high_252 = price_data["high"].max()
            df["high_52w"] = close / high_252
    except Exception:
        df["high_52w"] = 0.0

    # F4: 资金流 (近 20 日主力净流入占比)
    try:
        mf = get_money_flow(stocks, end_date=today - timedelta(days=1), count=20,
                            fields=["net_amount_main"])
        if mf is not None and not mf.empty:
            df["net_inflow"] = mf["net_amount_main"].iloc[-1].fillna(0)
    except Exception:
        df["net_inflow"] = 0.0

    # 排名 + 加权
    score = (
        _zscore(-df["pb"].fillna(10.0)) * 0.30 +
        _zscore(-df["turnover"].fillna(0)) * 0.25 +
        _zscore(df["high_52w"].fillna(0)) * 0.25 +
        _zscore(df["net_inflow"].fillna(0)) * 0.20
    )
    return score


# ============================================================================
# 7. 子模块 2: SIDE — s5_lowvol_momentum (5因子 低波动+动量)
# ============================================================================

def _s5_alpha(stocks, context):
    """S5 5 因子: 60日低波 + 20日低波 + 12-1动量 + VWAP偏离 + 量价相关"""
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    try:
        p60 = get_price(stocks, end_date=today - timedelta(days=1), count=70,
                        fields=["close", "high", "low", "volume", "money"],
                        skip_paused=True, fq="pre")
        if p60 is None or p60.empty:
            return None
    except Exception:
        return None

    closes = p60["close"]
    rets = closes.pct_change()

    # F1: 60日低波 (反向)
    vol_60 = rets.rolling(60).std().iloc[-1]
    df["vol_60"] = -vol_60

    # F2: 20日低波 (反向)
    vol_20 = rets.rolling(20).std().iloc[-1]
    df["vol_20"] = -vol_20

    # F3: 12-1 动量 (过去 12 月, 跳过最近 1 月)
    ret_12_1 = (closes.iloc[-22] / closes.iloc[-252] - 1) if len(closes) >= 252 else 0
    df["mom"] = ret_12_1

    # F4: VWAP 偏离 = close / vwap - 1
    if "money" in p60.columns and "volume" in p60.columns:
        vwap = (p60["money"] / p60["volume"].replace(0, np.nan)).iloc[-1]
        last_close = closes.iloc[-1]
        df["vwap_dev"] = (last_close / vwap.replace(0, np.nan) - 1).fillna(0)
    else:
        df["vwap_dev"] = 0.0

    # F5: 量价相关 (20 日)
    if "volume" in p60.columns:
        pv_corr = rets.rolling(20).corr(p60["volume"].pct_change()).iloc[-1]
        df["pv_corr"] = -pv_corr.fillna(0)
    else:
        df["pv_corr"] = 0.0

    # 等权合成
    score = (
        _zscore(df["vol_60"]) * 0.25 +
        _zscore(df["vol_20"]) * 0.25 +
        _zscore(df["mom"]) * 0.20 +
        _zscore(df["vwap_dev"]) * 0.15 +
        _zscore(df["pv_corr"]) * 0.15
    )
    return score


# ============================================================================
# 8. 子模块 3: DEFENSE — low_drawdown_defensive_hs300
# ============================================================================

def _lowdrawdown_alpha(stocks, context):
    """防御 5 因子: 60日低波 + ROE + -PB + 成交稳定 + 量价低相关"""
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # F1: 60日低波 (反向)
    try:
        p60 = get_price(stocks, end_date=today - timedelta(days=1), count=70,
                        fields=["close"], skip_paused=True, fq="pre")
        if p60 is not None:
            vol_60 = p60["close"].pct_change().rolling(60).std().iloc[-1]
            df["vol_60"] = -vol_60.fillna(0)
    except Exception:
        df["vol_60"] = 0.0

    # F2: ROE (盈利能力)
    try:
        q = query(indicator.roe, valuation.code).filter(valuation.code.in_(stocks))
        ind = get_fundamentals(q, date=today)
        if ind is not None and not ind.empty:
            ind.index = ind["code"]
            df["roe"] = ind["roe"].fillna(0)
    except Exception:
        df["roe"] = 0.0

    # F3: -PB (价值)
    try:
        q = query(valuation.pb, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["pb"] = -v["pb"].fillna(10.0)
    except Exception:
        df["pb"] = 0.0

    # F4: 成交稳定 (成交额 CV 取反)
    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                        fields=["money"], skip_paused=True, fq="pre")
        if p20 is not None:
            money = p20["money"]
            cv = money.std() / (money.mean() + 1e-8)
            df["cv_stable"] = -cv.fillna(0)
    except Exception:
        df["cv_stable"] = 0.0

    # F5: 量价低相关
    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                        fields=["close", "volume"], skip_paused=True, fq="pre")
        if p20 is not None:
            ret = p20["close"].pct_change()
            vol_chg = p20["volume"].pct_change()
            pv_corr = ret.rolling(20).corr(vol_chg).iloc[-1]
            df["pv_corr"] = -pv_corr.fillna(0)
    except Exception:
        df["pv_corr"] = 0.0

    # 等权
    score = (
        _zscore(df["vol_60"]) * 0.25 +
        _zscore(df["roe"]) * 0.25 +
        _zscore(df["pb"]) * 0.20 +
        _zscore(df["cv_stable"]) * 0.15 +
        _zscore(df["pv_corr"]) * 0.15
    )
    return score


# ============================================================================
# 9. 月末日历加成
# ============================================================================

def _calendar_boost(stocks, base_scores, context):
    """
    month_end_effect 叠加: 月末窗口内强化资金流 + 短期反转因子
    (QuantGPT 验证 S=0.581, AR=10.87%)
    """
    today = context.current_dt
    try:
        # 5日反转
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=5,
                       fields=["close"], skip_paused=True, fq="pre")
        reversal = -p5["close"].pct_change(5).iloc[-1] if p5 is not None else 0
    except Exception:
        reversal = 0

    try:
        # 20日资金流
        mf = get_money_flow(stocks, end_date=today - timedelta(days=1), count=20,
                            fields=["net_amount_main"])
        inflow = mf["net_amount_main"].iloc[-1] if mf is not None else 0
    except Exception:
        inflow = 0

    boost = _zscore(reversal) * 0.5 + _zscore(inflow) * 0.5
    return base_scores + boost * 0.3  # 30% 月末加成


# ============================================================================
# 10. 执行交易
# ============================================================================

def _execute_with_cash(context, selected, cash_ratio):
    """按选股 + 现金比例执行调仓"""
    cash_target = context.portfolio.total_value * cash_ratio
    investable = context.portfolio.total_value - cash_target
    per_stock = investable / max(len(selected), 1)

    to_buy = set(selected)
    current = set(context.portfolio.positions.keys())
    to_sell = current - to_buy
    to_buy = to_buy - current

    # 卖出 (风控)
    for code in to_sell:
        if context.portfolio.positions[code].closeable_amount > 0:
            order_target_value(code, 0)

    # 先把仓位比例调成 cash_ratio
    if cash_ratio > 0:
        current_invested = sum(
            pos.value for pos in context.portfolio.positions.values()
        )
        if current_invested > investable * 1.05:
            # 超仓, 等比减仓
            scale = investable / current_invested
            for code in list(context.portfolio.positions.keys()):
                if context.portfolio.positions[code].closeable_amount > 0:
                    order_target_value(code, context.portfolio.positions[code].value * scale)

    # 买入
    if to_buy:
        cash = context.portfolio.available_cash
        per_stock_actual = min(per_stock, cash / len(to_buy))
        for code in to_buy:
            order_target_value(code, per_stock_actual)


# ============================================================================
# 11. 辅助函数
# ============================================================================

def _zscore(series):
    series = pd.Series(series).fillna(0).astype(float)
    std = series.std()
    if std < 1e-8:
        return series * 0
    return (series - series.mean()) / std


def _filter_stocks(context, stocks):
    """剔除 ST / 停牌 / 涨跌停"""
    result = []
    today = context.current_dt
    for s in stocks:
        try:
            if is_st_stock(s):
                continue
            cd = get_current_data(s)
            if cd is None:
                continue
            if cd.paused:
                continue
            hl = getattr(cd, "high_limit", None)
            if hl is not None and hl > 0 and cd.last_price >= hl * 0.998:
                continue
            result.append(s)
        except Exception:
            continue
    return result


def _filter_stocks_init(context, stocks):
    return _filter_stocks(context, stocks)


def handle_data(context, data):
    """盘中: 单股止损"""
    for code, pos in list(context.portfolio.positions.items()):
        if pos.closeable_amount == 0:
            continue
        # 单股 -10% 止损
        if pos.price < pos.avg_cost * 0.90:
            order_target_value(code, 0)
            log.info(f"[stop-loss] {code} 触发 -10% 止损")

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
