"""
另类因子选股策略 — JoinQuant 聚宽回测
============================================
基于 3 个生产级另类因子等权合成选股。

因子逻辑（量化GPT生产跑批结果）:
  1. crossflow_rzye_delta_hsgt_accel  — 跨境融资因子 (csi1000, IC=+0.0466, IR=0.525, Sharpe=1.14)
  2. lhb_forecast_mf                  — 龙虎预测因子 (csi1000, IC=+0.0409, IR=0.412, Sharpe=1.10)
  3. lhb_buy_rzye_mf                  — 龙虎融资因子 (csi1000, IC=+0.0395, IR=0.387, Sharpe=1.09)

数据映射 (Tushare → JoinQuant):
  rzye(融资余额)           → get_mtss().fin_value
  hsgt_daily_add_amount    → get_money_flow().net_amount_main (主力净流入，代理)
  gdhs_change_pct          → get_fundamentals(stk_holdernumber.holder_num) → 计算变化率
  trade_count              → get_billboard_list() 出现条目数
  lhb_stat_appear_times    → get_billboard_list() 累计出现次数
  lhb_stat_total_buy       → get_billboard_list().total_buy
  forecast_positive_ratio  → get_fundamentals(stock_forecast) → 正面预告比例
  market_cap               → get_fundamentals(valuation.market_cap)

回测参数:
  股票池:   中证1000 (000906.XSHG)
  调仓频率: 月频 (每月第1个交易日)
  持仓数量: 20只 (等权)
  手续费:   买入万3 + 卖出千1 + 滑点千1
"""

import numpy as np
import pandas as pd


# ─── 1. 策略参数 ─────────────────────────────────────────────────────────

UNIVERSE_INDEX = "000852.XSHG"          # 中证1000
TOP_N = 20                              # 持仓数量
LOOKBACK_DAYS = 30                      # 因子计算回溯窗口
REBALANCE_WEEKDAY = 1                   # 每月第1个交易日调仓

COMMISSION_RATE = 0.0003                # 买入佣金
TAX_RATE = 0.001                        # 卖出印花税
SLIPPAGE = 0.001                        # 滑点


# ─── 2. 初始化 ────────────────────────────────────────────────────────────

def init(context):
    context.universe = get_index_stocks(UNIVERSE_INDEX)

    # 剔除 ST / *ST / 停牌 / 上市不足60天
    context.universe = _filter_stocks(context, context.universe)

    g.universe = context.universe
    g.top_n = TOP_N
    g.lookback = LOOKBACK_DAYS

    # 注册月度调仓
    run_monthly(rebalance, REBALANCE_WEEKDAY, time="open")

    log.info(f"[init] 股票池: {UNIVERSE_INDEX}, {len(g.universe)} 只")
    log.info(f"[init] 持仓数: {TOP_N}, 调仓: 月频Day{REBALANCE_WEEKDAY}")


# ─── 3. 月度调仓 ─────────────────────────────────────────────────────────

def rebalance(context):
    current_date = context.current_dt.date()
    lookback_start = current_date - timedelta(days=g.lookback * 1.5)

    log.info(f"[rebalance] {current_date} — 计算因子")

    # 3a. 获取股票池最新状态
    stocks = g.universe
    stocks = _filter_st(context, stocks)
    stocks = _filter_limit(context, stocks)
    if len(stocks) < g.top_n * 2:
        log.warning(f"[rebalance] 可用股票不足 {g.top_n * 2} 只，跳过本次调仓")
        return

    # 3b. 获取因子数据
    df = _fetch_factor_data(stocks, lookback_start, current_date)

    if df is None or df.empty:
        log.warning("[rebalance] 因子数据为空，跳过")
        return

    # 3c. 计算 3 个因子得分
    df = _compute_factors(df)

    # 3d. 过滤 NaN
    factor_cols = ["f_crossflow", "f_lhb_forecast", "f_lhb_buy_rzye"]
    df = df.dropna(subset=factor_cols, how="any")
    if len(df) < g.top_n:
        log.warning(f"[rebalance] 有效因子不足 {g.top_n} 只 ({len(df)})，跳过")
        return

    # 3e. 合成综合分 (等权)
    for col in factor_cols:
        df[col + "_pct"] = df[col].rank(pct=True)
    df["composite"] = df[[c + "_pct" for c in factor_cols]].mean(axis=1)
    df = df.sort_values("composite", ascending=False)

    # 3f. 选 TOP N
    selected = df.head(g.top_n).index.tolist()
    log.info(f"[rebalance] 选股: {len(selected)} 只, TOP1={selected[0]}")

    # 3g. 执行调仓
    _execute_trades(context, selected)


# ─── 4. 因子计算 ─────────────────────────────────────────────────────────

