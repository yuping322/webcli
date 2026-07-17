"""
WQ 三因子选股策略
===============================

策略编号: WQ_THREE_FACTORS_v1
策略定位: VWAP回归 + 收益量能衰减 + 债务动量 复合因子策略

核心假设:
  三个在WQ BRAIN平台通过IS验证的因子(VWAP回归、收益量能衰减、债务动量)
  在A股中证500池中同样具备选股Alpha。
  WQ平台验证Sharpe 1.60-1.77, Fitness 1.03-1.26。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - README.md
  - quantgpt/services/wq_brain_client.py

因子说明:
  1. VWAP回归因子: 价格偏离VWAP的程度，偏离越大回归动力越强
  2. 量能衰减因子: 量价结合的能量指标，量能衰减意味着趋势减弱
  3. 债务动量因子: 负债水平变化趋势，负债改善的公司更优质

策略逻辑:
  1. 股票池: 中证500
  2. 三个因子等权合成
  3. 月度调仓，选TOP 25只
  4. 等权配置

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""

import math


# ============================================================
# 参数配置
# ============================================================

INDEX_SYMBOL = "000905.XSHG"     # 中证500
SELECT_NUM = 25                   # 持仓数量
LOOKBACK = 60                     # 因子回溯窗口

# 因子权重
W_VWAP = 1.0 / 3
W_VOLMOM = 1.0 / 3
W_DEBT = 1.0 / 3

# 风控
STOP_LOSS = -0.15
MAX_POS_PCT = 0.08
MIN_HOLD = 5
MIN_PRICE = 5.0
MIN_AMOUNT = 20000000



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
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close_helper] %s 失败: %s" % (stock, e))



def initialize(context):
    """初始化"""
    g.index = INDEX_SYMBOL
    g.select_num = SELECT_NUM
    g.lookback = LOOKBACK
    g.sl = STOP_LOSS
    g.max_pos = MAX_POS_PCT
    g.min_hold = MIN_HOLD

    g.buy_dates = {}
    g.last_month = -1

    run_monthly(rebalance, monthday=1, time="09:40")
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控

    log.info("=" * 60)
    log.info("WQ 三因子策略初始化完成")
    log.info(f"股票池: 中证500")
    log.info(f"因子: VWAP回归 + 量能衰减 + 债务动量 (等权)")
    log.info("=" * 60)


# ============================================================
# 调仓核心
# ============================================================

def rebalance(context):
    """月度调仓"""
    dt = context.current_dt
    if dt.month == g.last_month:
        return
    g.last_month = dt.month

    log.info(f"[调仓] {dt.strftime('%Y-%m-%d')}")

    # 获取股票池
    stocks = get_index_stocks(g.index)
    stocks = filter_stocks(context, stocks)
    log.info(f"[调仓] stocks after filter={len(stocks)}")
    if len(stocks) < g.select_num:
        log.warn(f"有效股票 {len(stocks)} 不足")
        return

    # 计算三因子
    scores = compute_scores(context, stocks)

    # 选股
    sorted_stocks = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_stocks[:g.select_num]]

    # 执行调仓
    total = context.portfolio.total_value
    if not selected:
        log.warn("[调仓] 选股为空, 跳过本次调仓")
        return
    target_per_stock = min(total / g.select_num, total * g.max_pos)

    for stock in list(context.portfolio.positions.keys()):
        if stock not in selected:
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)

    for stock in selected:
        _safe_order_value(context, stock, target_per_stock)
        if stock not in g.buy_dates:
            g.buy_dates[stock] = dt

    log.info(f"[调仓] 完成, 买入 {len(selected)} 只")


# ============================================================
# 因子计算
# ============================================================

def compute_scores(context, stocks):
    """
    计算三因子复合得分。
    每个因子经截面rank标准化后等权合成。
    """
    end = context.current_dt
    start = end - timedelta(days=g.lookback * 2 + 30)

    # 批量获取行情数据 — 一次 API 调用拿全部股票
    price_data = {}
    try:
        # §15.6 patch: panel=True 已弃用,改 per-stock attribute_history
        for s in stocks:
            try:
                h = attribute_history(s, g.lookback, "1d",
                                      ["close", "volume", "money", "high", "low"],
                                      skip_paused=True, fq="pre")
                if h is not None and len(h) >= g.lookback:
                    price_data[s] = {
                        "close":  h["close"],
                        "volume": h["volume"],
                        "money":  h["money"],
                        "high":   h["high"],
                        "low":    h["low"],
                    }
            except Exception:
                continue
        log.info(f"[wq3] price_data loaded: {len(price_data)}/{len(stocks)} stocks")
    except Exception as e:
        log.warn(f"[wq3] batch get_price failed: {e}")

    # 获取财务数据(债务动量)
    debt_data = get_debt_data(context, list(price_data.keys()))

    # 计算各因子
    f_vwap = {}
    f_volmom = {}
    f_debt = {}

    for stock, df_dict in price_data.items():
        try:
            f_vwap[stock] = calc_vwap_factor(df_dict, g.lookback)
            f_volmom[stock] = calc_vol_momentum_factor(df_dict, g.lookback)
        except Exception:
            continue

    for stock in price_data:
        if stock in debt_data:
            f_debt[stock] = debt_data[stock]

    # 等权融合
    scores = {}
    for stock in price_data:
        parts = []
        if stock in f_vwap:
            parts.append(rank_pct(f_vwap, stock) * W_VWAP)
        if stock in f_volmom:
            parts.append(rank_pct(f_volmom, stock) * W_VOLMOM)
        if stock in f_debt:
            parts.append(rank_pct(f_debt, stock) * W_DEBT)

        if len(parts) >= 2:
            scores[stock] = sum(parts)

    return scores


def calc_vwap_factor(df, window):
    """
    VWAP回归因子。
    计算 close 与 VWAP(成交额/成交量)的偏离程度。
    偏离越大，回归动力越强。
    """
    close = df["close"].values
    amount = df["money"].values
    volume = df["volume"].values

    c = close[-window:]
    a = amount[-window:]
    v = volume[-(window+1):-1]  # 前一天的成交量用于计算当天VWAP

    if len(v) < window or len(a) < window or len(c) < window:
        return 0.0

    # 计算VWAP
    vwap_list = []
    for i in range(window):
        if v[i] > 0:
            vwap_list.append(a[i] / v[i])
        else:
            vwap_list.append(c[i])

    # 当前价格与VWAP的偏离度
    deviation = (c[-1] - vwap_list[-1]) / vwap_list[-1]

    # 看偏离的方向和幅度: 大幅偏离时回归动力强
    # 使用过去window天偏离度的均值回归信号
    dev_series = [(c[i] - vwap_list[i]) / vwap_list[i] for i in range(window)]
    dev_mean = sum(dev_series) / len(dev_series)

    # 信号: 偏离均值的绝对值越大越好(回归空间大)
    # 同时也考虑方向: 负偏离(价格低于VWAP)未来反弹
    signal = -deviation * abs(deviation - dev_mean)

    return signal


def calc_vol_momentum_factor(df, window):
    """
    量能衰减因子。
    结合成交量和价格变化的复合动量/能量指标。
    量能衰减 + 价格动能减弱的组合信号。
    """
    close = df["close"].values
    volume = df["volume"].values

    c = close[-(window+1):]
    v = volume[-(window+1):]

    if len(c) < window + 1 or len(v) < window + 1:
        return 0.0

    # 日收益率
    returns = [(c[i] - c[i-1]) / c[i-1] for i in range(1, len(c))]

    # 量价能量: 收益率 * 成交量(标准化)
    vol_mean = sum(v[1:]) / window
    if vol_mean <= 0:
        return 0.0

    energy = [returns[i] * (v[i+1] / vol_mean) for i in range(window)]

    # 量能衰减: 最近半段能量均值 - 前半段能量均值
    half = window // 2
    early_energy = sum(energy[:half]) / half
    late_energy = sum(energy[half:]) / (window - half)

    # 衰减信号: 能量在减弱(可能是顶部), 我们希望寻找能量正在积聚的
    # 如果是负的衰减(即能量在增强), 看好
    decay = late_energy - early_energy

    # 最近几天的价格趋势
    recent_ret = returns[-5:]
    trend = sum(recent_ret) / len(recent_ret)

    # 复合信号: 趋势向上且能量在增强 = 好
    return trend * (-decay)


def get_debt_data(context, stocks):
    """
    债务动量因子 — 批量获取资产负债率变化趋势。
    负债率下降 = 基本面改善 = 正向信号。
    """
    debt_scores = {}
    if not stocks:
        return debt_scores
    try:
        # 批量获取 — 一次 API 调用
        df = get_fundamentals(
            query(
                indicator.code,
                indicator.debt_to_asset_ratio,
                indicator.stat_date
            ).filter(
                indicator.code.in_(stocks)
            ).order_by(
                indicator.stat_date.desc()
            ).limit(4 * len(stocks)),
            date=context.current_dt
        )
        if df is None or len(df) == 0:
            return debt_scores
        # 按 code 分组
        from collections import defaultdict
        grouped = defaultdict(list)
        for _, row in df.iterrows():
            grouped[row["code"]].append(row["debt_to_asset_ratio"])
        for s, ratios in grouped.items():
            ratios = [r for r in ratios if r is not None]
            if len(ratios) < 2 or ratios[-1] <= 0:
                continue
            change = (ratios[0] - ratios[-1]) / ratios[-1]
            debt_scores[s] = change
    except Exception as e:
        log.warn(f"[debt] batch get_fundamentals failed: {e}")
    return debt_scores


# ============================================================
# 工具函数
# ============================================================

def rank_pct(score_dict, target):
    """截面百分位排名"""
    vals = [v for v in score_dict.values() if v is not None]
    if not vals:
        return 0.5
    tv = score_dict.get(target)
    if tv is None:
        return 0.5
    pos = sum(1 for v in vals if v < tv)
    return pos / max(len(vals) - 1, 1)


def filter_stocks(context, stocks):
    """基础过滤"""
    # 批量获取上市日期缓存 (避免 per-stock 调用 get_all_securities)
    try:
        sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
    except Exception:
        sec_cache = None
    valid = []
    for s in stocks:
        try:
            cd = get_current_data()[s]
            if cd.paused:
                continue
            if str(s).startswith('688'):
                continue
            if cd.is_st:
                continue
            if cd.last_price <= MIN_PRICE:
                continue
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                continue
            if not enough_days(s, 120, sec_cache):
                continue
            valid.append(s)
        except Exception as e:
            log.warn(f"[filter] {s} excluded: {e}")
            continue
    log.info(f"[filter] {len(stocks)} -> {len(valid)} stocks")
    return valid


def enough_days(stock, n, sec_cache=None):
    try:
        if sec_cache is None:
            sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
        if stock not in sec_cache.index:
            return False
        start = sec_cache.loc[stock, "start_date"]
        return (context.current_dt - start).days >= n
    except Exception:
        return True


def check_stop_loss(context):
    """止损"""
    for s in list(context.portfolio.positions.keys()):
        p = context.portfolio.positions[s]
        if p.total_amount <= 0 or p.acc_avg_cost <= 0:
            continue
        price = get_current_data()[s].last_price
        if price <= 0:
            continue
        ratio = (price - p.acc_avg_cost) / p.acc_avg_cost
        if ratio <= g.sl:
            log.warn(f"[止损] {s} {ratio:.2%}")
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)


"""
=============================================================
回测建议
=============================================================
- 回测起始: 2018-01-01
- 基准: 000905.XSHG (中证500)
- 初始资金: 1,000,000
- 风险提示: WQ三因子在A股的IC可能被高估;
  债务动量因子需注意财报发布日期的时点对齐(PIT)

QuantGPT 参考:
  - WQ Sharpe 1.60-1.77, Fitness 1.03-1.26
  - 作为gold seed注入MCTS/GA
"""
