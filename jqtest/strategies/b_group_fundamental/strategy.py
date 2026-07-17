"""
B群稳健基本面/分析师因子选股策略
==========================================

策略编号: B_GROUP_FUNDAMENTAL_v1
策略定位: EPS/ROE/市值/分析师覆盖基本面因子组合

核心假设:
  盈利能力(ROE/毛利率)、合理估值(低PE/低PB)、成长性(营收/利润增长)、
  以及分析师覆盖度等基本面因子, 在大盘/中盘股中能提供与技术面
  低相关的正交Alpha。QuantGPT验证Sharpe 1.4-2.0, IC 0.035-0.050。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - FACTOR_COMBINATION_GUIDE.md

因子体系:
  1. 盈利能力因子: ROE(净资产收益率), 毛利率
  2. 估值因子: EP(市盈率倒数, 剔除负值), BP(市净率倒数)
  3. 成长因子: 营收增长率, 净利润增长率
  4. 分析师覆盖因子: 分析师覆盖数量, 评级调整

数据源:
  - 聚宽 valuation 表: 市值/PE/PB
  - 聚宽 indicator 表: ROE/毛利率/营收增长率
  - 聚宽 financial 表: 净利润增长率
  - 聚宽 analyst_rating 表: 分析师评级

注意事项:
  - 基本面数据存在发布延迟(PIT问题)
  - 本实现使用聚宽内置的date参数控制数据时间点

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""

import math

# ============================================================
# 参数配置
# ============================================================

INDEX_SYMBOL = "000300.XSHG"     # 沪深300 (基本面因子适合大盘/中盘)
SELECT_NUM = 25                   # 持仓数量

# 因子开关
ENABLE_PROFIT = True              # 盈利能力因子
ENABLE_VALUE = True               # 估值因子
ENABLE_GROWTH = True              # 成长因子
ENABLE_ANALYST = True             # 分析师覆盖因子

# 因子权重 (等权, 可根据需要调整)
W_PROFIT = 0.30                   # 盈利能力权重
W_VALUE = 0.30                    # 估值权重
W_GROWTH = 0.25                   # 成长权重
W_ANALYST = 0.15                  # 分析师权重

# 过滤参数
MIN_PRICE = 3.0                   # 降低最低价要求，避免过滤掉过多 HS300 成分股
MAX_PE = 100                      # 最大PE排除异常值
# HS300 都是大盘股，不做市值过滤 (注释中提到的 50亿 单位假设不可靠)
MIN_MC = None
MAX_MC = None

# 风控
STOP_LOSS = -0.15
MAX_POS_PCT = 0.06
MIN_HOLD = 5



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
    g.sl = STOP_LOSS
    g.max_pos = MAX_POS_PCT
    g.min_hold = MIN_HOLD

    g.buy_dates = {}
    g.last_month = -1

    run_monthly(rebalance, monthday=1, time="09:40")
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控

    log.info("=" * 60)
    log.info("B群稳健基本面/分析师因子策略初始化")
    log.info(f"股票池: 沪深300")
    log.info(f"盈利能力={ENABLE_PROFIT}({W_PROFIT:.0%}) "
             f"估值={ENABLE_VALUE}({W_VALUE:.0%}) "
             f"成长={ENABLE_GROWTH}({W_GROWTH:.0%}) "
             f"分析师={ENABLE_ANALYST}({W_ANALYST:.0%})")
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

    stocks = get_index_stocks(g.index)
    stocks = filter_stocks(context, stocks)
    if len(stocks) < g.select_num:
        log.warn(f"有效股票不足: {len(stocks)}")
        return

    scores = compute_fundamental_scores(context, stocks)
    if not scores:
        log.error("基本面因子计算失败")
        return

    sorted_s = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_s[:g.select_num]]

    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos)

    for s in list(context.portfolio.positions.keys()):
        if s not in selected:
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    for s in selected:
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    log.info(f"[调仓] 完成, 买入 {len(selected)} 只")


# ============================================================
# 基本面因子计算
# ============================================================

def compute_fundamental_scores(context, stocks):
    """
    计算基本面因子复合得分。

    使用聚宽基本面数据API:
      - get_fundamentals(query(...).filter(...), date=date)
      - valuation: pe_ratio, pb_ratio, market_cap, circulating_cap
      - indicator: roe, gross_profit_margin, revenue_growth_rate
      - financial: 净利润数据
      - analyst_rating: 分析师评级
    """
    dt = context.current_dt

    # 各因子得分
    profit_scores = {}
    value_scores = {}
    growth_scores = {}
    analyst_scores = {}

    # ---- 1. 盈利能力因子 ----
    if ENABLE_PROFIT:
        for s in stocks:
            try:
                idf = get_fundamentals(
                    query(indicator.roe, indicator.gross_profit_margin)
                    .filter(indicator.code == s),
                    date=dt
                )
                if idf is None or len(idf) == 0:
                    continue

                score = 0.0
                count = 0

                roe = idf["roe"].iloc[0]
                if roe is not None and not math.isnan(roe):
                    score += roe / 100.0  # 百分比转小数
                    count += 1

                gpm = idf["gross_profit_margin"].iloc[0]
                if gpm is not None and not math.isnan(gpm):
                    score += gpm / 100.0
                    count += 1

                if count > 0:
                    profit_scores[s] = score / count
            except Exception:
                continue

    # ---- 2. 估值因子 ----
    if ENABLE_VALUE:
        for s in stocks:
            try:
                vdf = get_fundamentals(
                    query(valuation.pe_ratio, valuation.pb_ratio,
                           valuation.market_cap)
                    .filter(valuation.code == s),
                    date=dt
                )
                if vdf is None or len(vdf) == 0:
                    continue

                score = 0.0
                count = 0

                pe = vdf["pe_ratio"].iloc[0]
                if pe is not None and not math.isnan(pe) and 0 < pe < MAX_PE:
                    # EP: 市盈率倒数, 越高越好
                    score += 1.0 / pe
                    count += 1

                pb = vdf["pb_ratio"].iloc[0]
                if pb is not None and not math.isnan(pb) and pb > 0:
                    # BP: 市净率倒数
                    score += 1.0 / pb
                    count += 1

                if count > 0:
                    value_scores[s] = score / count
            except Exception:
                continue

    # ---- 3. 成长因子 ----
    if ENABLE_GROWTH:
        for s in stocks:
            try:
                idf = get_fundamentals(
                    query(indicator.revenue_growth_rate)
                    .filter(indicator.code == s),
                    date=dt
                )
                if idf is not None and len(idf) > 0:
                    rev_growth = idf["revenue_growth_rate"].iloc[0]
                    if rev_growth is not None and not math.isnan(rev_growth):
                        growth_scores[s] = rev_growth / 100.0
            except Exception:
                continue

    # ---- 4. 分析师覆盖因子 ----
    if ENABLE_ANALYST:
        for s in stocks:
            try:
                # 使用聚宽的analysis表或get_analyst_recommendations
                adf = get_fundamentals(
                    query(analyst_analyst_rating.rating,
                           analyst_analyst_rating.target_price)
                    .filter(analyst_analyst_rating.code == s),
                    date=dt
                )
                if adf is not None and len(adf) > 0:
                    # 分析师覆盖数量
                    coverage = len(adf)
                    avg_rating = adf["rating"].mean()
                    # 评分越高越好 (假设评分1=买入, 5=卖出)
                    if not math.isnan(avg_rating):
                        # 转换为正向: 越低分(买入评级)越好
                        analyst_scores[s] = -avg_rating + coverage * 0.01
            except Exception:
                continue

    # 因子合成 (rank归一化后加权)
    scores = {}
    for s in stocks:
        parts = []
        weights = []

        if ENABLE_PROFIT and s in profit_scores:
            parts.append(rank_pct(profit_scores, s))
            weights.append(W_PROFIT)

        if ENABLE_VALUE and s in value_scores:
            parts.append(rank_pct(value_scores, s))
            weights.append(W_VALUE)

        if ENABLE_GROWTH and s in growth_scores:
            parts.append(rank_pct(growth_scores, s))
            weights.append(W_GROWTH)

        if ENABLE_ANALYST and s in analyst_scores:
            parts.append(rank_pct(analyst_scores, s))
            weights.append(W_ANALYST)

        if parts and len(parts) >= 2:
            total_w = sum(weights)
            if total_w > 0:
                scores[s] = sum(p * w for p, w in zip(parts, weights)) / total_w

    return scores


# ============================================================
# 工具函数
# ============================================================

def rank_pct(fdict, target):
    """截面百分位排名"""
    vals = [v for v in fdict.values() if v is not None]
    if not vals:
        return 0.5
    tv = fdict.get(target)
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
    # 批量获取市值 — 一次 API 调用拿全部股票
    mc_map = {}
    try:
        mc_df = get_fundamentals(
            query(valuation.code, valuation.market_cap).filter(valuation.code.in_(stocks)),
            date=context.current_dt
        )
        if mc_df is not None and len(mc_df) > 0:
            for _, row in mc_df.iterrows():
                mc_map[row['code']] = row['market_cap']
    except Exception:
        pass
    valid = []
    skip_reasons = {"paused": 0, "688": 0, "st": 0, "low_price": 0, "limit": 0, "days": 0, "mc": 0, "error": 0}
    for s in stocks:
        try:
            cd = get_current_data()[s]
            if cd.paused:
                skip_reasons["paused"] += 1
                continue
            if str(s).startswith('688'):
                skip_reasons["688"] += 1
                continue
            if cd.is_st:
                skip_reasons["st"] += 1
                continue
            if cd.last_price <= MIN_PRICE:
                skip_reasons["low_price"] += 1
                continue
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                skip_reasons["limit"] += 1
                continue
            if not enough_days(s, 120, sec_cache):
                skip_reasons["days"] += 1
                continue
            # 市值过滤 — 已禁用 (HS300 都是大盘股, JQ valuation.market_cap
            # 单位混用且不同 stock 不同精度，统一不过滤避免误杀)
            _mc = mc_map.get(s)  # 保留 API 调用以便排查; 不参与过滤
            # Note: 若 mc 取不到(API 异常/退市/未上市), 不进行市值过滤
            valid.append(s)
        except Exception as e:
            skip_reasons["error"] += 1
            log.warn(f"[filter] {s} excluded: {e}")
            continue
    log.info(f"[filter] {len(stocks)} -> {len(valid)} stocks, skip={skip_reasons}")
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
- 基准: 000300.XSHG (沪深300)
- 初始资金: 1,000,000
- 风险提示: 
  * 基本面数据存在回填偏差和发布延迟(PIT问题)
  * Pipeline中基本面因子Sharpe降至0.2-0.5(数据对齐问题)
  * 分析师覆盖存在覆盖偏差(大市值公司覆盖多)
  * 建议先修pub_date对齐后再做最终判断

QuantGPT 参考:
  - B群稳健基本面/分析师因子: Sharpe 1.4-2.0, IC 0.035-0.050
  - 最可能提供非OHLCV正交Alpha的方向
  - 建议先解决PIT对齐问题后再做最终实盘验证
"""
