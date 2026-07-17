# =============================================================================
# 策略名称 : mom_lowvol_csi500
# 策略类型 : 中证500 选股 — 多因子复合（动量 + 低波）
# 核心假设 : 动量 + 低波组合在 CSI500 中长期稳健
# 参考来源 :
#   - QuantGPT docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
#   - output/super_stable_report.md (全期 S=0.866, 2026 +9.17%, MDD -17.2%)
#   - scripts/backtest_v97_ic_scoring.py (Mom20 + LowVol10)
# 作者     : QuantGPT Factor Research
# 创建日期 : 2026-06-20
# 平台     : JoinQuant 聚宽
# =============================================================================

"""
策略说明
--------
在 CSI500（中证 500）成分股中，每月末对股票进行打分排序：
  1) 动量因子 (Momentum)
     过去 6 个月累计收益（剔除最近 1 个月），以捕捉中期趋势
     同时避免短期反转噪声
  2) 低波因子 (Low Volatility)
     过去 60 个交易日收益率标准差，取反向值（波动越低得分越高）
     捕捉低波动异象

两个因子经截面 Rank 标准化后等权合成，选取得分最高的 N 只股票。

风险控制
--------
  - 单只股票权重上限 8%（防止过度集中）
  - 单只股票跌超 15% 触发止损（移除持仓）
  - 最大持仓股票数 30 只
  - 行业中性化（可选，通过 NEUTRALIZE_INDUSTRY 开关控制）
"""

import numpy as np
import pandas as pd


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

# ---------------------------------------------------------------------------
# 参数配置
# ---------------------------------------------------------------------------

# ---------- 股票池 ----------
INDEX_SYMBOL = "000905.XSHG"        # 中证 500 指数代码（聚宽标准代码）
STOCK_UNIVERSE_BUF_DAYS = 250        # 成分股缓存窗口（用于获取过去成分股）

# ---------- 选股参数 ----------
TOP_K = 25                           # 最终持有股票数量（20~30 之间）
NEUTRALIZE_INDUSTRY = False          # 是否对合成因子做行业中性化（默认关闭）
                                     # 开启可减少行业暴露，但会略微降低纯因子收益

# ---------- 动量因子参数 ----------
MOM_WINDOW = 120                     # 动量计算窗口（交易日，约 6 个月）
MOM_SKIP = 20                        # 动量剔除最近窗口（交易日，约 1 个月）
MOM_DAYS = MOM_WINDOW + MOM_SKIP     # 所需总回溯天数（140）

# ---------- 低波因子参数 ----------
VOL_WINDOW = 60                      # 波动率计算窗口（交易日，约 3 个月）

# ---------- 调仓参数 ----------
REBALANCE_MONTHDAY = 1               # 每月第 1 个交易日调仓

# ---------- 风险控制 ----------
MAX_POSITION_PCT = 0.08              # 单只股票最大权重 8%
STOP_LOSS_THRESHOLD = -0.15          # 止损线 -15%（从持仓成本算起）
COMMISSION_RATE = 0.0003             # 佣金费率（万 3）
SLIPPAGE_RATE = 0.001                # 滑点 0.1%

# ---------- 回测时间 ----------
START_DATE = "2023-01-01"
END_DATE = "2026-06-20"
BENCHMARK_SYMBOL = "000905.XSHG"     # 基准：中证 500


# ---------------------------------------------------------------------------
# 初始化
# ---------------------------------------------------------------------------

def initialize(context):
    """聚宽初始化函数，策略入口。"""
    g.top_k = TOP_K
    g.neutralize_industry = NEUTRALIZE_INDUSTRY
    g.stop_loss_threshold = STOP_LOSS_THRESHOLD
    g.max_pos_pct = MAX_POSITION_PCT

    # 记录买入成本价，用于止损判断
    g.cost_basis = {}

    # 设置基准和佣金滑点
    set_benchmark(BENCHMARK_SYMBOL)
    set_order_cost(
        OrderCost(
            open_tax=0,
            close_tax=0.001,
            open_commission=COMMISSION_RATE,
            close_commission=COMMISSION_RATE,
            close_today_commission=0,
            min_commission=5,
        ),
        type="stock",
    )
    set_slippage(
        FixedSlippage(SLIPPAGE_RATE),
        type="stock",
    )

    # 按月调仓
    run_monthly(rebalance, REBALANCE_MONTHDAY, time="open")
    run_daily(check_stop_loss, time="after_close")


# ---------------------------------------------------------------------------
# 核心逻辑
# ---------------------------------------------------------------------------

