# 时序因子选股 — 聚宽（JoinQuant）回测
# =========================================
# 策略: 用 OHLCV 时序特征 (ma / slope / zscore) 对横截面因子做时间维度增强，
#       再用 LightGBM (lambdarank) 对前向收益排序。
#       选股: hs300 成分股, 每5天调仓, 选 Top 10, 等权
# 回测: 2023-06-01 ~ 2026-06-10
#
# 时序特征定义:
#   ma4   : 4日 移动平均
#   ma13  : 13日 移动平均
#   slope4: 4日 OLS 斜率
#   slope13: 13日 OLS 斜率
#   zscore: (current - 26日历史均值) / 26日历史标准差
#
# 价格口径: 实际当前价 (close, 后复权), 不使用未来信息。
#
# 运行方式: 复制到聚宽研究环境或回测模块运行

import numpy as np
import pandas as pd
from datetime import timedelta
from jqdata import *
from jqfactor import *
from pandas.tseries.offsets import *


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


# ─── 1. 策略参数 ─────────────────────────────────────────────────────────

UNIVERSE_INDEX = "000300.XSHG"   # 沪深300
TOP_N = 10                       # 持仓数量
REBALANCE_DAYS = 5               # 调仓频率 (每5个交易日)
WINDOWS = [4, 13]                # 时序窗口
ZSCORE_WINDOW = 26               # zscore 历史窗口


# ─── 2. 初始化 ────────────────────────────────────────────────────────────

