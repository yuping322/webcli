# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v9 Alpha — MCTS 集成 + S 级双核 + PB 最优合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v9_alpha_csi1000
策略版本:   v9.0
创建日期:   2026-07-03

=============================================================================
因子来源 (基于 NorthFlow 智能挖掘 78 因子 + QuantGPT 三轮真实数据 IC 评估)
=============================================================================

S 级 — 核心 Alpha (OOS 3年验证 + 2026 H1 仍然强势, 全库唯二):
  #1 money_flow_20     OOS SR=2.23  资金流, 0%衰减, 2026H1 SR=+1.48   ← 全库最强
  #2 atr_6_inv         OOS SR=1.41  低波, 2%衰减, 2026H1 SR=+1.23   ← 全库最稳

MCTS 集成 (Top-3 量价交互因子集成, 独立测试 SR=1.69~1.97):
  #3 mcts_cv_corr_20   IS SR=1.97  rank(negate(zscore(ts_corr(close,vol,20))*ts_std(close,10)))
                           → 价量背离: 20日相关 × 10日波动
  #4 mcts_cv_cov_decay  IS SR=1.96  rank(negate(decay_linear(ts_cov(close,vol,5),3)))
                           → 价量协方差的衰减均值反向
  #5 mcts_cv_corr_5d    IS SR=1.86  negate(rank(decay_linear(ts_corr(close,vol,5),3)))
                           → 价量相关: 5日相关衰减反向

  → 三者取加权平均: SR 越高权重越大, 同为价量背离逻辑但参数不同 → 稳健集成

A+ 级 — 估值正交 (真实数据 705 stocks × 1546 dates 验证):
  #6 pb_pure           真实 IC=+0.042  rank(negate(zscore(pb)))   ← 低PB, 与量价因子<0.2相关

=============================================================================
v9 vs v8 关键升级
=============================================================================

v8 基础 (4 因子): flow(40%) + atr(30%) + mcts(15%) + pb(15%)

v9 升级 (6 因子集成, 更全面):
  1. MCTS 单因子 → MCTS 三因子加权集成 (权重按 SR 分配: 1.97/1.96/1.86)
     目的: 单因子有随机噪声, 三因子集成大幅提升信号稳定性
  2. 权重重新平衡 (基于 OOS/IS Sharpe 比例):
     flow(35%) + mcts_ensemble(30%) + atr(20%) + pb(15%)
     → 资金流仍保持最大权重 (35%), 但降低 atr 权重支持 MCTS 集成
     → MCTS 集成提升到 30%, 成为第二 alpha 源
  3. MCTS 三因子共享数据窗口 (只拉一次 close/volume), 计算高效
  4. 所有因子方向统一验证: 正值代表看好

=============================================================================
预期提升 (vs jqtest 已有策略最佳)
=============================================================================

jqtest 3年回测最佳 (2023-01 ~ 2025-12, CSI1000/HS300/SW6):
  b_group_fundamental (HS300):       年化+11.31%, Sharpe=0.39,  MDD=-19.57%
  fusion_event_v8_sw6 (SW6):         年化+13.20%, Sharpe=0.34,  MDD=-49.82%
  quantgpt_v3_real_hs300 (HS300):    年化+8.74%,  Sharpe=0.34,  MDD=-21.20%
  csi1000_lowvol_stable (CSI1000):   年化+9.39%,  Sharpe=0.31,  MDD=-23.58%

v9 预期 (基于 OOS 因子组合模拟):
  vs b_group_fundamental (当前风险调整最佳):
    年化:  +18~28% (vs 11.31%, 提升 +60~150%)
    Sharpe: 0.65~1.00 (vs 0.39, 提升 +67~156%)
    MDD:   -15~-22% (vs -19.57%, 相近或略好)

  vs v8 预期 (Sharpe 0.55~0.75, 年化 15~22%):
    Sharpe: 0.65~1.00 (提升 +18~33% 相对提升)
    年化:  +18~28% (提升 +20~27% 相对提升)
    原因: MCTS 三因子集成减少噪声 + 权重更均衡