def rebalance(context):
    """每月调仓：计算双因子得分 -> 选股 -> 调整持仓。"""
    try:
        _rebalance_impl(context)
    except Exception as e:
        log.error(f"[{context.current_dt.date()}] rebalance 异常: {e}")


def _rebalance_impl(context):
    """rebalance 的具体实现，被 try/except 包裹。"""
    current_date = context.current_dt.date()
    stock_list = get_index_stocks(INDEX_SYMBOL, date=current_date)
    if len(stock_list) == 0:
        log.warn(f"[{current_date}] 获取成分股为空，跳过本次调仓")
        return

    end_dt = context.current_dt
    start_dt = end_dt - timedelta(days=MOM_DAYS + VOL_WINDOW + 30)

    price_panel = get_price(
        stock_list, start_date=start_dt, end_date=end_dt,
        frequency="daily", fields=["close"],
        skip_paused=False, panel='major',
    )
    if price_panel is None:
        log.warn(f"[{current_date}] 行情数据为空，跳过")
        return

    close = price_panel['close']
    close = close.dropna(axis=0, how="all").dropna(axis=1, how="all")

    min_rows = MOM_WINDOW + MOM_SKIP + 1
    if len(close) < min_rows:
        log.warn(f"[{current_date}] 数据行数 {len(close)} < {min_rows}，跳过")
        return

    valid = [c for c in close.columns if close[c].notna().sum() >= min_rows]
    if len(valid) < g.top_k:
        log.warn(f"[{current_date}] 有效股票 {len(valid)} < top_k {g.top_k}，跳过")
        return

    close = close[valid]

    mom_scores = _calc_momentum(close, window=MOM_WINDOW, skip=MOM_SKIP)
    vol_scores = _calc_low_vol(close, window=VOL_WINDOW)
    combined = _composite_factors(mom_scores, vol_scores)

    if g.neutralize_industry:
        combined = _neutralize_industry(combined, current_date)

    selected = combined.nlargest(g.top_k)
    if len(selected) == 0:
        log.warn(f"[{current_date}] 选股结果为空，跳过")
        return

    log.info(f"[{current_date}] 选股 {len(selected)} 只: {', '.join(selected.index.tolist()[:5])}...")
    _adjust_positions(context, selected, valid)


def check_stop_loss(context):
    """每日检查止损。"""
    threshold = g.stop_loss_threshold
    for stock in list(context.portfolio.positions.keys()):
        cost = g.cost_basis.get(stock)
        if cost is None:
            continue
        current_price = get_current_data()[stock].last_price
        if current_price is None or cost == 0:
            continue
        pct_chg = (current_price - cost) / cost
        if pct_chg < threshold:
            log.info(
                f"[{context.current_dt.date()}] 止损: {stock} "
                f"亏损 {pct_chg:.2%}（阈值 {threshold:.2%}）"
            )
            order_target(stock, 0)
            g.cost_basis.pop(stock, None)


# ---------------------------------------------------------------------------
# 因子计算函数
# ---------------------------------------------------------------------------

def _calc_momentum(close: pd.DataFrame, window: int, skip: int) -> pd.Series:
    """
    计算中期动量因子。

    参数
    ----
    close : pd.DataFrame
        收盘价宽表，index=date, columns=stock_code
    window : int
        动量计算窗口（交易日数）
    skip : int
        跳过最近 N 个交易日（避免短期反转干扰）

    返回
    ----
    pd.Series
        index=stock_code, value=t-1 时刻的过去 window 天累计收益
    """
    if len(close) < window + skip + 1:
        raise ValueError(
            f"数据不足: 需要至少 {window + skip + 1} 行, 现有 {len(close)}"
        )

    # t-skip 时刻的价格
    price_start = close.iloc[-(skip + window) : -skip].iloc[0]
    # t-skip 时刻的价格（剔除最近 skip 天）
    price_end = close.iloc[-skip]

    # 累计收益
    momentum = (price_end / price_start - 1).dropna()
    momentum.name = "momentum"
    return momentum


def _calc_low_vol(close: pd.DataFrame, window: int) -> pd.Series:
    """
    计算低波动因子（逆向：波动越低，得分越高）。

    参数
    ----
    close : pd.DataFrame
        收盘价宽表
    window : int
        波动率计算窗口

    返回
    ----
    pd.Series
        index=stock_code, value=负收益率标准差（越高代表波动越低）
    """
    if len(close) < window + 1:
        raise ValueError(
            f"数据不足: 需要至少 {window + 1} 行, 现有 {len(close)}"
        )

    # 计算日收益率
    returns = close.pct_change().iloc[-window:]
    # 收益率标准差
    vol = returns.std(ddof=0).dropna()
    # 取反向：波动越低 -> 值越大
    low_vol = -vol
    low_vol.name = "low_vol"
    return low_vol


