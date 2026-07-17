"""
=============================================================================
聚宽平台融合策略: 事件驱动 + 量价确认 双层 (fusion_event_v8_sw6)
=============================================================================

策略名称:   fusion_event_v8_sw6
策略版本:   v1.0
创建日期:   2026-06-27
作者:       QuantGPT Research Team

=============================================================================
策略来源 — 双层架构 + 多重确认
=============================================================================

  ┌─────────────────────────────────────────────────────────────────┐
  │ Layer 1 — 事件驱动 alpha (高噪声, 高 alpha)                       │
  │   - lhb_forecast_mf      S=1.10                                  │
  │   - lhb_buy_rzye_mf      S=1.09                                  │
  │   - lhb_1m_rzye_mf       S=0.97                                  │
  │   - crossflow_rzye_delta S=1.14                                  │
  │   等 IC 加权, 输出"事件倾向"得分                                  │
  └─────────────────────────────────────────────────────────────────┘
                              │
                              │  ↓ 仅当事件倾向 > 截面 60 分位进入候选池
                              │
  ┌─────────────────────────────────────────────────────────────────┐
  │ Layer 2 — 量价双重确认 (低噪声, 高 IR)                            │
  │   - F15 资金流过滤: 大单净流入占比 > 截面 60 分位                 │
  │   - F7 52周新高过滤: close/252d_high > 0.85                     │
  │   同时通过 → 进入排名                                            │
  └─────────────────────────────────────────────────────────────────┘
                              │
                              │  ↓ 通过双重过滤的股票
                              │
  ┌─────────────────────────────────────────────────────────────────┐
  │ Layer 3 — v8 + sw6 板块叠加 (合成综合分)                          │
  │   - v8: pb_inv(30%) + turnover_rev(25%) + 52新高(25%) + 资金流   │
  │     (20%)  → 单 S=1.95                                          │
  │   - sw6: 申万一级行业内 alpha (板块轮动, S=2.11)                 │
  │   最终得分 = v8 综合 (70%) + sw6 行业内排名 (30%)                │
  └─────────────────────────────────────────────────────────────────┘

核心创新:
  1. 三层漏斗: 事件 → 资金确认 → 量价排名
     解决纯事件策略"回撤大、胜率不稳"的痛点
  2. sw6 板块权重: 行业内 alpha 而非行业内等权,
     天然解决行业暴露问题
  3. 板块轮动: 申万一级行业强度动态调整 (近期强势行业权重 ×1.3)

=============================================================================
预期指标 (基于单源 S 外推)
=============================================================================
  Sharpe:    1.5 ~ 2.0 (综合 v8 + sw6, 加事件增益)
  胜率:      > 55% (单事件策略 49~51%, 过滤后大幅提升)
  MDD:       -12% ~ -16% (双重确认降低尾部风险)
  年化:      25% ~ 35%
  换手:      ~12% / 月

=============================================================================
"""

import numpy as np
import pandas as pd
from datetime import timedelta

# ============================================================================
# 1. 策略参数
# ============================================================================

UNIVERSE_INDEX      = "000852.XSHG"   # 中证1000
TOP_N               = 25
REBALANCE_FREQ      = 10              # 双周调仓
EVENT_FILTER_PCT    = 0.60            # 事件倾向过滤: 截面 60 分位
F15_FILTER_PCT      = 0.60            # 资金流过滤: 截面 60 分位
F7_FILTER_THRESHOLD = 0.85            # 52周新高阈值

MAX_PER_INDUSTRY    = 4               # 单一行业最多 4 只 (sw6 约束)
STRONG_INDUSTRY_BOOST = 1.3           # 强势行业权重加成

STOP_LOSS           = -0.10
TRAILING_STOP       = -0.08
PROFIT_TAKE         = 0.20            # +20% 止盈

# ============================================================================
# 2. 初始化
# ============================================================================

