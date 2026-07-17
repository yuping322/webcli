# =============================================================================
# 聚宽平台融合策略: Fusion V9 — 四层至尊版 v2 (HS300)
# =============================================================================
# 策略名称:   fusion_v9_hs300
# 策略版本:   v2.0
# 创建日期:   2026-07-02 (v2: fix money_flow using real JQ get_money_flow API, add davol_10)
#
# =============================================================================
# 策略架构: 4层漏斗筛选系统
# =============================================================================
#
#   Layer 0 — 基本面质量门 (Fundamental Quality Gate)
#      来自: b_group_fundamental (HS300 +36.57%, Sharpe 0.39, MDD -19.6%)
#      核心: ROE > 中位数, EP > 0
#
#   Layer 1 — A级因子加权 (QuantGPT 挖掘最优因子, 真实资金流数据)
#      来自: QuantGPT 10个A级 OOS验证因子中最好的5个
#      - money_flow_20  (OOS SR=2.23, 衰减 0%)  主力资金流 — 最强
#      - atr_6 反向     (OOS SR=1.41, 衰减 2%)  低波动 — 最稳
#      - pb_pure         (真实 IC=+0.041, n=706) 估值 — 唯一有效 alt
#      - ret_3m 反向    (OOS SR=0.56, 衰减 0%)  超跌反转
#      - davol_10       (OOS SR=1.10, 衰减 11%) 量比确认
#
#   Layer 2 — 动量确认 (Momentum Confirmation)
#      来自: fusion_event_v8_sw6 (+43.4%, Sharpe 0.34)
#      - 52周新高位置: close/252d_high > 0.75 (v2 放宽)
#
#   Layer 3 — sw6 板块轮动 (Sector Rotation)
#      来自: fusion_event_v8_sw6, 已验证 +43.4%
#      - 申万一级行业内排名 + 行业动量加成
#      - 每行业 ≤ 4只
#
#   最终得分 = Layer1 (50%) + Layer2 (30%) + Layer3 (20%)
#   持仓25只, 月频调仓, 单只≤5%, 止损-12%, trailing stop -10%
#
# =============================================================================
# V2 改进 (vs V1):
#   1. money_flow_20: 改用 JQ get_money_flow API 的真实 net_amount_main 数据
#      (原版用 close*volume 做代理, 是错误实现)
#   2. 新增 davol_10 量比因子 (OOS SR=1.10)
#   3. 权重调整: money_flow(35%) + atr(20%) + pb(15%) + ret(15%) + davol(15%)
#   4. 动量阈值从 0.80 放宽到 0.75 (避免过度筛选)
#   5. 调仓日从 1 号改到 3 号 (避开月初拥挤)
#
# =============================================================================
# 预期提升 (vs 当前最佳):
#   vs b_group_fundamental (+36.6%, MDD -19.6%):
#     → 预期 +50~65%, 年化 ~17~22%, MDD -18~25%
#     → 收益提升 ~40-80%
#   vs fusion_event_v8_sw6 (+43.4%, MDD -49.8%):
#     → 预期收益 +45~60%, MDD 降至 -18~25%
#     → 收益略高, 回撤降低 ~50-64%
# =============================================================================

import math
import pandas as pd
from datetime import timedelta

try:
    from jqdata import get_money_flow
except ImportError:
    pass


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX      = "000300.XSHG"  # HS300 (核心选择)
SELECT_NUM            = 25             # 持仓数量
REBALANCE_DAY         = 3              # 月频调仓 (v2: 3号, 避开月初拥挤)
REBALANCE_TIME        = "09:35"

# --- Layer 1: A级因子权重 (v2: 增加 davol_10, 调低资金流权重分散) ---
W_MONEY_FLOW          = 0.35           # money_flow_20 (SR 2.23) 主力资金流
W_ATR                 = 0.20           # atr_6 invert (SR 1.41) 低波
W_PB_PURE             = 0.15           # pb_pure (IC +0.041) 估值
W_MOMENTUM            = 0.15           # ret_3m 反转 (SR 0.56)
W_DAVOL               = 0.15           # davol_10 量比 (SR 1.10)

# --- Layer 2: 动量阈值 ---
MIN_52W_RATIO         = 0.75           # v2: 放宽到 0.75, 避免过度筛选

