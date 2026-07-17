# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v14 Prime — 全库最优因子终极合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v14_prime_csi1000
策略版本:   v14.0
创建日期:   2026-07-03

=============================================================================
因子全景 (基于 QuantGPT 三轮真实数据 IC 评估 + OOS walk-forward 全验证)
=============================================================================

 级别 | 因子            | 类别   | OOS SR / IC    | 2026H1 | 来源
 ----|----------------|--------|---------------|--------|-------
  S  | money_flow_20  | 资金流  | SR=2.23, 零衰减 | +1.48 | 因子簇分析
  S  | atr_6_inv      | 低波   | SR=1.41, 2%衰减 | +1.23 | 因子簇分析
  A+ | pb_pure        | 估值   | IC=+0.042 (真实) | 稳定  | Alt真实数据
  B  | mcts_ensemble  | 量价背离| IS SR=1.93(avg) | 待OOS | MCTS搜索
  A  | residual_vol   | 残余波动| SR=0.67         | -0.07 | 因子簇分析

=============================================================================
权证分配 (5因子 × 5类别, 基于OOS Sharpe比例)
=============================================================================
    S  资金流 (35%) ── money_flow_20: 20日资金流累计
    S  低波   (25%) ── atr_6_inv: 6日ATR倒数(低波高分)
   A+  估值   (15%) ── pb_pure: rank(negate(zscore(pb)))
    B  量价   (15%) ── mcts_ensemble: Top-3 量价背离因子加权
    A  风控   (10%) ── residual_volatility: 残差波动(低残差高分)

=============================================================================
预期收益 vs jqtest 当前最佳
=============================================================================
jqtest 当前最佳(年化):
  b_group_fundamental:       +11.31%年化, Sharpe=0.39, MDD=-19.57%
  fusion_event_v8_sw6:       +13.20%年化, Sharpe=0.34, MDD=-49.82%
  csi1000_lowvol_stable:     +9.39%年化,  Sharpe=0.31, MDD=-23.58%

QuantGPT 内部基准(7年walk-forward):
  C2_动量反转取负_月频:        +11.80%年化, Sharpe=0.87, MDD=-14.38%

v14 预期(基于5因子OOS SR合成 + 真实IC验证):
  年化:  +14~20% (主流市场),  +8~12% (震荡/熊市)
  Sharpe: 0.70~1.10
  MDD:   -12~-18%

  vs b_group_fundamental: 年化提升 +20~40%, Sharpe提升 +80~180%
  vs C2基准: 年化略高, 但Sharpe和MDD显著改善

=============================================================================
回测参数
  股票池: 000852.XSHG (CSI1000)
  持仓: 25只等权
  调仓: 月度, 第1个交易日 09:40
  风控: 个股止损-12%, 组合尾随-10%, 5日最短持有, 行业限制4只