def _compute_factors(df: pd.DataFrame) -> pd.DataFrame:
    """在 DataFrame 上计算 3 个因子, 返回原 DataFrame 新增因子列."""

    # --- 4a. crossflow_rzye_delta_hsgt_accel ---
    # rank(zscore(-ts_delta(rzye,5)) + zscore(ts_delta(hsgt,5))
    #   + zscore(-gdhs_change_pct) + zscore(-trade_count) + zscore(-market_cap))

    z_rzye_delta = _zscore(-df.get("rzye_delta_5", 0))
    z_hsgt_delta = _zscore(df.get("hsgt_delta_5", 0))
    z_gdhs = _zscore(-df.get("gdhs_change_pct", 0))
    z_trade = _zscore(-df.get("trade_count", 0))
    z_mcap = _zscore(-df.get("market_cap", 0))
    df["f_crossflow"] = _rank(z_rzye_delta + z_hsgt_delta + z_gdhs + z_trade + z_mcap)

    # --- 4b. lhb_forecast_mf ---
    # rank(zscore(lhb_appear) + zscore(forecast_pos_ratio)
    #   + zscore(-trade_count) + zscore(-market_cap))

    z_lhb = _zscore(df.get("lhb_appear_times", 0))
    z_fcst = _zscore(df.get("forecast_pos_ratio", 0))
    df["f_lhb_forecast"] = _rank(z_lhb + z_fcst + z_trade + z_mcap)

    # --- 4c. lhb_buy_rzye_mf ---
    # rank(zscore(lhb_total_buy) + zscore(-rzye)
    #   + zscore(-trade_count) + zscore(-market_cap))

    z_lhb_buy = _zscore(df.get("lhb_total_buy", 0))
    z_rzye = _zscore(-df.get("rzye_current", 0))
    df["f_lhb_buy_rzye"] = _rank(z_lhb_buy + z_rzye + z_trade + z_mcap)

    return df


# ─── 5. 数据获取 ─────────────────────────────────────────────────────────

def _fetch_factor_data(stocks, start_date, end_date):
    """获取所有因子所需的原始字段, 返回每只股票一条记录的 DataFrame."""
    sdate = start_date.strftime("%Y-%m-%d") if hasattr(start_date, "strftime") else str(start_date)[:10]
    edate = end_date.strftime("%Y-%m-%d") if hasattr(end_date, "strftime") else str(end_date)[:10]

    record = {}

    # 5a. 融资融券 (rzye → fin_value)
    try:
        mtss = get_mtss(stocks, start_date=sdate, end_date=edate)
        if mtss is not None and not mtss.empty:
            # 取最新日期的融资余额
            mtss = mtss.sort_values(["sec_code", "date"]).drop_duplicates("sec_code", keep="last")
            mtss.index = mtss["sec_code"]
            record["rzye_current"] = mtss.get("fin_value", 0).fillna(0)

            # ts_delta(rzye, 5): 取5天前的融资余额
            mtss_prev = get_mtss(stocks, end_date=edate, count=10)
            if mtss_prev is not None and not mtss_prev.empty:
                mtss_prev = mtss_prev.sort_values(["sec_code", "date"]).drop_duplicates("sec_code", keep="first")
                mtss_prev.index = mtss_prev["sec_code"]
                record["rzye_delta_5"] = mtss["fin_value"].fillna(0) - mtss_prev.get("fin_value", 0).fillna(0)
            else:
                record["rzye_delta_5"] = 0
        else:
            record["rzye_current"] = 0
            record["rzye_delta_5"] = 0
    except Exception as e:
        log.warning(f"[data] get_mtss 失败: {e}")
        record["rzye_current"] = 0
        record["rzye_delta_5"] = 0

    # 5b. 主力资金流 (代理 hsgt_daily_add_amount)
    try:
        mf = get_money_flow(stocks, start_date=sdate, end_date=edate)
        if mf is not None and not mf.empty:
            mf = mf.sort_values(["sec_code", "date"]).drop_duplicates("sec_code", keep="last")
            mf.index = mf["sec_code"]
            record["hsgt_delta_5"] = mf.get("net_amount_main", 0).fillna(0)
        else:
            record["hsgt_delta_5"] = 0
    except Exception as e:
        log.warning(f"[data] get_money_flow 失败: {e}")
        record["hsgt_delta_5"] = 0

    # 5c. 龙虎榜数据
    try:
        bill = get_billboard_list(stocks, start_date=sdate, end_date=edate)
        if bill is not None and not bill.empty:
            bill.index = bill["code"]
            # 龙虎榜出现次数
            appear = bill.groupby("code").size()
            record["lhb_appear_times"] = appear
            # 营业部交易次数 (trade_count 代理)
            record["trade_count"] = appear
            # 龙虎榜总买入
            total_buy = bill.groupby("code")["total_buy"].sum()
            record["lhb_total_buy"] = total_buy.abs() if "total_buy" in bill.columns else 0
        else:
            record["lhb_appear_times"] = 0
            record["trade_count"] = 0
            record["lhb_total_buy"] = 0
    except Exception as e:
        log.warning(f"[data] get_billboard_list 失败: {e}")
        record["lhb_appear_times"] = 0
        record["trade_count"] = 0
        record["lhb_total_buy"] = 0

    # 5d. 股东户数变化率 (gdhs_change_pct)
    try:
        # 获取最新股东户数
        q_hld = query(stk_holdernumber.holder_num, stk_holdernumber.code).filter(
            stk_holdernumber.code.in_(stocks))
        hld = get_fundamentals(q_hld, date=edate)
        if hld is not None and not hld.empty:
            hld.index = hld["code"]
            record["gdhs_change_pct"] = hld.get("holder_num", 0).fillna(0).astype(float)
        else:
            record["gdhs_change_pct"] = 0
    except Exception as e:
        log.warning(f"[data] stk_holdernumber 失败: {e}")
        record["gdhs_change_pct"] = 0

    # 5e. 业绩预告正面比例
    try:
        q_fcst = query(stock_forecast).filter(stock_forecast.code.in_(stocks))
        fcst = get_fundamentals(q_fcst, date=edate)
        if fcst is not None and not fcst.empty:
            # type=1(预增),2(略增),3(续盈),4(扭亏)视为正面
            pos_types = {1, 2, 3, 4}
            fcst["is_pos"] = fcst.get("type", 0).isin(pos_types)
            ratio = fcst.groupby("code")["is_pos"].mean()
            record["forecast_pos_ratio"] = ratio
        else:
            record["forecast_pos_ratio"] = 0.5
    except Exception as e:
        log.warning(f"[data] stock_forecast 失败: {e}")
        record["forecast_pos_ratio"] = 0.5

    # 5f. 市值
    try:
        q_val = query(valuation.market_cap, valuation.code).filter(
            valuation.code.in_(stocks))
        val = get_fundamentals(q_val, date=edate)
        if val is not None and not val.empty:
            val.index = val["code"]
            record["market_cap"] = val["market_cap"].fillna(0).astype(float)
        else:
            record["market_cap"] = 1e10
    except Exception as e:
        log.warning(f"[data] valuation 失败: {e}")
        record["market_cap"] = 1e10

    # 组装 DataFrame
    df = pd.DataFrame(record)
    df = df.fillna(0)
    return df