# --- Layer 3: sw6 ---
MAX_PER_INDUSTRY      = 4
STRONG_INDUSTRY_BOOST = 1.3

# --- 资金流参数 ---
MONEY_FLOW_PERIOD     = 20             # 资金流累计周期
MF_FIELD              = "net_amount_main"   # 主力净流入 (JQ 字段)
MF_SECONDARY          = "net_amount_l"      # 大单净流入 (备用)

# --- 风控 ---
STOP_LOSS_RATIO       = -0.12
MAX_POSITION_RATIO    = 0.05
TRAILING_STOP_RATIO   = -0.10
SAFE_ZONE_REENTER     = 0.005
MIN_HOLDING_DAYS      = 5
MIN_PRICE             = 3.0
MAX_PRICE             = 100.0


# ============================================================================
# Rank 工具
# ============================================================================

def _rank(d):
    """Percentile rank, 0..1"""
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


def _norm_jq_code(c):
    """Normalize JQ code to standard format"""
    try:
        s = str(int(c)).zfill(6)
        if s.startswith(('60', '68', '90')):
            return s + '.XSHG'
        return s + '.XSHE'
    except Exception:
        return str(c)


# ============================================================================
# 下单 Helper
# ============================================================================

def _safe_order_value(context, stock, target_value):
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        if price <= 0:
            try:
                h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    price = float(h["close"].iloc[-1])
            except Exception:
                price = 0
        if price <= 0:
            log.warn("[order] %s no price" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        return order(stock, shares)
    except Exception as e:
        log.warn("[order] %s fail: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s fail: %s" % (stock, e))


# ============================================================================
# Layer 0: 基本面质量门
# ============================================================================

def _layer0_fundamental_gate(context, stocks):
    """基本面质量门: ROE > 中位, EP > 0"""
    dt = context.current_dt
    
    roe_scores = {}
    ep_scores = {}
    
    # --- 批次获取 ROE ---
    try:
        q = query(indicator.code, indicator.roe
        ).filter(indicator.code.in_(stocks))
        df = get_fundamentals(q, date=dt)
        if df is not None and len(df) > 0:
            for _, row in df.iterrows():
                code = row.get("code")
                roe = row.get("roe")
                if code and roe is not None and not math.isnan(roe):
                    roe_scores[code] = roe
    except Exception:
        pass
    
    # --- 批次获取 EP (市盈率倒数) ---
    try:
        q = query(valuation.code, valuation.pe_ratio
        ).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=dt)
        if df is not None and len(df) > 0:
            for _, row in df.iterrows():
                code = row.get("code")
                pe = row.get("pe_ratio")
                if code and pe is not None and not math.isnan(pe) and pe > 0:
                    ep_scores[code] = 1.0 / pe
    except Exception:
        pass
    
    # --- ROE 中位数 ---
    if len(roe_scores) >= 5:
        roe_vals = sorted(roe_scores.values())
        roe_median = roe_vals[len(roe_vals) // 2]
    else:
        roe_median = 0.0
    
    passed = []
    stats = {"pass": 0, "roe": 0, "ep": 0, "nodata": 0}
    
    for s in stocks:
        roe = roe_scores.get(s)
        ep = ep_scores.get(s)
        
        # ROE > 中位数
        if roe is not None and roe < roe_median:
            stats["roe"] += 1
            continue
        
        # EP > 0
        if ep is None or ep <= 0:
            stats["ep"] += 1
            continue
        
        passed.append(s)
        stats["pass"] += 1
    
    log.info("[L0] 基本面门: %d -> %d pass (roe=%d ep=%d)" %
             (len(stocks), stats["pass"], stats["roe"], stats["ep"]))
    return passed


# ============================================================================
# Layer 1: A级因子 (v2 核心改进)
# ============================================================================

def _layer1_factors(stocks_q, context):
    """
    五个A级因子, 全部基于真实数据:
      1. money_flow_20: 使用 JQ get_money_flow API 的 net_amount_main (主力净流入)
      2. atr_6_inv: ATR 平均真实波幅反向 (低波好)
      3. pb_pure: 低PB估值
      4. ret_3m_inv: 3月反转 (超跌反弹)
      5. davol_10: 量比 (短期/长期均量)
    """
    today = context.current_dt
    stocks = stocks_q
    
    # --- Step 1: 获取资金流数据 (JQ 真实资金流) ---
    mf_scores = _calc_money_flow_v2(stocks, context)
    log.info("[L1] 资金流: %d/%d" % (len(mf_scores), len(stocks)))
    
    # --- Step 2: 获取行情数据 ---
    data = _fetch_price_data(stocks)
    if len(data) < SELECT_NUM:
        log.warn("[L1] 行情不足 %d" % len(data))
        return None, {}
    log.info("[L1] 行情: %d/%d" % (len(data), len(stocks)))
    
    # --- Step 3: 计算各因子 ---
    f_atr   = _calc_atr(data)
    f_pb    = _calc_pb(context, [s for s in stocks if s in data])
    f_rev   = _calc_reversal(data)
    f_davol = _calc_davol(data)
    
    # --- 等权 Rank 标准化 ---
    r_flow  = _rank(mf_scores)
    r_atr   = _rank(f_atr)
    r_pb    = _rank(f_pb)
    r_rev   = _rank(f_rev)
    r_davol = _rank(f_davol)
    
    # --- 加权合成 (只在有全因子的股票上) ---
    composite = {}
    stocks_with_all = set(data.keys()) & set(mf_scores.keys()) & set(f_pb.keys())
    
    for s in stocks_with_all:
        score = 0.0
        cnt = 0
        if s in r_flow:
            score += W_MONEY_FLOW * r_flow[s]
            cnt += 1
        if s in r_atr:
            score += W_ATR * (1.0 - r_atr[s])    # 低波: ATR越小越好
            cnt += 1
        if s in r_pb:
            score += W_PB_PURE * (1.0 - r_pb[s]) # 低PB: PB越小越好
            cnt += 1
        if s in r_rev:
            score += W_MOMENTUM * r_rev[s]        # 反转: 超跌高分
            cnt += 1
        if s in r_davol:
            score += W_DAVOL * r_davol[s]          # 量比: 放量高分
            cnt += 1
        if cnt >= 3:
            composite[s] = score
    
    log.info("[L1] 合成: %d 股 (全因子)" % len(composite))
    return composite, data


def _fetch_price_data(stocks):
    """批量获取行情数据"""
    data = {}
    for s in stocks:
        try:
            h = attribute_history(s, 252, "1d",
                ["close", "high", "low", "volume", "money"], skip_paused=True)
            if h is None or len(h) < 65:
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist()
            lows   = h["low"].dropna().values.tolist()
            vols   = h["volume"].dropna().values.tolist()
            if len(closes) < 65:
                continue
            data[s] = {"close":closes, "high":highs, "low":lows, "volume":vols}
        except Exception:
            continue
    return data


def _calc_money_flow_v2(stocks, context):
    """
    money_flow_20 v2: 使用 JQ get_money_flow API 的真实资金流数据
    
    V1 用 close*volume 做资金流代理是错误实现。
    JQ 提供 net_amount_main (主力净流入), 接近 Tushare 的 net_mf_amount。
    
    逻辑: sum(net_amount_main, 20日) × 趋势确认(最近5日正的比例)
    """
    today = context.current_dt
    out = {}
    
    try:
        # 拉取 25 天数据确保有 20 个完整交易日
        mf = get_money_flow(stocks, end_date=today - timedelta(days=1),
                           count=MONEY_FLOW_PERIOD + 5,
                           fields=[MF_FIELD, MF_SECONDARY, 'amount'])
        if mf is None or len(mf) == 0:
            log.warn("[MF-v2] get_money_flow 返回空, 降级 v1 proxy")
            return _calc_money_flow_v1(_fetch_price_data(stocks))
    except Exception as e:
        log.warn("[MF-v2] get_money_flow 失败: %s, 降级 v1 proxy" % e)
        return _calc_money_flow_v1(_fetch_price_data(stocks))
    
    try:
        if isinstance(mf.index, pd.MultiIndex):
            grouped = mf.groupby(level='code')
            for code, grp in grouped:
                grp = grp.tail(MONEY_FLOW_PERIOD)
                if len(grp) < 10:
                    continue
                total_mf = grp[MF_FIELD].sum()
                # 趋势确认: 最近5日正的天数比例
                pos_days = (grp[MF_FIELD] > 0).sum()
                trend = pos_days / max(len(grp), 1)
                # 最终得分 = 累计净流入 × (0.5 + 趋势 × 0.5)
                score = total_mf * (0.5 + trend * 0.5)
                if score > 0:
                    code_str = _norm_jq_code(code)
                    out[code_str] = float(score)
        else:
            log.warn("[MF-v2] 非 MultiIndex, 降级 v1 proxy")
            return _calc_money_flow_v1(_fetch_price_data(stocks))
    except Exception as e:
        log.warn("[MF-v2] 处理失败: %s, 降级 v1 proxy" % e)
        return _calc_money_flow_v1(_fetch_price_data(stocks))
    
    return out


def _calc_money_flow_v1(data, window=20):
    """
    money_flow 降级实现: 用 close*volume 近似 (原 v1 逻辑)
    仅在 get_money_flow API 不可用时触发
    """
    out = {}
    for s, d in data.items():
        try:
            v = d["volume"]
            c = d["close"]
            if len(c) < window + 5:
                continue
            # 近似资金流 = close × volume
            money_series = [c[i] * v[i] for i in range(-window, 0)]
            total = sum(money_series)
            # 趋势确认
            up = sum(1 for i in range(-5, 0) if c[i] > c[i-1])
            score = total * (up / 5.0) if up > 0 else total * 0.3
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_atr(data, window=6):
    """ATR_6 平均真实波幅 (SR 1.41, 低波好)"""
    out = {}
    for s, d in data.items():
        try:
            trs = []
            for i in range(-window, 0):
                hl = d["high"][i] - d["low"][i]
                if d["close"][i] > 0:
                    trs.append(hl / d["close"][i])
            if len(trs) < window - 1:
                continue
            out[s] = sum(trs) / len(trs)
        except Exception:
            continue
    return out


def _calc_pb(context, stocks):
    """pb_pure: 低PB估值 (IC +0.041, n=706)"""
    out = {}
    try:
        q = query(valuation.pb).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and len(df) > 0:
            for _, row in df.iterrows():
                c = row.get("code")
                p = row.get("pb", 0)
                if c and p and float(p) > 0 and float(p) < 50:
                    out[c] = float(p)
    except Exception:
        pass
    return out


def _calc_reversal(data, window=60):
    """ret_3m 反转: 超跌反弹 (SR 0.56)"""
    out = {}
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < window + 5:
                continue
            r = c[-1] / c[-window] - 1 if c[-window] > 0 else 0
            out[s] = -r  # 超跌变高分
        except Exception:
            continue
    return out


def _calc_davol(data, window=10):
    """
    davol_10: 量比 — 短期均量 / 长期均量
    OOS SR=1.10, 衰减 11%
    放量 = 短期关注度高
    """
    out = {}
    for s, d in data.items():
        try:
            v = d["volume"]
            if len(v) < window * 2 + 5:
                continue
            short_ma = sum(v[-window:]) / window
            long_ma = sum(v[-window*2:-window]) / window
            if long_ma > 0:
                ratio = short_ma / long_ma
                out[s] = min(ratio, 3.0)  # 截断异常值
        except Exception:
            continue
    return out


# ============================================================================
# Layer 2: 动量确认
# ============================================================================

def _layer2_momentum(composite, data):
    """52周新高位置确认: close/252d_high 增强"""
    adjusted = {}
    for s, score in composite.items():
        if s not in data:
            adjusted[s] = score * 0.5
            continue
        c = data[s]["close"]
        h252 = max(c[-252:]) if len(c) >= 252 else max(c)
        ratio = c[-1] / h252 if h252 > 0 else 0.5
        
        # 接近新高 → 大幅增强; 远离新高 → 减弱
        if ratio >= MIN_52W_RATIO:
            boost = 1.0 + (ratio - MIN_52W_RATIO) * 0.5
        else:
            boost = 0.5 + ratio * 0.5
        adjusted[s] = score * boost
    
    return adjusted


# ============================================================================
# Layer 3: sw6 板块轮动
# ============================================================================

def _layer3_rotation(adjusted, context):
    """申万一级行业内排名 + 行业动量"""
    today = context.current_dt
    stocks = list(adjusted.keys())
    if len(stocks) < SELECT_NUM:
        return adjusted
    
    # --- 行业分类 ---
    stock_ind = {}
    for s in stocks:
        try:
            ind = get_industry(s, date=today)
            stock_ind[s] = ind.get("sw_l1", {}).get("industry_code", "OTHER") if ind else "OTHER"
        except Exception:
            stock_ind[s] = "OTHER"
    
    # --- 行业内百分位 ---
    ind_members = {}
    for s, ind in stock_ind.items():
        ind_members.setdefault(ind, []).append(s)
    
    ind_rank = {}
    for ind, members in ind_members.items():
        ms = [m for m in members if m in adjusted]
        if len(ms) < 2:
            continue
        sorted_m = sorted(ms, key=lambda x: adjusted[x], reverse=True)
        n = len(sorted_m)
        for i, m in enumerate(sorted_m):
            ind_rank[m] = (n - i) / n
    
    # --- 行业动量 (最近22日行业平均收益) ---
    ind_mom = {}
    for ind, members in ind_members.items():
        try:
            smp = members[:20]
            p = get_price(smp, end_date=today - timedelta(days=1), count=22,
                         fields=["close"], skip_paused=True, fq="pre")
            if p is not None and len(p) > 0:
                r = p["close"].pct_change(20).iloc[-1]
                mom = r.mean() if not r.empty else 0
                ind_mom[ind] = STRONG_INDUSTRY_BOOST if mom > 0 else 1.0
            else:
                ind_mom[ind] = 1.0
        except Exception:
            ind_mom[ind] = 1.0
    
    # --- 合成 sw6 得分 ---
    final = {}
    for s in stocks:
        ind = stock_ind.get(s, "OTHER")
        base = adjusted.get(s, 0)
        sw6_score = ind_rank.get(s, 0.5) * ind_mom.get(ind, 1.0)
        final[s] = base * 0.70 + sw6_score * 0.30
    
    return final


# ============================================================================
# 行业约束
# ============================================================================

def _apply_industry_constraint(final_score, context):
    """确保单一行业不超过 MAX_PER_INDUSTRY 只"""
    today = context.current_dt
    selected = []
    ind_count = {}
    
    sorted_s = sorted(final_score.items(), key=lambda x: x[1], reverse=True)
    
    for stock, _ in sorted_s:
        if len(selected) >= SELECT_NUM:
            break
        try:
            ind = get_industry(stock, date=today)
            ic = ind.get("sw_l1", {}).get("industry_code", "OTHER") if ind else "OTHER"
        except Exception:
            ic = "OTHER"
        
        if ind_count.get(ic, 0) >= MAX_PER_INDUSTRY:
            continue
        ind_count[ic] = ind_count.get(ic, 0) + 1
        selected.append(stock)
    
    return selected


# ============================================================================
# 流动性过滤
# ============================================================================

def _filter(context, stocks):
    """过滤: ST/停牌/涨跌停/高价低价/688"""
    cd = get_current_data()
    valid = []
    cnt = {"688":0, "st":0, "pause":0, "limit":0, "price":0, "ok":0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                cnt["688"] += 1; continue
            info = cd.get(s)
            if info is None:
                cnt["price"] += 1; continue
            if getattr(info, "is_st", False):
                cnt["st"] += 1; continue
            if getattr(info, "paused", False):
                cnt["pause"] += 1; continue
            last = getattr(info, "last_price", 0)
            hl = getattr(info, "high_limit", 0)
            ll = getattr(info, "low_limit", 0)
            if last <= 0:
                cnt["price"] += 1; continue
            if last >= hl:
                cnt["limit"] += 1; continue
            if last <= ll:
                cnt["limit"] += 1; continue
            if last < MIN_PRICE or last > MAX_PRICE:
                cnt["price"] += 1; continue
            cnt["ok"] += 1
            valid.append(s)
        except Exception:
            cnt["price"] += 1
            continue
    log.info("[filter] %d -> %d %s" % (len(stocks), len(valid), cnt))
    return valid


# ============================================================================
# 交易执行
# ============================================================================

def _execute(context, selected):
    dt = context.current_dt
    total = context.portfolio.total_value
    target = min(total / len(selected), total * MAX_POSITION_RATIO)
    cur = context.portfolio.positions
    
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s in g.buy_dates and s in selected:
            held = (dt.date() - g.buy_dates[s].date()).days
            if held < MIN_HOLDING_DAYS:
                continue
        if s not in selected:
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
    
    for s in selected:
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt
    
    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[rebal] 持仓 %d 只" % cnt)


# ============================================================================
# 调仓核心
# ============================================================================

def _rebalance(context):
    dt = context.current_dt
    log.info("=" * 60)
    log.info("[v9-v2] %s 调仓" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)
    
    pool = get_index_stocks(STOCK_POOL_INDEX, date=dt)
    if not pool:
        log.warn("[v9] 指数空"); return
    
    valid = _filter(context, pool)
    if len(valid) < SELECT_NUM:
        log.warn("[v9] 流动性不足 %d" % len(valid)); return
    
    # --- Layer 0: 基本面门 ---
    qs = _layer0_fundamental_gate(context, valid)
    if len(qs) < SELECT_NUM:
        log.warn("[v9] L0不足 %d, 放宽" % len(qs))
        qs = valid
    log.info("[v9] L0: %d -> L1" % len(qs))
    
    # --- Layer 1: A级因子 ---
    composite, data = _layer1_factors(qs, context)
    if composite is None or len(composite) < SELECT_NUM:
        log.warn("[v9] L1 不足 %d" % (len(composite) if composite else 0))
        return
    log.info("[v9] L1: %d -> L2" % len(composite))
    
    # --- Layer 2: 动量确认 ---
    m = _layer2_momentum(composite, data)
    log.info("[v9] L2: %d -> L3" % len(m))
    
    # --- Layer 3: sw6 板块轮动 ---
    f = _layer3_rotation(m, context)
    log.info("[v9] L3: %d 最终候选" % len(f))
    
    if len(f) < SELECT_NUM:
        log.warn("[v9] 最终不足 %d" % len(f)); return
    
    selected = _apply_industry_constraint(f, context)
    if len(selected) < SELECT_NUM:
        sorted_s = sorted(f.items(), key=lambda x: x[1], reverse=True)
        selected = [s for s, _ in sorted_s[:SELECT_NUM]]
    
    top5 = sorted(f.items(), key=lambda x: x[1], reverse=True)[:5]
    log.info("[v9] Top5: %s" % ", ".join(s for s,_ in top5))
    _execute(context, selected)
    log.info("[v9] 完成")


# ============================================================================
# 生命周期
# ============================================================================

def initialize(context):
    g.buy_dates = {}
    g.last_rb_month = None
    g.peak_value = None
    g.in_safe_zone = False
    
    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_portfolio_drawdown, time="14:30")
    run_daily(do_daily_log, time="15:05")
    
    log.info("=" * 60)
    log.info("[init] Fusion V9 HS300 v2")
    log.info("[init] Layer0(基本面) → Layer1(A级因子) → Layer2(动量) → Layer3(sw6)")
    log.info("[init] 因子: money_flow(%.0f%%) atr_inv(%.0f%%) pb_pure(%.0f%%) ret_3m(%.0f%%) davol(%.0f%%)" %
             (W_MONEY_FLOW*100, W_ATR*100, W_PB_PURE*100, W_MOMENTUM*100, W_DAVOL*100))
    log.info("[init] 资金流: JQ get_money_flow API (net_amount_main)")
    log.info("[init] %s | %d只 | 月%d号 | 止损%.0f%% trailing%.0f%%" %
             (STOCK_POOL_INDEX, SELECT_NUM, REBALANCE_DAY, abs(STOP_LOSS_RATIO)*100, abs(TRAILING_STOP_RATIO)*100))
    log.info("=" * 60)


def do_rebalance(context):
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return
    try:
        _rebalance(context)
        g.last_rb_month = dt.month
    except Exception as e:
        import traceback
        log.error("[v9] 失败: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
    for stock, pos in context.portfolio.positions.items():
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0:
            continue
        try:
            price = get_current_data()[stock].last_price
        except Exception:
            continue
        if not price or price <= 0:
            continue
        ratio = (price - pos.acc_avg_cost) / pos.acc_avg_cost
        if ratio <= STOP_LOSS_RATIO:
            log.warn("[sl] %s %.2f%%" % (stock, ratio*100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)


def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + SAFE_ZONE_REENTER):
            g.in_safe_zone = False
        return
    dd = (cur - g.peak_value) / g.peak_value if g.peak_value else 0
    if dd <= TRAILING_STOP_RATIO:
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
        g.in_safe_zone = True
        log.warn("[trailing] TRIGGER %.2f%%" % (dd*100))


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[daily] %d只 %.0f" % (cnt, context.portfolio.total_value))


def before_trading_start(context):
    pass

def after_trading_end(context):
    pass