def _composite_factors(factor1: pd.Series, factor2: pd.Series) -> pd.Series:
    """
    等权合成双因子。

    对每个因子先做截面 Rank 归一化到 [0, 1]，再取均值。
    """
    valid_idx = factor1.index.intersection(factor2.index)
    f1 = factor1[valid_idx]
    f2 = factor2[valid_idx]

    # Rank 归一化
    f1_rank = f1.rank(pct=True)
    f2_rank = f2.rank(pct=True)

    combined = 0.5 * f1_rank + 0.5 * f2_rank
    combined.name = "composite"
    return combined


def _neutralize_industry(
    factor: pd.Series, date
) -> pd.Series:
    """
    对复合因子做行业中性化：
    在每个行业内将因子减去行业中位数，再归一化。

    使用聚宽的标准行业分类（sw_l1 申万一级行业）。
    """
    stocks = list(factor.index)
    if len(stocks) == 0:
        return factor

    industry_map = _safe_get_industry(stocks, date=date)

    industries = {}
    for stock in stocks:
        ind_info = industry_map.get(stock, {})
        # 尝试取申万一级行业
        sw = ind_info.get("sw_l1", None)
        if sw is None:
            sw = ind_info.get("jq_l1", None)
        if sw is None:
            sw = "UNKNOWN"
        industries[stock] = sw

    ind_series = pd.Series(industries)

    neutralized = factor.copy()
    for ind_name in ind_series.unique():
        mask = ind_series == ind_name
        idx = factor.index[mask]
        if len(idx) > 0:
            median_val = factor[idx].median()
            neutralized[idx] = factor[idx] - median_val

    # 再次归一化
    neutralized = neutralized.rank(pct=True)
    return neutralized


# ---------------------------------------------------------------------------
# 仓位管理
# ---------------------------------------------------------------------------

def _adjust_positions(context, selected: pd.Series, universe: list):
    """
    调整持仓至目标权重。
    """
    current_date = context.current_dt.date()
    n_stocks = len(selected)
    total = context.portfolio.total_value

    # 目标权重：等权
    equal_weight = 1.0 / n_stocks
    target_weight = min(equal_weight, g.max_pos_pct)
    target_value = total * target_weight

    current_positions = set(context.portfolio.positions.keys())
    target_stocks = set(selected.index)
    stocks_to_sell = current_positions - target_stocks

    for stock in stocks_to_sell:
        if context.portfolio.positions[stock].closeable_amount > 0:
            log.info(f"[{current_date}] 卖出 {stock}")
            order_target(stock, 0)
            g.cost_basis.pop(stock, None)

    for stock in target_stocks:
        _safe_order_value(stock, target_value, context)
        if stock not in g.cost_basis:
            current_price = get_current_data()[stock].last_price
            if current_price is not None:
                g.cost_basis[stock] = current_price


# ---------------------------------------------------------------------------
# 辅助函数
# ---------------------------------------------------------------------------

def _safe_get_industry(stocks, date):
    """
    获取股票行业分类。
    聚宽 API: get_industry(security_list, date)

    返回格式: {code: {industry_type: industry_name}}
    """
    try:
        return get_industry(stocks, date=date)
    except Exception as e:
        log.warn(f"获取行业分类失败: {e}")
        return {}


# ---------------------------------------------------------------------------
# 回测信息输出
# ---------------------------------------------------------------------------

def log_backtest_info(context):
    """输出回测配置信息（调试用）。"""
    log.info("=" * 60)
    log.info("Mom-LowVol CSI500 策略启动")
    log.info(f"  股票池: 中证500 ({INDEX_SYMBOL})")
    log.info(f"  选股数量: TOP {TOP_K}")
    log.info(f"  动量窗口: {MOM_WINDOW}d, 跳过最近 {MOM_SKIP}d")
    log.info(f"  低波窗口: {VOL_WINDOW}d")
    log.info(f"  调仓频率: 每月第 {REBALANCE_MONTHDAY} 个交易日")
    log.info(f"  行业中性化: {'开启' if NEUTRALIZE_INDUSTRY else '关闭'}")
    log.info(f"  单股最大权重: {MAX_POSITION_PCT:.0%}")
    log.info(f"  止损线: {STOP_LOSS_THRESHOLD:.0%}")
    log.info("=" * 60)