# ─── 6. 交易执行 ─────────────────────────────────────────────────────────

def _execute_trades(context, selected):
    """卖出不在 selected 中的持仓, 买入 selected 中等权."""
    to_buy = set(selected)
    current = set(context.portfolio.positions.keys())

    to_sell = current - to_buy
    to_buy = to_buy - current

    # 卖出
    for code in to_sell:
        if context.portfolio.positions[code].closeable_amount > 0:
            order_target_value(code, 0)

    # 买入 (等权)
    if to_buy:
        cash = context.portfolio.available_cash
        per_stock = cash / len(to_buy)
        for code in to_buy:
            order_target_value(code, per_stock)


# ─── 7. 辅助函数 ─────────────────────────────────────────────────────────

def _zscore(series):
    """截面 zscore."""
    series = pd.Series(series).fillna(0).astype(float)
    std = series.std()
    if std < 1e-8:
        return series * 0
    return (series - series.mean()) / std


def _rank(series):
    """截面百分位排名 [0,1]."""
    series = pd.Series(series).fillna(0).astype(float)
    return series.rank(pct=True)


def _filter_stocks(context, stocks):
    """剔除风险股票."""
    today = context.current_dt.date()
    result = []
    for s in stocks:
        try:
            info = get_security_info(s)
            if info is None:
                continue
            if info.st:
                continue
            if info.start_date is not None:
                age = (today - info.start_date.date()).days
                if age < 60:
                    continue
            result.append(s)
        except Exception:
            continue
    return result


def _filter_st(context, stocks):
    """剔除 ST 和 *ST."""
    result = []
    for s in stocks:
        try:
            if is_st_stock(s):
                continue
            result.append(s)
        except Exception:
            continue
    return result


def _filter_limit(context, stocks):
    """剔除当日涨跌停股票."""
    result = []
    for s in stocks:
        price = get_price(s, end_date=context.current_dt - timedelta(days=1), count=1,
                          fields=["close", "high_limit", "low_limit"],
                          skip_paused=True, fq="pre")
        if price is None or price.empty:
            continue
        close = price["close"].iloc[0]
        high_limit = price["high_limit"].iloc[0]
        low_limit = price["low_limit"].iloc[0]
        # 涨停板不能买入，跌停板不能卖出
        if close >= high_limit * 0.995:
            continue
        if close <= low_limit * 1.005:
            continue
        result.append(s)
    return result


# ─── 8. 可选: 风控 & 记录 ──────────────────────────────────────────────

def before_trading_start(context):
    """开盘前更新股票池."""
    try:
        stocks = get_index_stocks(UNIVERSE_INDEX)
        stocks = _filter_st(context, stocks)
        g.universe = stocks
    except Exception:
        pass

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