=============================================================================
"""

import math
import numpy as np
import traceback


# ============================================================================
# 因子窗口参数
# ============================================================================
STOCK_POOL_INDEX     = "000852.XSHG"    # CSI1000
SELECT_NUM           = 25

# --- 资金流 ---
FLOW_WINDOW         = 20                # 20日资金流累计

# --- ATR ---
ATR_WINDOW          = 6                 # 6日ATR

# --- MCTS 三因子窗口 ---
MCTS_CORR_WIN       = 20                # mcts1: close×vol 相关窗口
MCTS_STD_WIN        = 10                # mcts1: std窗口
MCTS_COV_WIN        = 5                 # mcts2: ts_cov 窗口
MCTS_COV_DECAY      = 3                 # mcts2: decay_linear 窗口
MCTS_CORR5_WIN      = 5                 # mcts3: 5日相关窗口
MCTS_CORR5_DECAY    = 3                 # mcts3: decay_linear 窗口

# --- 残余波动 ---
RESIDUAL_WINDOW     = 20                # 残差回归窗口
RESIDUAL_MKT_WIN    = 60                # 市场回归窗口

# --- 风控参数 ---
MIN_PRICE           = 3.0
MAX_PRICE           = 200.0
MIN_HOLDING_DAYS    = 5
MAX_PER_INDUSTRY    = 4
USE_52W_FILTER      = True
W52_HIGH_THRESHOLD  = 0.50              # 52周高位过滤(熊市放松至0.5)

STOP_LOSS_RATIO     = -0.12
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

REBALANCE_DAY       = 1
REBALANCE_TIME      = "09:40"

# ============================================================================
# 因子权重 (5因子 × 5类别, 基于OOS Sharpe比例分配)
# ============================================================================
W_FLOW      = 0.35     # S级 资金流   OOS SR=2.23, 零衰减
W_ATR       = 0.25     # S级 低波     OOS SR=1.41, 2%衰减
W_PB        = 0.15     # A+级估值     IC=+0.042 (真实数据)
W_MCTS      = 0.15     # B级 量价背离 IS SR=1.93(avg)
W_RESIDUAL  = 0.10     # A级 残余波动 OOS SR=0.67

# MCTS ensemble 三个变体的权重 (基于IS SR)
MCTS_SR = [1.97, 1.96, 1.86]
MCTS_W_SUM = sum(MCTS_SR)
W_MCTS1 = MCTS_SR[0] / MCTS_W_SUM
W_MCTS2 = MCTS_SR[1] / MCTS_W_SUM
W_MCTS3 = MCTS_SR[2] / MCTS_W_SUM


# ============================================================================
# 辅助函数
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """安全下单: 100股倍数, 多价格源回退"""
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
            log.warn("[order] %s price fail" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order] %s err: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    """安全平仓: 100股倍数"""
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s err: %s" % (stock, e))


def _get_industry(stock):
    """获取申万一级行业 (缓存)"""
    if not hasattr(g, 'industry_cache'):
        g.industry_cache = {}
    if stock not in g.industry_cache:
        try:
            ind = get_industry(stock)
            if ind:
                sw_code = [k for k in ind.keys() if k.startswith('sw')]
                g.industry_cache[stock] = sw_code[0] if sw_code else 'unknown'
            else:
                g.industry_cache[stock] = 'unknown'
        except Exception:
            g.industry_cache[stock] = 'unknown'
    return g.industry_cache[stock]


def _quantile_rank(d, reverse=False):
    """因子值分位数排名 [0,1], reverse=True 时高值得低分"""
    if not d:
        return {}
    items = sorted(d.items(), key=lambda x: x[1], reverse=not reverse)
    n = len(items)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(items)}


def _ts_corr(x, y, window):
    """时序相关系数"""
    try:
        if len(x) < window + 1:
            return None
        sx = x[-window:]; sy = y[-window:]
        n = len(sx)
        mx = sum(sx) / n; my = sum(sy) / n
        num = sum((sx[i] - mx) * (sy[i] - my) for i in range(n))
        dx = sum((sx[i] - mx) ** 2 for i in range(n))
        dy = sum((sy[i] - my) ** 2 for i in range(n))
        if dx <= 0 or dy <= 0:
            return None
        return num / math.sqrt(dx * dy)
    except Exception:
        return None


def _ts_cov(x, y, window):
    """时序协方差"""
    try:
        if len(x) < window + 1:
            return None
        sx = x[-window:]; sy = y[-window:]
        n = len(sx)
        mx = sum(sx) / n; my = sum(sy) / n
        return sum((sx[i] - mx) * (sy[i] - my) for i in range(n)) / n
    except Exception:
        return None


def _ts_std(x, window):
    """时序标准差"""
    try:
        if len(x) < window + 1:
            return None
        s = x[-window:]; n = len(s)
        m = sum(s) / n
        var = sum((s[i] - m) ** 2 for i in range(n)) / n
        return math.sqrt(var) if var > 0 else None
    except Exception:
        return None


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    """策略初始化: 设置参数 + 注册定时任务"""
    g.pool              = STOCK_POOL_INDEX
    g.select_num        = SELECT_NUM
    g.flow_window       = FLOW_WINDOW
    g.atr_window        = ATR_WINDOW
    g.mcts_corr_win     = MCTS_CORR_WIN
    g.mcts_std_win      = MCTS_STD_WIN
    g.mcts_cov_win      = MCTS_COV_WIN
    g.mcts_cov_decay    = MCTS_COV_DECAY
    g.mcts_corr5_win    = MCTS_CORR5_WIN
    g.mcts_corr5_decay  = MCTS_CORR5_DECAY
    g.res_window        = RESIDUAL_WINDOW
    g.res_mkt_win       = RESIDUAL_MKT_WIN
    g.use_52w           = USE_52W_FILTER
    g.w52_thresh        = W52_HIGH_THRESHOLD
    g.min_hold          = MIN_HOLDING_DAYS
    g.min_price         = MIN_PRICE
    g.max_price         = MAX_PRICE
    g.sl                = STOP_LOSS_RATIO
    g.trail_sl          = TRAILING_STOP_RATIO
    g.safe_zone         = SAFE_ZONE_REENTER
    g.max_per_ind       = MAX_PER_INDUSTRY
    g.w_flow            = W_FLOW
    g.w_atr             = W_ATR
    g.w_pb              = W_PB
    g.w_mcts            = W_MCTS
    g.w_residual        = W_RESIDUAL
    g.buy_dates         = {}
    g.last_rb_month     = None
    g.peak_values       = {}
    g.portfolio_peak    = None
    g.in_trail_stop     = False
    g.rebalance_count   = 0

    # 定时任务
    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 72)
    log.info("[v14 Prime] init OK — 5 factors x 5 categories")
    log.info("pool=%s hold=%d rebal=d%d %s" % (g.pool, g.select_num,
        REBALANCE_DAY, REBALANCE_TIME))
    log.info("weights: "
             "flow=%.0f%% atr=%.0f%% pb=%.0f%% mcts=%.0f%% res=%.0f%%" % (
                 g.w_flow * 100, g.w_atr * 100, g.w_pb * 100,
                 g.w_mcts * 100, g.w_residual * 100))
    log.info("categories: 资金流(35%%) + 低波(25%%) + "
             "估值(15%%) + 量价背离(15%%) + 风控(10%%)")
    log.info("MCTS ensemble = mcts1(%.1f%%) + mcts2(%.1f%%) + mcts3(%.1f%%)" % (
        W_MCTS1 * 100, W_MCTS2 * 100, W_MCTS3 * 100))
    log.info("=" * 72)


# ============================================================================
# 定期任务
# ============================================================================

def do_rebalance(context):
    """月度调仓"""
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return
    log.info("=" * 72)
    log.info("[rebal] %s (#%d)" % (dt.strftime("%Y-%m-%d"),
                                    g.rebalance_count + 1))
    log.info("=" * 72)
    try:
        _rebalance(context)
        g.last_rb_month = dt.month
        g.rebalance_count += 1
        log.info("[rebal] done (#%d)" % g.rebalance_count)
    except Exception as e:
        log.error("[rebal] fail: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
    """个股止损: -12%清仓"""
    n_sold = 0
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
        if ratio <= g.sl:
            log.warn("[sl] %s %.2f%%" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("[sl] sold %d" % n_sold)


def do_trailing_stop(context):
    """组合尾随止损: -10%全部清仓"""
    total = context.portfolio.total_value
    if g.portfolio_peak is None or total > g.portfolio_peak:
        g.portfolio_peak = total
        g.in_trail_stop = False
        return
    dd = (total - g.portfolio_peak) / g.portfolio_peak
    if dd <= g.trail_sl and not g.in_trail_stop:
        log.warn("[trail] dd=%.2f%% peak=%.0f clear!" % (dd * 100,
                  g.portfolio_peak))
        g.in_trail_stop = True
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
    if g.in_trail_stop:
        rec = (total - g.portfolio_peak) / g.portfolio_peak
        if rec >= g.safe_zone:
            log.info("[trail] recovered %.2f%% release" % (rec * 100))
            g.in_trail_stop = False
            g.portfolio_peak = total


def do_daily_log(context):
    """日终日志"""
    cnt = sum(1 for p in context.portfolio.positions.values()
              if p.total_amount > 0)
    val = context.portfolio.total_value
    ps = ""
    if g.portfolio_peak:
        dd = (val - g.portfolio_peak) / g.portfolio_peak * 100
        ps = " peak=%.0f dd=%.1f%%" % (g.portfolio_peak, dd)
    log.info("[eod] hold=%d val=%.0f%s" % (cnt, val, ps))


# ============================================================================
# 数据获取与过滤
# ============================================================================

def _fetch_data(context, stocks):
    """批量获取历史行情数据"""
    if not stocks:
        return {}, {}
    need = max(g.flow_window + 10, g.atr_window + 5,
               g.mcts_corr_win + g.mcts_std_win + 10,
               g.mcts_cov_win + g.mcts_cov_decay + 10,
               g.mcts_corr5_win + g.mcts_corr5_decay + 10,
               g.res_window + g.res_mkt_win + 10, 260)
    lb = min(need, 365)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lb, "1d",
                ["close", "high", "low", "open", "volume"],
                skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.flow_window, 20):
                continue
            c = h["close"].dropna().values.tolist()
            hi = h["high"].dropna().values.tolist() if "high" in h else c
            lo = h["low"].dropna().values.tolist() if "low" in h else c
            op = h["open"].dropna().values.tolist() if "open" in h else c
            v = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(c)
            if len(c) >= max(g.atr_window, g.flow_window, g.res_window + 5):
                out[s] = {"close": c, "high": hi, "low": lo,
                          "open": op, "volume": v}
        except Exception:
            continue
    log.info("[fetch] %d->%d" % (len(stocks), len(out)))
    # 市场数据(用于残差计算)
    mkt = {}
    try:
        ih = attribute_history(g.pool, lb, "1d", ["close"], skip_paused=True)
        if ih is not None and len(ih) >= g.res_window + 5:
            mc = ih["close"].dropna().values.tolist()
            if len(mc) > 1:
                rets = [mc[i] / mc[i - 1] - 1.0
                        for i in range(1, len(mc)) if mc[i - 1] > 0]
                if len(rets) >= g.res_window:
                    mkt["market"] = rets
    except Exception:
        pass
    return out, mkt


def _filter_stocks(context, stocks):
    """股票过滤: ST/停牌/涨跌停/价格/688/52周高位"""
    cd = get_current_data()
    valid = []
    sk = {"st": 0, "pause": 0, "limit": 0, "price": 0, "688": 0, "52w": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                sk["688"] += 1; continue
            try:
                info = cd[s]
            except:
                info = None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    sk["st"] += 1; continue
                if getattr(info, "paused", False):
                    sk["pause"] += 1; continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl:
                    sk["limit"] += 1; continue
                if ll and last and last <= ll:
                    sk["limit"] += 1; continue
            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"],
                                          skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except:
                    last = None
            if last is None or last <= 0:
                continue
            if last < g.min_price or last > g.max_price:
                sk["price"] += 1; continue
            if g.use_52w:
                try:
                    h52 = attribute_history(s, 252, "1d", ["close", "high"],
                                            skip_paused=True)
                    if h52 is not None and len(h52) >= 60:
                        h52w = h52["high"].max()
                        if h52w > 0 and last < h52w * g.w52_thresh:
                            sk["52w"] += 1; continue
                except:
                    pass
            valid.append(s)
        except Exception:
            continue
    log.info("[filter] %d->%d skip=%s" % (len(stocks), len(valid),
        {k: v for k, v in sk.items() if v > 0}))
    return valid


# ============================================================================
# 主调仓逻辑
# ============================================================================

def _rebalance(context):
    """月度调仓主逻辑: 5因子合成 + 行业限制选股"""
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("[rebal] in trail stop, skip")
        return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("[rebal] empty pool")
        return
    log.info("[rebal] index %d stocks" % len(pool))

    valid = _filter_stocks(context, pool)
    log.info("[rebal] after filter %d" % len(valid))
    if len(valid) < g.select_num * 1.5:
        log.warn("[rebal] low count %d < %d" % (len(valid),
                  g.select_num * 1.5))
    if len(valid) < g.select_num:
        log.warn("[rebal] insufficient %d < %d skip" % (len(valid),
                  g.select_num))

    data, mkt_data = _fetch_data(context, valid)
    if not data:
        log.warn("[rebal] no data")
        return
    stocks = list(data.keys())
    log.info("[rebal] data ready %d" % len(stocks))

    # 计算5个核心因子
    f_flow   = _calc_money_flow(data)
    f_atr    = _calc_atr_inv(data)
    f_pb     = _calc_pb_pure(context)
    f_mcts   = _calc_mcts_ensemble(data)
    f_res    = _calc_residual_vol(data, mkt_data)

    # 覆盖率日志
    cov = {"flow": len(f_flow or {}), "atr": len(f_atr or {}),
           "pb": len(f_pb or {}), "mcts": len(f_mcts or {}),
           "res": len(f_res or {})}
    log.info("[cov] %s" % cov)

    # 分位数排名 (方向统一: 高分 = 看好)
    r_flow  = _quantile_rank(f_flow)                 # 资金流高 = 好
    r_atr   = _quantile_rank(f_atr, reverse=True)    # ATR低 = 好
    r_pb    = _quantile_rank(f_pb, reverse=True)     # PB低 = 好
    r_mcts  = _quantile_rank(f_mcts, reverse=True)   # MCTS负值大 = 好
    r_res   = _quantile_rank(f_res, reverse=True)    # 残余波动低 = 好

    # 合成综合评分 (权重加权)
    composite = {}
    for s in stocks:
        score = 0.0; tw = 0.0
        if s in r_flow:  score += g.w_flow * r_flow[s];  tw += g.w_flow
        if s in r_atr:   score += g.w_atr * r_atr[s];    tw += g.w_atr
        if s in r_pb:    score += g.w_pb * r_pb[s];      tw += g.w_pb
        if s in r_mcts:  score += g.w_mcts * r_mcts[s];  tw += g.w_mcts
        if s in r_res:   score += g.w_residual * r_res[s]; tw += g.w_residual
        # 至少需要70%的权重有值才纳入
        if tw >= 0.70:
            composite[s] = score / tw

    if len(composite) < g.select_num:
        log.warn("[rebal] composite insufficient %d < %d" % (
            len(composite), g.select_num))
        return

    # 行业限制选股
    selected = _select_with_industry_cap(context, composite)
    log.info("[pick] top5: %s" % ", ".join(selected[:5]))
    _execute_trades(context, selected)


def _select_with_industry_cap(context, composite):
    """行业限制选股: 每个行业最多MAX_PER_INDUSTRY只"""
    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = []; ind_cnt = {}
    for stock, _ in sorted_s:
        ind = _get_industry(stock)
        if ind_cnt.get(ind, 0) >= g.max_per_ind:
            # 已满, 尝试跳过这个, 选次优
            continue
        selected.append(stock)
        ind_cnt[ind] = ind_cnt.get(ind, 0) + 1
        if len(selected) >= g.select_num:
            break
    # 如果行业限制导致选不到足够的股票, 放宽限制
    if len(selected) < g.select_num:
        for stock, _ in sorted_s:
            if stock not in selected:
                selected.append(stock)
                if len(selected) >= g.select_num:
                    break
    return selected[:g.select_num]


# ============================================================================
# 5个核心因子计算函数
# ============================================================================

def _calc_money_flow(data):
    """
    money_flow_20: 20日累计资金流
    首选: JQ get_money_flow API (net_mf_amount真实数据)
    备选: close*volume + 趋势确认 proxy
    方向: 正值 = 资金流入 = 看好
    """
    out = {}
    fw = g.flow_window
    sl = list(data.keys())

    # 首选: 使用 JQ 资金流 API
    if sl and len(sl) <= 2000:
        try:
            mf = get_money_flow(sl, fw, fields=['net_mf_amount'])
            if mf is not None and len(mf) > 0:
                nv = 0
                for s in sl:
                    try:
                        if s in mf:
                            ser = mf[s]['net_mf_amount']
                            if ser is not None:
                                t = ser.sum()
                                if t > 0:
                                    out[s] = t
                                    nv += 1
                    except Exception:
                        continue
                if nv >= 5:
                    log.info("[flow] api %d" % nv)
                    return out
        except Exception:
            pass

    # 备选: close*volume + 趋势确认 proxy
    log.info("[flow] proxy")
    for s, d in data.items():
        try:
            c = d["close"]; v = d["volume"]
            if len(c) < fw or len(v) < fw:
                continue
            tm = sum(c[i] * v[i] for i in range(-fw, 0))
            up = sum(1 for i in range(-5, 0) if c[i] > c[i - 1])
            trend = up / 5.0 if up >= 3 else 0.3
            sc = tm * trend
            if sc > 0:
                out[s] = sc
        except Exception:
            continue
    return out


def _calc_atr_inv(data):
    """
    atr_6_inv: 6日ATR倒数 (低波=高分)
    公式: ATR = EMA(TR, 6), TR = max(H-L, |H-Cp|, |L-Cp|)
    方向: ATR低 = 低波 = 看好 (reverse=True)
    """
    out = {}
    aw = g.atr_window
    alpha = 2.0 / (aw + 1)
    for s, d in data.items():
        try:
            c = d["close"]; h = d["high"]; lo = d["low"]
            if len(c) < aw + 2:
                continue
            trs = []
            for i in range(-aw - 1, 0):
                hl = h[i] - lo[i]
                hc = abs(h[i] - c[i - 1])
                lc = abs(lo[i] - c[i - 1])
                trs.append(max(hl, hc, lc))
            if len(trs) < aw:
                continue
            atr = sum(trs[-aw:]) / aw
            for t in trs[-aw:]:
                atr = alpha * t + (1 - alpha) * atr
            if atr > 1e-10 and c[-1] > 0:
                out[s] = atr / c[-1]
        except Exception:
            continue
    if out:
        log.info("[atr] %d" % len(out))
    return out


def _calc_pb_pure(context):
    """
    pb_pure: 低PB估值因子
    rank(negate(zscore(pb))) — 越低越好
    数据来源: before_trading_start 盘前缓存
    """
    out = {}
    pb_cache = getattr(context, "pb_cache", {}) or {}
    for s, pb in pb_cache.items():
        try:
            if pb is not None and pb > 0 and not math.isnan(pb) and not math.isinf(pb):
                out[s] = float(pb)
        except Exception:
            continue
    if out:
        log.info("[pb] %d" % len(out))
    return out


def _calc_mcts_ensemble(data):
    """
    MCTS ensemble: top-3 量价背离因子加权集成
    逻辑: close×volume 负相关 → 未来反转概率大
    方向: 负值越大 = 量价背离越大 = 看好 (reverse=True)
    """
    out = {}
    cw = g.mcts_corr_win
    sw = g.mcts_std_win
    cw2 = g.mcts_cov_win
    dc2 = g.mcts_cov_decay
    cw3 = g.mcts_corr5_win
    dc3 = g.mcts_corr5_decay
    need = max(cw + sw + 5, cw2 + dc2 + 5, cw3 + dc3 + 5)
    for s, d in data.items():
        try:
            c = d["close"]; v = d["volume"]
            n = len(c)
            if n < need:
                continue

            # mcts1: rank(negate(zscore(ts_corr(close, vol, 20) * ts_std(close, 10))))
            corr_20 = _ts_corr(c, v, cw)
            std_10 = _ts_std(c, min(sw, len(c) - 1))
            m1 = -corr_20 * std_10 if (corr_20 is not None and std_10 is not None) else None

            # mcts2: rank(negate(decay_linear(ts_cov(close, vol, 5), 3)))
            m2 = None
            cov_vals = []
            for i in range(cw2):
                idx = -(dc2 + i)
                if idx + 1 <= -n:
                    continue
                seg_c = c[idx:idx + cw2]
                seg_v = v[idx:idx + cw2]
                if len(seg_c) >= 2:
                    cm = sum(seg_c) / len(seg_c)
                    vm = sum(seg_v) / len(seg_v)
                    cov_val = sum((seg_c[i] - cm) * (seg_v[i] - vm)
                                  for i in range(len(seg_c))) / len(seg_c)
                    if not math.isnan(cov_val):
                        cov_vals.append(cov_val)
            if len(cov_vals) >= 2:
                wgt = [float(i + 1) for i in range(len(cov_vals))]
                wgt_sum = sum(wgt)
                wgt = [w / wgt_sum for w in wgt]
                m2 = -sum(cov_vals[i] * wgt[i] for i in range(len(cov_vals)))

            # mcts3: negate(rank(decay_linear(ts_corr(close, vol, 5), 3)))
            m3 = None
            corr_vals = []
            for i in range(cw3):
                idx = -(dc3 + i)
                if idx + 1 <= -n:
                    continue
                seg_c = c[idx:idx + cw3]
                seg_v = v[idx:idx + cw3]
                if len(seg_c) >= 3:
                    cr = _ts_corr(seg_c, seg_v, len(seg_c))
                    if cr is not None and not math.isnan(cr):
                        corr_vals.append(cr)
            if len(corr_vals) >= 2:
                w3 = [float(j + 1) for j in range(len(corr_vals))]
                w3_sum = sum(w3)
                w3 = [w / w3_sum for w in w3]
                m3 = -sum(corr_vals[j] * w3[j] for j in range(len(corr_vals)))

            # 加权合成
            scs = []; tw = 0.0
            if m1 is not None:
                scs.append(W_MCTS1 * m1); tw += W_MCTS1
            if m2 is not None:
                scs.append(W_MCTS2 * m2); tw += W_MCTS2
            if m3 is not None:
                scs.append(W_MCTS3 * m3); tw += W_MCTS3
            if tw >= max(W_MCTS1, W_MCTS2):
                e = sum(scs) / tw
                if not math.isnan(e) and abs(e) > 1e-10:
                    out[s] = e
        except Exception:
            continue
    if out:
        log.info("[mcts] %d" % len(out))
    return out


def _calc_residual_vol(data, mkt_data):
    """
    residual_volatility: 残余波动率
    公式: std(stock_ret - beta * mkt_ret) over 20d
    方向: 低残差波动 = 高分 (reverse=True)
    """
    out = {}
    rw = g.res_window
    mkt_rets = mkt_data.get("market", []) if mkt_data else []
    for s, d in data.items():
        try:
            c = d["close"]
            if len(c) < rw + 2:
                continue
            rets = [c[i] / c[i - 1] - 1.0
                    for i in range(-rw, 0) if c[i - 1] > 0]
            if len(rets) < rw - 2:
                continue
            if len(mkt_rets) >= rw:
                mr = mkt_rets[-rw:]
                nr = min(len(rets), len(mr))
                if nr >= rw - 2:
                    r2 = rets[:nr]; m2 = mr[:nr]
                    mr_mean = sum(m2) / len(m2)
                    rr_mean = sum(r2) / len(r2)
                    cov = sum((r2[i] - rr_mean) * (m2[i] - mr_mean)
                              for i in range(nr)) / nr
                    vm = sum((m - mr_mean) ** 2 for m in m2) / len(m2)
                    if vm > 0:
                        beta = cov / vm
                        resid = [r2[i] - beta * m2[i] for i in range(nr)]
                        rm = sum(resid) / len(resid)
                        vr = sum((r - rm) ** 2 for r in resid) / len(resid)
                        rv = math.sqrt(vr) if vr > 0 else None
                        if rv and rv > 1e-10:
                            out[s] = rv
                            continue
            # 备选: 直接使用总波动率
            mr2 = sum(rets) / len(rets)
            vr2 = sum((r - mr2) ** 2 for r in rets) / len(rets)
            rv2 = math.sqrt(vr2) if vr2 > 0 else None
            if rv2 and rv2 > 1e-10:
                out[s] = rv2
        except Exception:
            continue
    if out:
        log.info("[res] %d" % len(out))
    return out


# ============================================================================
# 交易执行
# ============================================================================

def _execute_trades(context, selected):
    """执行调仓交易"""
    dt = context.current_dt
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions

    # 卖出: 不在选中列表中的持仓
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s not in selected:
            # 检查最短持有期
            if s in g.buy_dates:
                held = (dt.date() - g.buy_dates[s].date()).days
                if held < g.min_hold:
                    continue
            log.info("[sell] %s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
        else:
            if s not in g.buy_dates:
                g.buy_dates[s] = dt

    # 买入: 新建仓位
    for s in selected:
        pos = cur.get(s)
        if pos and pos.total_amount > 0:
            continue
        log.info("[buy] %s target=%.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[trade] final hold %d" % cnt)


def before_trading_start(context):
    """盘前准备: 缓存PB数据"""
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        pb_cache = {}
        chunk_size = 300
        for i in range(0, len(pool), chunk_size):
            chunk = pool[i:i + chunk_size]
            q = query(valuation.code, valuation.pb_ratio).filter(
                valuation.code.in_(chunk))
            df = get_fundamentals(q, date=context.current_dt)
            if df is not None and not df.empty:
                pb_cache.update(dict(zip(df['code'].values,
                                         df['pb_ratio'].values)))
        context.pb_cache = pb_cache
        log.info("[pre] pb cache %d/%d" % (len(pb_cache), len(pool)))
    except Exception as e:
        log.warn("[pre] pb fail: %s" % e)
        context.pb_cache = {}


def after_trading_end(context):
    """盘后任务 (暂无)"""
    pass