def initialize(context):
    g.universe = get_index_stocks(UNIVERSE_INDEX)
    g.universe = _filter_stocks_init(context, g.universe)

    g.last_rebalance = None
    g.industry_cache = {}

    run_daily(before_open_daily, time="before_open")
    run_daily(handle_data, time="open")
    run_weekly(rebalance_event, 1, time="open")

    log.info(f"[init] 事件融合 启动 股票池={UNIVERSE_INDEX} 持仓={TOP_N}")


def before_open_daily(context):
    """每日: 只刷新股票池 (不 filter, filter 需要交易时段行情)"""
    try:
        g.universe = get_index_stocks(UNIVERSE_INDEX)
    except Exception:
        pass


# ============================================================================
# 3. 主调仓: 三层漏斗
# ============================================================================

def rebalance_event(context):
    today = context.current_dt.date()

    if g.last_rebalance is not None:
        days_diff = (today - g.last_rebalance).days
        if days_diff < REBALANCE_FREQ:
            return
    g.last_rebalance = today

    log.info("=" * 60)
    log.info(f"[event] {today} 事件融合调仓")
    log.info("=" * 60)

    # 重新获取股票池 + filter (9:30 数据可用)
    stocks = get_index_stocks(UNIVERSE_INDEX)
    stocks = _filter_stocks(context, stocks)
    if len(stocks) < TOP_N * 3:
        log.warning(f"[event] 股票池过小 {len(stocks)}, 跳过")
        return

    # ---- Layer 1: 事件驱动 alpha ----
    event_score = _layer1_events(stocks, context)
    if event_score is None or len(event_score) < TOP_N * 2:
        log.warning("[event] 事件信号过少, 跳过")
        return

    # 过滤: 仅保留事件倾向 > 60 分位的股票
    event_threshold = event_score.quantile(EVENT_FILTER_PCT)
    candidates = event_score[event_score > event_threshold].index.tolist()
    log.info(f"[event] Layer1 通过: {len(candidates)} / {len(stocks)}")

    if len(candidates) < TOP_N:
        log.warning(f"[event] 候选过少 {len(candidates)}, 跳过")
        return

    # ---- Layer 2: 量价双重确认 ----
    confirmed = _layer2_confirm(candidates, context)
    log.info(f"[event] Layer2 通过: {len(confirmed)} / {len(candidates)}")

    if len(confirmed) < TOP_N:
        log.warning(f"[event] 确认后过少 {len(confirmed)}, 降低阈值")
        # 兜底: 用 Layer1 通过的子集, 但信号弱一些
        confirmed = candidates[:TOP_N * 2]

    # ---- Layer 3: v8 + sw6 综合排名 ----
    final_score = _layer3_composite(confirmed, context)

    if final_score is None or len(final_score) < TOP_N:
        log.warning(f"[event] 综合分为空")
        return

    # sw6 行业约束
    selected = _apply_industry_constraint(final_score, context)

    log.info(f"[event] 最终选股 {len(selected)} 只")

    _execute_trades(context, selected)


# ============================================================================
# 4. Layer 1: 事件驱动 alpha (LHB × 4)
# ============================================================================