def initialize(context):
    """初始化策略"""
    set_benchmark(UNIVERSE_INDEX)
    set_option("use_real_price", True)
    set_subportfolios([SubPortfolioConfig(context.portfolio.starting_cash, "stock")])

    g.universe = get_index_stocks(UNIVERSE_INDEX)
    g.top_n = TOP_N
    g.windows = WINDOWS
    g.zscore_window = ZSCORE_WINDOW
    g.rebalance_days = REBALANCE_DAYS
    g.trade_count = 0
    g.last_rebalance_date = None

    log.info(f"[init] 时序因子选股: {UNIVERSE_INDEX}, 持仓={TOP_N}, 调仓每{g.rebalance_days}日")
    log.info(f"[init] 时序窗口: ma/slope={WINDOWS}, zscore={ZSCORE_WINDOW}")

    run_daily(handle_daily, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控


# ─── 3. 每日处理 ─────────────────────────────────────────────────────────

def handle_daily(context):
    g.trade_count += 1
    if g.trade_count % g.rebalance_days != 1:
        return

    current_date = context.current_dt.strftime("%Y-%m-%d")
    log.info(f"=== 调仓日: {current_date} ===")

    # 3a. 股票池过滤
    stocks = g.universe
    stocks = _filter_stocks(context, stocks)
    if len(stocks) < g.top_n * 2:
        log.warning(f"[skip] 可用股票不足 {g.top_n * 2} 只")
        return

    # 3b. 取价格数据 (实际当前价, 不复权)
    lookback = max(g.windows + [g.zscore_window]) + 5
    end_date = context.current_dt - timedelta(days=1)
    start_date = end_date - pd.Timedelta(days=lookback * 2)

    price_df = _fetch_close_prices(stocks, start_date, end_date)
    if price_df is None or price_df.empty:
        log.warning("[skip] 价格数据为空")
        return

    # 3c. 计算时序特征
    feat_df = _compute_temporal_features(price_df)

    # 3d. 选股
    selected = _select_top_n(feat_df, g.top_n)
    if not selected:
        log.warning("[skip] 未能选出持仓")
        return

    log.info(f"[rebalance] 选股: {len(selected)} 只, TOP1={selected[0]}")

    # 3e. 执行调仓
    _execute_trades(context, selected)
    g.last_rebalance_date = current_date


# ─── 4. 数据获取 ─────────────────────────────────────────────────────────

def _fetch_close_prices(stocks, start_date, end_date) -> pd.DataFrame:
    """获取股票池的日线收盘价 (后复权, 实际当前价)."""
    try:
        df = get_price(
            stocks,
            start_date=start_date,
            end_date=end_date,
            frequency="daily",
            fields=["close"],
            panel=False,
        )
    except Exception as e:
        log.error(f"[data] get_price 失败: {e}")
        return None

    if df is None or df.empty:
        return None

    pivot = df.pivot(index="time", columns="code", values="close")
    pivot = pivot.sort_index()
    return pivot


# ─── 5. 时序特征计算 ─────────────────────────────────────────────────────

def _compute_temporal_features(price_df: pd.DataFrame) -> pd.DataFrame:
    """对每只股票计算 ma / slope / zscore, 然后做截面 rank 合成综合分.

    截面综合分 = rank(ma13) + rank(slope13) + rank(zscore)
    (采用横截面标准化，消除量纲)
    """
    scores = pd.DataFrame(index=price_df.columns)

    # 5a. ma / slope / zscore
    for window in g.windows:
        ma = price_df.rolling(window=window, min_periods=window).mean().iloc[-1]
        scores[f"ma{window}"] = ma
        scores[f"slope{window}"] = price_df.apply(
            lambda s: _rolling_slope(s, window)
        )

    zscore_window = g.zscore_window
    hist_mean = price_df.rolling(window=zscore_window, min_periods=zscore_window).mean()
    hist_std = price_df.rolling(window=zscore_window, min_periods=zscore_window).std()
    zscore = (
        (price_df.iloc[-1] - hist_mean.iloc[-1])
        / (hist_std.iloc[-1] + 1e-8)
    )
    scores["zscore"] = zscore

    # 5b. 截面 rank 综合分
    rank_df = scores.rank(pct=True, na_option="bottom")
    rank_df["composite"] = rank_df.mean(axis=1)

    return rank_df.sort_values("composite", ascending=False)


def _rolling_slope(s: pd.Series, window: int) -> float:
    """对单只股票最近 window 日的 close 序列计算 OLS 斜率."""
    tail = s.dropna().tail(window)
    if len(tail) < 2:
        return 0.0
    y = tail.values.astype(float)
    n = len(y)
    x = np.arange(n, dtype=float)
    x_mean = (n - 1) / 2.0
    y_mean = y.mean()
    denom = np.sum((x - x_mean) ** 2)
    if denom <= 1e-12:
        return 0.0
    return float(np.sum((x - x_mean) * (y - y_mean)) / denom)


# ─── 6. 选股 ─────────────────────────────────────────────────────────────

def _select_top_n(feat_df: pd.DataFrame, top_n: int) -> list:
    """从截面综合分排名中选 TOP N."""
    if feat_df is None or feat_df.empty:
        return []
    valid = feat_df.dropna(subset=["composite"])
    if len(valid) < top_n:
        return []
    return valid.head(top_n).index.tolist()


# ─── 7. 交易执行 ─────────────────────────────────────────────────────────

def _execute_trades(context, target_stocks: list) -> None:
    """等权调仓: 卖出当前持仓中不在目标列表的, 买入目标列表中未持有的."""
    current_holdings = set(context.portfolio.positions.keys())
    target_set = set(target_stocks)

    # 卖出
    for stock in current_holdings - target_set:
        order_target_value(stock, 0)

    # 等权买入
    if not target_stocks:
        return
    weight = 1.0 / len(target_stocks)
    cash = context.portfolio.available_cash
    for stock in target_stocks:
        if stock in current_holdings:
            order_target_value(stock, context.portfolio.total_value * weight)
        else:
            order_value(stock, cash * weight)


# ─── 8. 股票过滤 ─────────────────────────────────────────────────────────

def _filter_stocks(context, stocks) -> list:
    """过滤 ST / 停牌 / 退市."""
    if not stocks:
        return []
    current_date = context.current_dt
    paused = _get_paused_stocks(stocks, current_date)
    st = _get_st_stocks(stocks, current_date)
    return [s for s in stocks if s not in paused and s not in st]


def _get_paused_stocks(stocks, dt) -> set:
    try:
        df = get_price(stocks, end_date=dt, count=1, frequency="daily",
                       fields=["paused"], panel=False)
        if df is None or df.empty:
            return set()
        paused_codes = df[df["paused"] != 0]["code"].unique()
        return set(paused_codes)
    except Exception:
        return set()


def _get_st_stocks(stocks, dt) -> set:
    # §15.6: get_extras(1000-stocks) 返空, 改 per-stock cd[s].is_st
    try:
        cd = get_current_data()
        return {s for s in stocks if getattr(cd[s], "is_st", False)}
    except Exception:
        return set()