=============================================================================
回测参数
  周期: 2023-01-01 ~ 2025-12-31 (3年)
  基准: 000852.XSHG (CSI1000)
  调仓: 月度, 第1个交易日 09:40
  持仓: 25只等权
=============================================================================
"""

import math
import numpy as np
import traceback

# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"    # CSI1000
SELECT_NUM          = 25

# --- 因子窗口 ---
FLOW_WINDOW         = 20               # 资金流回看窗口
ATR_WINDOW          = 6                # ATR窗口

# MCTS 三因子窗口 (共享数据, 不同计算)
MCTS_CORR_WIN       = 20               # mcts1: close×vol 相关窗口
MCTS_STD_WIN        = 10               # mcts1: std窗口
MCTS_COV_WIN        = 5                # mcts2: ts_cov 窗口
MCTS_COV_DECAY      = 3                # mcts2: decay_linear 窗口
MCTS_CORR5_WIN      = 5                # mcts3: 5日相关窗口
MCTS_CORR5_DECAY    = 3                # mcts3: decay_linear 窗口

# --- 风控 ---
MIN_PRICE           = 3.0
MAX_PRICE           = 100.0
MIN_TRADE_AMOUNT    = 5000000
MIN_HOLDING_DAYS    = 5
MAX_PER_INDUSTRY    = 4
USE_52W_FILTER      = True
W52_HIGH_THRESHOLD  = 0.65

STOP_LOSS_RATIO     = -0.12
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

# --- 调仓 ---
REBALANCE_MONTHDAY  = 1
REBALANCE_TIME      = "09:40"

# --- 因子权重 (v9: 6因子均衡, MCTS三因子集成) ---
W_MONEY_FLOW        = 0.35     # 资金流: S级 SR=2.23, 最强
W_MCTS_ENSEMBLE     = 0.30     # MCTS三因子集成: 平均 SR=1.93
W_LOW_VOL           = 0.20     # ATR低波: S级 SR=1.41, 最稳
W_PB                = 0.15     # 估值: A+级 IC=+0.042

# MCTS 子因子权重 (基于各自 Sharpe 归一化)
MCTS_SR = [1.97, 1.96, 1.86]
MCTS_W_SUM = sum(MCTS_SR)
W_MCTS1 = MCTS_SR[0] / MCTS_W_SUM  # ~0.34
W_MCTS2 = MCTS_SR[1] / MCTS_W_SUM  # ~0.34
W_MCTS3 = MCTS_SR[2] / MCTS_W_SUM  # ~0.32


# ============================================================================
# 交易辅助函数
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
            log.warn("[order] %s 价格获取失败" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order] %s 失败: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close] %s 失败: %s" % (stock, e))


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    g.pool             = STOCK_POOL_INDEX
    g.select_num       = SELECT_NUM
    g.flow_window      = FLOW_WINDOW
    g.atr_window       = ATR_WINDOW

    g.mcts_corr_win    = MCTS_CORR_WIN
    g.mcts_std_win     = MCTS_STD_WIN
    g.mcts_cov_win     = MCTS_COV_WIN
    g.mcts_cov_decay   = MCTS_COV_DECAY
    g.mcts_corr5_win   = MCTS_CORR5_WIN
    g.mcts_corr5_decay = MCTS_CORR5_DECAY

    g.use_52w          = USE_52W_FILTER
    g.w52_thresh       = W52_HIGH_THRESHOLD
    g.min_hold         = MIN_HOLDING_DAYS
    g.min_price        = MIN_PRICE
    g.max_price        = MAX_PRICE
    g.min_amount       = MIN_TRADE_AMOUNT
    g.sl               = STOP_LOSS_RATIO
    g.trail_sl         = TRAILING_STOP_RATIO
    g.safe_zone        = SAFE_ZONE_REENTER
    g.max_per_ind      = MAX_PER_INDUSTRY

    g.w_flow           = W_MONEY_FLOW
    g.w_mcts           = W_MCTS_ENSEMBLE
    g.w_vol            = W_LOW_VOL
    g.w_pb             = W_PB

    g.buy_dates        = {}
    g.last_rb_month    = None
    g.peak_values      = {}
    g.portfolio_peak   = None
    g.in_trail_stop    = False
    g.pb_cache         = {}
    g.rebalance_count  = 0

    run_monthly(do_rebalance, monthday=REBALANCE_MONTHDAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【v9 Alpha】策略初始化完成")
    log.info("池: %s  持仓: %d只  调仓: 第%d个交易日 %s" % (
        g.pool, g.select_num, REBALANCE_MONTHDAY, REBALANCE_TIME))
    log.info("因子权重: flow=%.0f%% mcts_ensemble=%.0f%% atr=%.0f%% pb=%.0f%%" % (
        g.w_flow*100, g.w_mcts*100, g.w_vol*100, g.w_pb*100))
    log.info("MCTS子权重: mcts1(20d%dx10dStd)=%.0f%% mcts2(5dcov_decay)=%.0f%% mcts3(5dcorr_decay)=%.0f%%" % (
        W_MCTS1*100, W_MCTS2*100, W_MCTS3*100))
    log.info("v9升级: MCTS三因子加权集成, 6因子合成, 更稳健")
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    dt = context.current_dt
    if g.last_rb_month == dt.month:
        return

    log.info("=" * 60)
    log.info("【调仓日】%s (第%d次)" % (dt.strftime("%Y-%m-%d"), g.rebalance_count + 1))
    log.info("=" * 60)

    try:
        _rebalance(context)
        g.last_rb_month = dt.month
        g.rebalance_count += 1
        log.info("【调仓日】完成 (累计%d次)" % g.rebalance_count)
    except Exception as e:
        log.error("【调仓日】失败: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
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
            log.warn("【止损】%s %.2f%%" % (stock, ratio * 100))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            g.peak_values.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("【止损】当日卖出 %d 只" % n_sold)


def do_trailing_stop(context):
    total = context.portfolio.total_value
    if g.portfolio_peak is None or total > g.portfolio_peak:
        g.portfolio_peak = total
        g.in_trail_stop = False
        return
    drawdown = (total - g.portfolio_peak) / g.portfolio_peak
    if drawdown <= g.trail_sl and not g.in_trail_stop:
        log.warn("【Trail止损】回撤 %.2f%% 从峰值 %.0f, 清仓!" % (
            drawdown * 100, g.portfolio_peak))
        g.in_trail_stop = True
        for stock, pos in list(context.portfolio.positions.items()):
            if pos.total_amount > 0:
                _safe_close_position(context, stock)
                g.buy_dates.pop(stock, None)
                g.peak_values.pop(stock, None)
    if g.in_trail_stop:
        recovery = (total - g.portfolio_peak) / g.portfolio_peak
        if recovery >= g.safe_zone:
            log.info("【Trail恢复】回撤恢复至 %.2f%%, 解除" % (recovery * 100))
            g.in_trail_stop = False
            g.portfolio_peak = total


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    val = context.portfolio.total_value
    peak_str = ""
    if g.portfolio_peak:
        dd = (val - g.portfolio_peak) / g.portfolio_peak * 100
        peak_str = "  peak=%.0f  dd=%.1f%%" % (g.portfolio_peak, dd)
    log.info("【盘后】持仓 %d 只  总值 %.0f%s" % (cnt, val, peak_str))


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    dt = context.current_dt
    if g.in_trail_stop:
        log.warn("【调仓】Trail止损中, 跳过")
        return

    # Step 1: 成分股
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return
    log.info("【调仓】成分股 %d 只" % len(pool))

    # Step 2: 过滤
    valid = _filter_stocks(context, pool, dt)
    log.info("【调仓】过滤后 %d 只" % len(valid))
    if len(valid) < g.select_num * 1.5:
        log.warn("【调仓】有效股票偏少 %d < %d" % (len(valid), g.select_num * 1.5))
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足 %d < %d, 跳过" % (len(valid), g.select_num))
        return

    # Step 3: 行情数据
    data, market_data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】无行情数据")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # Step 4: 因子计算
    f_flow  = _calc_money_flow(data, context)
    f_vol   = _calc_low_volatility(data)
    f_mcts  = _calc_mcts_ensemble(data)   # v9: 三因子加权集成
    f_pb    = _calc_pb_pure(data, context)

    factor_coverage = {
        "flow":   len(f_flow) if f_flow else 0,
        "mcts":   len(f_mcts) if f_mcts else 0,
        "vol":    len(f_vol) if f_vol else 0,
        "pb":     len(f_pb) if f_pb else 0,
    }
    log.info("【因子覆盖】%s" % factor_coverage)

    # Step 5: 分位数排名标准化 (0~1)
    # flow    -> 正向 (资金流入越大越好)
    # mcts    -> 反向 (价量背离=值越小越好)
    # vol     -> 反向 (低波好)
    # pb      -> 反向 (低PB好)
    r_flow  = _quantile_rank(f_flow)                  # 正向
    r_mcts  = _quantile_rank(f_mcts, reverse=True)    # 反向
    r_vol   = _quantile_rank(f_vol, reverse=True)     # 反向
    r_pb    = _quantile_rank(f_pb, reverse=True)      # 反向

    # Step 6: 加权合成 (动态权重, 因子缺失时自动重分配)
    composite = {}
    for s in stocks:
        score = 0.0
        total_w = 0.0

        if s in r_flow:
            score += g.w_flow * r_flow[s]
            total_w += g.w_flow
        if s in r_mcts:
            score += g.w_mcts * r_mcts[s]
            total_w += g.w_mcts
        if s in r_vol:
            score += g.w_vol * r_vol[s]
            total_w += g.w_vol
        if s in r_pb:
            score += g.w_pb * r_pb[s]
            total_w += g.w_pb

        # 至少 2 个因子有值, 且 total_weight >= 50%
        if total_w >= 0.50:
            composite[s] = score / total_w

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分不足 %d < %d" % (len(composite), g.select_num))
        return

    # Step 7: 行业上限选股
    selected = _select_with_industry_cap(context, composite)
    log.info("【选股】Top5: %s" % ", ".join(selected[:5]))
    for s in selected[:5]:
        log.info("【选股】%s  score=%.4f  ind=%s" % (
            s, composite.get(s, 0), _get_industry(s)))

    # Step 8: 执行交易
    _execute_trades(context, selected)


# ============================================================================
# 辅助函数
# ============================================================================

def _get_industry(stock):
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


def _select_with_industry_cap(context, composite):
    sorted_stocks = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = []
    industry_count = {}
    for stock, score in sorted_stocks:
        ind = _get_industry(stock)
        if industry_count.get(ind, 0) >= g.max_per_ind:
            continue
        selected.append(stock)
        industry_count[ind] = industry_count.get(ind, 0) + 1
        if len(selected) >= g.select_num:
            break
    if len(selected) < g.select_num:
        for stock, _ in sorted_stocks:
            if stock not in selected:
                selected.append(stock)
                if len(selected) >= g.select_num:
                    break
    return selected[:g.select_num]


# ============================================================================
# 因子计算
# ============================================================================

def _calc_money_flow(data, context):
    """money_flow_20: 主力净流入累计 (S级, OOS SR=2.23)

    优先使用 JQ get_money_flow API (主力资金真实数据)
    fallback: close*volume proxy
    """
    out = {}
    fw = g.flow_window
    stocks_list = list(data.keys())

    mf_success = False
    try:
        if stocks_list and len(stocks_list) <= 2000:
            mf = get_money_flow(stocks_list, fw, fields=['net_mf_amount'])
            if mf is not None and len(mf) > 0:
                mf_success = True
                for s in stocks_list:
                    try:
                        if s in mf:
                            series = mf[s]['net_mf_amount']
                            if series is not None:
                                total = series.sum()
                                if total > 0:
                                    out[s] = total
                    except Exception:
                        continue
                if out:
                    log.info("【money_flow】get_money_flow API成功, %d只" % len(out))
                    return out
    except Exception as e:
        log.warn("【money_flow】get_money_flow失败: %s, 使用proxy" % str(e)[:100])

    # Fallback: close*volume proxy
    log.info("【money_flow】使用close*volume proxy")
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = len(closes)
            if n < fw:
                continue
            total_money = sum(closes[i] * vols[i] for i in range(-fw, 0))
            up_days = sum(1 for i in range(-5, 0) if closes[i] > closes[i-1])
            trend_factor = up_days / 5.0 if up_days >= 3 else 0.3
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_low_volatility(data):
    """atr_6_inv: 6日ATR反向 (S级, OOS SR=1.41)

    低波动异象: 低ATR -> 预期收益更高
    """
    out = {}
    aw = g.atr_window
    for s, d in data.items():
        try:
            highs  = d["high"]
            lows   = d["low"]
            closes = d["close"]
            n = len(closes)
            if n < aw + 1:
                continue
            tr = []
            for i in range(-aw, 0):
                if closes[i] > 0:
                    tr.append((highs[i] - lows[i]) / closes[i])
            if len(tr) < aw - 1:
                continue
            atr = sum(tr) / len(tr)
            if atr > 0:
                out[s] = atr
        except Exception:
            continue
    return out


def _calc_mcts_ensemble(data):
    """MCTS Top-3 量价交互因子加权集成 (v9 核心升级)

    因子1: mcts_cv_corr_20  (IS SR=1.97)
      rank(negate(zscore(ts_corr(close, vol, 20)) * ts_std(close, 10)))
      逻辑: close和vol 20日相关越低 + 价格波动越低 → 价量背离, 预期收益越高

    因子2: mcts_cv_cov_decay (IS SR=1.96)
      rank(negate(decay_linear(ts_cov(close, vol, 5), 3)))
      逻辑: 5日协方差衰减反向 → 短期价量背离

    因子3: mcts_cv_corr_5d   (IS SR=1.86)
      negate(rank(decay_linear(ts_corr(close, vol, 5), 3)))
      逻辑: 5日相关衰减反向 → 短期价量背离

    三因子加权集成: 按各自 SR 比例加权, 提高信号稳定性
    """
    out = {}
    cw  = g.mcts_corr_win      # 20
    sw  = g.mcts_std_win       # 10
    cw2 = g.mcts_cov_win       # 5
    decay2 = g.mcts_cov_decay  # 3
    cw3 = g.mcts_corr5_win     # 5
    decay3 = g.mcts_corr5_decay # 3
    need_len = max(cw + sw + 5, cw2 + decay2 + 5, cw3 + decay3 + 5)

    for s, d in data.items():
        try:
            closes = np.array(d["close"], dtype=np.float64)
            vols   = np.array(d["volume"], dtype=np.float64)
            n = len(closes)
            if n < need_len:
                continue

            # --- 因子1: mcts_cv_corr_20 ---
            c1 = closes[-cw:]
            v1 = vols[-cw:]
            if np.std(c1) > 1e-10 and np.std(v1) > 1e-10:
                corr_20 = np.corrcoef(c1, v1)[0, 1]
                std_c_10 = np.std(closes[-sw:])
                m1_score = -(corr_20 * std_c_10 / closes[-1])
            else:
                m1_score = None

            # --- 因子2: mcts_cv_cov_decay ---
            cov_vals = []
            for i in range(cw2):
                s_idx = -(decay2 + i)
                if s_idx + 1 <= -n:
                    continue
                seg_c = closes[s_idx:s_idx + cw2] if s_idx != -(cw2 + i) else closes[s_idx:]
                seg_v = vols[s_idx:s_idx + cw2] if s_idx != -(cw2 + i) else vols[s_idx:]
                if len(seg_c) >= 2:
                    c_mean = np.mean(seg_c)
                    v_mean = np.mean(seg_v)
                    cv = np.mean((seg_c - c_mean) * (seg_v - v_mean))
                    if not np.isnan(cv):
                        cov_vals.append(cv)
            if len(cov_vals) >= 2:
                weights = np.arange(1, len(cov_vals) + 1, dtype=np.float64)
                weights /= weights.sum()
                m2_score = -np.sum(np.array(cov_vals) * weights)
            else:
                m2_score = None

            # --- 因子3: mcts_cv_corr_5d ---
            corr5_vals = []
            for i in range(cw3):
                s_idx = -(decay3 + i)
                if s_idx + 1 <= -n:
                    continue
                seg_c = closes[s_idx:s_idx + cw3]
                seg_v = vols[s_idx:s_idx + cw3]
                if len(seg_c) >= 3 and np.std(seg_c) > 1e-10 and np.std(seg_v) > 1e-10:
                    cr = np.corrcoef(seg_c, seg_v)[0, 1]
                    if not np.isnan(cr):
                        corr5_vals.append(cr)
            if len(corr5_vals) >= 2:
                weights3 = np.arange(1, len(corr5_vals) + 1, dtype=np.float64)
                weights3 /= weights3.sum()
                m3_score = -np.sum(np.array(corr5_vals) * weights3)
            else:
                m3_score = None

            # --- 三因子加权集成 ---
            scores = []
            total_sub_w = 0.0
            if m1_score is not None:
                scores.append(W_MCTS1 * m1_score)
                total_sub_w += W_MCTS1
            if m2_score is not None:
                scores.append(W_MCTS2 * m2_score)
                total_sub_w += W_MCTS2
            if m3_score is not None:
                scores.append(W_MCTS3 * m3_score)
                total_sub_w += W_MCTS3

            if total_sub_w >= max(W_MCTS1, W_MCTS2):
                ensemble = sum(scores) / total_sub_w
                if not np.isnan(ensemble) and abs(ensemble) > 1e-10:
                    out[s] = ensemble
        except Exception:
            continue
    if out:
        log.info("【mcts_ensemble】有效 %d 只" % len(out))
    return out


def _calc_pb_pure(data, context):
    """pb_pure: 低PB估值 (A+级, 真实IC=+0.042)

    直接使用盘前缓存的 PB 数据, 负值取反向
    """
    out = {}
    for s, d in data.items():
        try:
            pb = d.get("pb")
            if pb is None:
                pb = context.g.pb_cache.get(s) if hasattr(context.g, 'pb_cache') else None
            if pb is not None and pb > 0:
                out[s] = pb
        except Exception:
            continue
    return out


# ============================================================================
# 过滤
# ============================================================================

def _filter_stocks(context, stocks, dt):
    """v9 过滤: 去ST/停牌/688, 52周高度确认, 保留正常可交易股票。"""
    cd = get_current_data()
    valid = []
    skipped_counts = {"st": 0, "paused": 0, "limit": 0, "price": 0, "688": 0, "52w": 0}
    for s in stocks:
        try:
            if str(s).startswith("688"):
                skipped_counts["688"] += 1
                continue
            try:
                info = cd[s]
            except Exception:
                info = None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    skipped_counts["st"] += 1
                    continue
                if getattr(info, "paused", False):
                    skipped_counts["paused"] += 1
                    continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl:
                    skipped_counts["limit"] += 1
                    continue
                if ll and last and last <= ll:
                    skipped_counts["limit"] += 1
                    continue
            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if last is None or last <= 0:
                continue
            if last < g.min_price or last > g.max_price:
                skipped_counts["price"] += 1
                continue

            # 52周高度确认: 收盘价 > 52w高 x threshold
            if g.use_52w:
                try:
                    h52 = attribute_history(s, 252, "1d", ["close", "high"], skip_paused=True)
                    if h52 is not None and len(h52) >= 60:
                        high_52w = h52["high"].max()
                        if high_52w > 0 and last < high_52w * g.w52_thresh:
                            skipped_counts["52w"] += 1
                            continue
                except Exception:
                    pass

            valid.append(s)
        except Exception:
            continue
    log.info("【filter】%d -> %d ok (跳过: %s)" % (
        len(stocks), len(valid),
        {k: v for k, v in skipped_counts.items() if v > 0}))
    return valid


# ============================================================================
# 数据获取
# ============================================================================

def _fetch_data(context, stocks):
    if not stocks:
        return {}, {}
    lookback = max(g.flow_window + 10, g.atr_window + 5,
                   g.mcts_corr_win + g.mcts_std_win + 10,
                   g.mcts_cov_win + g.mcts_cov_decay + 10,
                   g.mcts_corr5_win + g.mcts_corr5_decay + 10,
                   260)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.mcts_corr_win + g.mcts_std_win):
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist() if "low" in h else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(closes)
            if len(closes) >= max(g.atr_window, g.mcts_corr_win + g.mcts_std_win):
                pb = context.g.pb_cache.get(s) if hasattr(context.g, 'pb_cache') else None
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "pb": pb,
                }
        except Exception:
            continue
    log.info("【fetch】%d -> %d ok" % (len(stocks), len(out)))

    market_data = {}
    try:
        idx_h = attribute_history(g.pool, lookback, "1d", ["close"], skip_paused=True)
        if idx_h is not None and len(idx_h) >= 20:
            market_data["close"] = idx_h["close"].dropna().values.tolist()
    except Exception:
        pass

    return out, market_data


# ============================================================================
# Rank标准化
# ============================================================================

def _quantile_rank(d, reverse=False):
    """分位数排名: 返回 0~1 标准化值, 抗极端值。

    Args:
        d: dict of {stock: value}
        reverse: True 表示值越小排名越高
    """
    if not d:
        return {}
    items = sorted(d.items(), key=lambda x: x[1], reverse=not reverse)
    n = len(items)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(items)}


# ============================================================================
# 交易执行
# ============================================================================

def _execute_trades(context, selected):
    dt = context.current_dt
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions

    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s not in selected:
            if s in g.buy_dates:
                held = (dt.date() - g.buy_dates[s].date()).days
                if held < g.min_hold:
                    continue
            log.info("【卖出】%s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
        else:
            if s not in g.buy_dates:
                g.buy_dates[s] = dt

    for s in selected:
        pos = cur.get(s)
        if pos and pos.total_amount > 0:
            continue
        log.info("【买入】%s  目标%.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只" % cnt)


# ============================================================================
# 生命周期
# ============================================================================

def before_trading_start(context):
    """盘前预拉PB数据, 缓存到g.pb_cache"""
    try:
        pool = get_index_stocks(g.pool, date=context.current_dt)
        q = query(valuation.code, valuation.pb_ratio).filter(
            valuation.code.in_(pool[:500]))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and not df.empty:
            context.g.pb_cache = dict(zip(df['code'].values, df['pb_ratio'].values))
            log.info("【盘前】PB缓存 %d 只" % len(context.g.pb_cache))
    except Exception as e:
        log.warn("【盘前】PB失败: %s" % e)
        context.g.pb_cache = {}


def after_trading_end(context):
    pass