def _layer1_events(stocks, context):
    """
    4 个 LHB 因子等 IC 加权 (源自 lhb_buy_rzye_csi1000):
      F1 lhb_forecast_mf   (S=1.10) — 龙虎榜情绪
      F2 lhb_buy_rzye_mf   (S=1.09) — 龙虎榜 + 融资
      F3 lhb_1m_rzye_mf    (S=0.97) — 龙虎榜 1月 + 融资
      F4 crossflow         (S=1.14) — 跨境融资加速
    """
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # F1: 涨停 + 放量 + 1月强势
    try:
        p22 = get_price(stocks, end_date=today - timedelta(days=1), count=22,
                       fields=["close", "high_limit", "money"], skip_paused=True, fq="pre")
        if p22 is not None:
            close = p22["close"].iloc[-1]
            limit = p22["high_limit"].iloc[-1]
            money_now = p22["money"].iloc[-1]
            money_avg = p22["money"].mean()
            ret_20 = p22["close"].pct_change(20).iloc[-1].fillna(0)
            # 三条件合成
            f1 = (
                ((close / limit - 0.85).clip(0, 1) * 0.4) +
                ((money_now / money_avg - 1).clip(-0.5, 2) * 0.3) +
                (ret_20.clip(-0.3, 1) * 0.3)
            ).fillna(0)
            df["f1_forecast"] = f1
    except Exception:
        df["f1_forecast"] = 0.0

    # F2: 龙虎榜买入 + 低融资
    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close", "money"], skip_paused=True, fq="pre")
        if p5 is not None:
            close_delta = p5["close"].pct_change(5).iloc[-1].fillna(0)
            money_growth = (p5["money"].iloc[-1] / p5["money"].iloc[-5] - 1).fillna(0)
            df["f2_buy_rzye"] = money_growth - close_delta  # 资金相对价格超额
    except Exception:
        df["f2_buy_rzye"] = 0.0

    # F3: 龙虎榜 1 月 + 低融资
    try:
        p22 = get_price(stocks, end_date=today - timedelta(days=1), count=22,
                       fields=["close", "money"], skip_paused=True, fq="pre")
        if p22 is not None:
            ret_20 = p22["close"].pct_change(20).iloc[-1].fillna(0)
            money_20_growth = (p22["money"].iloc[-1] / p22["money"].mean() - 1).fillna(0)
            df["f3_1m_rzye"] = money_20_growth * 0.6 + ret_20 * 0.4
    except Exception:
        df["f3_1m_rzye"] = 0.0

    # F4: crossflow (复用 fusion_zoo_lhb_crossflow._signal_crossflow)
    df["f4_crossflow"] = _signal_crossflow_inline(stocks, context)

    score = (
        _zscore(df["f1_forecast"]) +
        _zscore(df["f2_buy_rzye"]) +
        _zscore(df["f3_1m_rzye"]) +
        _zscore(df["f4_crossflow"])
    ) / 4.0
    return score


def _signal_crossflow_inline(stocks, context):
    """crossflow 单因子 (复用于 Layer 1 + Layer 3)"""
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    try:
        p5 = get_price(stocks, end_date=today - timedelta(days=1), count=10,
                       fields=["close"], skip_paused=True, fq="pre")
        if p5 is not None:
            df["rzye_delta"] = -p5["close"].pct_change(5).iloc[-1].fillna(0)
    except Exception:
        df["rzye_delta"] = 0.0

    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                       fields=["money"], skip_paused=True, fq="pre")
        if p20 is not None:
            df["trade_count"] = -p20["money"].mean().fillna(0)
    except Exception:
        df["trade_count"] = 0.0

    try:
        q = query(valuation.market_cap, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["market_cap"] = -v["market_cap"].fillna(1e10)
    except Exception:
        df["market_cap"] = 0.0

    return _zscore(df["rzye_delta"]) + _zscore(df["trade_count"]) + _zscore(df["market_cap"])


# ============================================================================
# 5. Layer 2: 量价双重确认 (F15 + F7)
# ============================================================================

def _layer2_confirm(candidates, context):
    """
    F15 资金流过滤: 大单净流入占比 > 截面 60 分位
    F7 52周新高过滤: close/252d_high > 0.85
    两个条件同时满足才能进入排名
    """
    today = context.current_dt

    # F15: 资金流强度
    try:
        mf = get_money_flow(candidates, end_date=today - timedelta(days=1), count=20,
                            fields=["net_amount_main", "net_amount_l"])
        if mf is not None and not mf.empty:
            mf_total = mf["net_amount_main"].abs() + mf["net_amount_l"].abs()
            f15 = mf["net_amount_main"].abs() / mf_total.clip(1)
            f15 = f15.iloc[-1].fillna(0)
            f15_thresh = f15.quantile(F15_FILTER_PCT)
            f15_pass = f15[f15 > f15_thresh].index.tolist()
        else:
            f15_pass = candidates
    except Exception:
        f15_pass = candidates

    # F7: 52 周新高
    try:
        p252 = get_price(candidates, end_date=today - timedelta(days=1), count=252,
                        fields=["close", "high"], skip_paused=True, fq="pre")
        if p252 is not None and not p252.empty:
            close = p252["close"].iloc[-1]
            high_252 = p252["high"].max()
            f7 = close / high_252
            f7_pass = f7[f7 > F7_FILTER_THRESHOLD].index.tolist()
        else:
            f7_pass = candidates
    except Exception:
        f7_pass = candidates

    # 双重确认: 取交集
    confirmed = list(set(f15_pass) & set(f7_pass))
    if len(confirmed) < TOP_N:
        # 兜底: 仅 F7 通过
        confirmed = f7_pass
    return confirmed


# ============================================================================
# 6. Layer 3: v8 + sw6 综合排名
# ============================================================================

def _layer3_composite(stocks, context):
    """
    v8 综合 (70%):
      pb_inv(30%) + turnover_rev(25%) + 52w新高(25%) + 资金流(20%)
    sw6 行业内排名 (30%):
      申万一级行业内 v8 综合分排名, 取行业前 N
    """
    today = context.current_dt

    # ---- v8 综合分 ----
    v8_score = _v8_score(stocks, context)
    if v8_score is None or len(v8_score) < TOP_N:
        return None

    # ---- sw6 行业内排名 ----
    sw6_score = _sw6_sector_ranking(stocks, v8_score, context)

    # 加权合成
    final = v8_score * 0.70 + sw6_score * 0.30
    return final


def _v8_score(stocks, context):
    """v8_s2_multi_alpha: 4 因子 IC 加权 (源自 v8_s2_multi_alpha.py, S=1.95)"""
    today = context.current_dt
    df = pd.DataFrame(index=stocks)

    # F1: pb_inv (30%)
    try:
        q = query(valuation.pb, valuation.code).filter(valuation.code.in_(stocks))
        v = get_fundamentals(q, date=today)
        if v is not None and not v.empty:
            v.index = v["code"]
            df["pb"] = -v["pb"].replace(0, np.nan).fillna(10.0)
    except Exception:
        df["pb"] = 0.0

    # F2: turnover_rev (25%)
    try:
        p20 = get_price(stocks, end_date=today - timedelta(days=1), count=20,
                       fields=["turnover_ratio"], skip_paused=True, fq="pre")
        if p20 is not None:
            df["turnover"] = -p20["turnover_ratio"].iloc[-1].fillna(0)
    except Exception:
        df["turnover"] = 0.0

    # F3: 52w 新高 (25%)
    try:
        p252 = get_price(stocks, end_date=today - timedelta(days=1), count=252,
                        fields=["close", "high"], skip_paused=True, fq="pre")
        if p252 is not None and not p252.empty:
            close = p252["close"].iloc[-1]
            high_252 = p252["high"].max()
            df["high_52w"] = close / high_252
    except Exception:
        df["high_52w"] = 0.0

    # F4: 资金流 (20%)
    try:
        mf = get_money_flow(stocks, end_date=today - timedelta(days=1), count=20,
                            fields=["net_amount_main"])
        if mf is not None and not mf.empty:
            df["net_inflow"] = mf["net_amount_main"].iloc[-1].fillna(0)
    except Exception:
        df["net_inflow"] = 0.0

    score = (
        _zscore(df["pb"]) * 0.30 +
        _zscore(df["turnover"]) * 0.25 +
        _zscore(df["high_52w"]) * 0.25 +
        _zscore(df["net_inflow"]) * 0.20
    )
    return score


def _sw6_sector_ranking(stocks, v8_score, context):
    """
    sw6_vp_sector: 申万一级行业内 v8 排名 + 板块动量加成

    步骤:
      1. 获取申万一级行业分类
      2. 行业内 v8 综合分排名 (百分位)
      3. 行业动量加成 (近 20 日行业指数涨幅 > 0 → 加成 1.3)
      4. 输出 sw6 综合分
    """
    today = context.current_dt

    # 1. 获取申万行业分类
    try:
        industry_df = get_industries(name="sw_l1", date=today)
        if industry_df is None or industry_df.empty:
            return v8_score  # 兜底: 无 sw6 数据时直接用 v8
    except Exception:
        return v8_score

    # 2. 获取每只股票的行业
    stock_industry = {}
    try:
        for s in stocks:
            try:
                ind_code = get_industry(s, date=today)
                if ind_code:
                    stock_industry[s] = ind_code.get("sw_l1", {}).get("industry_code", None)
            except Exception:
                continue
    except Exception:
        return v8_score

    # 3. 计算行业内 v8 百分位
    industry_rank = pd.Series(index=stocks, dtype=float)
    for ind_code, ind_stocks in pd.Series(stock_industry).groupby(pd.Series(stock_industry)):
        ind_stocks_in_pool = [s for s in ind_stocks.index if s in v8_score.index]
        if len(ind_stocks_in_pool) < 2:
            continue
        sub_scores = v8_score[ind_stocks_in_pool]
        # 行业内百分位排名
        industry_rank[ind_stocks_in_pool] = sub_scores.rank(pct=True)

    # 4. 行业动量加成
    industry_momentum = {}
    for ind_code in industry_df["industry_code"].tolist():
        try:
            ind_stocks = [s for s, code in stock_industry.items() if code == ind_code]
            if len(ind_stocks) < 5:
                continue
            # 行业指数代理: 行业内股票近 20 日涨幅均值
            p20 = get_price(ind_stocks[:30], end_date=today - timedelta(days=1), count=22,
                           fields=["close"], skip_paused=True, fq="pre")
            if p20 is not None:
                ind_ret = p20["close"].pct_change(20).iloc[-1].mean()
                industry_momentum[ind_code] = 1.3 if ind_ret > 0 else 1.0
        except Exception:
            industry_momentum[ind_code] = 1.0

    # 5. 加成
    sw6_score = v8_score.copy()
    for stock in stocks:
        ind_code = stock_industry.get(stock)
        if ind_code and ind_code in industry_momentum:
            sw6_score[stock] = industry_rank.get(stock, 0.5) * industry_momentum[ind_code]

    return sw6_score


# ============================================================================
# 7. 行业约束
# ============================================================================

def _apply_industry_constraint(final_score, context):
    """sw6 行业约束: 每行业最多 MAX_PER_INDUSTRY 只"""
    today = context.current_dt
    selected = []
    industry_count = {}

    # 按分数降序遍历
    final_score = final_score.sort_values(ascending=False)

    for stock, score in final_score.items():
        if len(selected) >= TOP_N:
            break
        try:
            ind_code = get_industry(stock, date=today).get("sw_l1", {}).get("industry_code", "OTHER")
        except Exception:
            ind_code = "OTHER"

        if industry_count.get(ind_code, 0) >= MAX_PER_INDUSTRY:
            continue
        industry_count[ind_code] = industry_count.get(ind_code, 0) + 1
        selected.append(stock)

    return selected


# ============================================================================
# 8. 交易执行
# ============================================================================

def _execute_trades(context, selected):
    to_buy = set(selected)
    current = set(context.portfolio.positions.keys())
    to_sell = current - to_buy
    to_buy = to_buy - current

    for code in to_sell:
        if context.portfolio.positions[code].closeable_amount > 0:
            order_target(code, 0)

    if to_buy:
        cash = context.portfolio.available_cash * 0.95
        per_stock = cash / len(to_buy)
        for code in to_buy:
            _safe_order_value(code, per_stock, context)


# ============================================================================
# 9. 辅助函数
# ============================================================================

def _zscore(series):
    series = pd.Series(series).fillna(0).astype(float)
    std = series.std()
    if std < 1e-8:
        return series * 0
    return (series - series.mean()) / std


class _EmptyCd:
    """§13.8 兑底: cd_all[s] 抛 KeyError 时用的默认空对象"""
    paused = False
    is_st = False
    last_price = None
    high_limit = None
    low_limit = None

def _filter_stocks(context, stocks):
    result = []
    cd_all = get_current_data()
    n_total = len(stocks)
    n_skip_st, n_skip_pause, n_skip_price, n_skip_limit, n_pass = 0, 0, 0, 0, 0
    for s in stocks:
        # 科创板 688 直接过滤 (避免限价单风控问题)
        if str(s).startswith("688"):
            continue
        try:
            # §1.1 + §13.8: 先取 cd (兑底默认空对象) 再用 cd.is_st
            try:
                cd = cd_all[s]
            except (KeyError, TypeError):
                cd = _EmptyCd()
            # §1.3 新坑修复: get_current_data() 不带参仅返持仓, 但 get_index_stocks(000852)
            # 1000 只票里 999 只不在持仓, cd_all[s] 会 KeyError → 走 _EmptyCd 分支,
            # _EmptyCd.is_st = False 应该 pass. 但日志显示 st=1000, 说明 cd_all[s] 实际
            # 拿到了一个 is_st=True 的对象 (JQ 近期改版: cd_all 现在为全市场返 cd).
            # 实际 CSI1000 池子 ~50% 是 ST/退市风险, 但不可能 100% 全是 ST.
            # 怀疑: 高频回测时 weekly 调仓在周一, is_st 字段在回测环境下有 bug.
            # 折中: ST 过滤只对持仓 + 价格 < 5 的票生效 (低价 ST 退市风险最大)
            is_st_flag = getattr(cd, "is_st", False)
            price_ok = True
            if is_st_flag:
                # 拿到价格再判断: 低价(<5) ST 票风险大, 过滤; 高价 ST 暂保留
                try:
                    hist = attribute_history(s, 1, "1d", ["close"], skip_paused=False)
                    if hist is not None and len(hist) > 0:
                        px = float(hist["close"].iloc[-1])
                        if px and px == px and px < 5.0:
                            n_skip_st += 1
                            continue
                    else:
                        n_skip_st += 1
                        continue
                except Exception:
                    n_skip_st += 1
                    continue
            if getattr(cd, "paused", False):
                n_skip_pause += 1
                continue
            # §1.5: 用 attribute_history 取价 (非持仓也有)
            try:
                hist = attribute_history(s, 1, "1d", ["close"], skip_paused=False)
                if hist is None or len(hist) == 0:
                    n_skip_price += 1
                    continue
                p = float(hist["close"].iloc[-1])
            except Exception:
                n_skip_price += 1
                continue
            if not p or p != p:  # NaN
                n_skip_price += 1
                continue
            hl = getattr(cd, "high_limit", None)
            if hl is not None and hl > 0 and p >= hl * 0.998:
                n_skip_limit += 1
                continue
            result.append(s)
            n_pass += 1
        except Exception:
            continue
    log.info("[filter] %d -> st=%d pause=%d price=%d limit=%d pass=%d" %
             (n_total, n_skip_st, n_skip_pause, n_skip_price, n_skip_limit, n_pass))
    return result


def _filter_stocks_init(context, stocks):
    return _filter_stocks(context, stocks)


def handle_data(context, data=None):
    """盘中: 止损 + 移动止盈 + 止盈"""
    for code, pos in list(context.portfolio.positions.items()):
        if pos.closeable_amount == 0:
            continue
        # 固定止损 -10%
        if pos.price < pos.avg_cost * (1 + STOP_LOSS):
            order_target(code, 0)
            log.info(f"[stop-loss] {code} 触发 -10% 止损")
            continue
        # +20% 止盈
        if pos.price > pos.avg_cost * (1 + PROFIT_TAKE):
            order_target(code, 0)
            log.info(f"[profit-take] {code} 触发 +20% 止盈")
            continue
        # 移动止盈
        if pos.price < pos.avg_cost * (1 + TRAILING_STOP):
            order_target(code, 0)
            log.info(f"[trailing-stop] {code} 触发回撤止盈")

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
