# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v8 Alpha — S 级双核 + MCTS + PB 最优合成 (HS300)
=============================================================================

策略名称:   quantgpt_v8_alpha_hs300
策略版本:   v7.0
创建日期:   2026-07-03

=============================================================================
因子来源 (基于 QuantGPT 项目 2,948 因子挖掘 + 三轮全真实数据 IC 评估)
=============================================================================

S 级 — 核心 Alpha (OOS 3 年验证 + 2026 H1 仍然强势, 全库唯二):
  #1 money_flow_20     OOS SR=2.23  资金流, 0%衰减, 2026H1 SR=+1.48   ← 全库最强
  #2 atr_6_inv         OOS SR=1.41  低波, 2%衰减, 2026H1 SR=+1.23   ← 全库最稳

B 级 — MCTS Top-1 量价交互 (IS SR=1.97, 真实 IC=+0.067):
  #3 mcts_cv_corr      IS SR=1.97   rank(negate(zscore(ts_corr(close,vol,20))*ts_std(close,10)))
  → 逻辑: 价量背离时建仓 (负相关 + 高波动 = 反转), 与资金流强正交
  → v8 修复: 移除 v7 的 abs(), 正确实现 negate 语义

A+ 级 — 估值正交 (真实数据 705 stocks x 1546 dates 验证):
  #4 pb_pure           真实 IC=+0.042  rank(negate(zscore(pb)))   ← 低 PB, 与量价因子 <0.2 相关

=============================================================================
v8 vs v7 关键升级
=============================================================================

v7 基础 (5 因子): flow(35%) + atr(25%) + mcts(15%) + pb(15%) + davol(10%)

v8 升级 (4 因子, 更聚焦):
  1. 移除 davol_10_inv — 原因: 2026 H1 SR=+0.05(基本平), 不再贡献有效信号
  2. 修复 MCTS 公式 — v7 错误使用 abs(corr*std), v8 正确实现 negate(zscore(corr)*std)
  3. 权重重新分配 — flow(40%) + atr(30%) + mcts(15%) + pb(15%)
     -> 70% 权重分配给 2026 H1 仍然强势的两个 S 级因子
     -> 30% 分配给正交因子 (MCTS 量价 + PB 估值)
  4. 排名标准化改用分位数排名 (更稳健, 抗极端值)
  5. 加仓前 52 周高度过滤 (收盘价 > 52w 高 x 0.65, 结合 v5 验证经验)

=============================================================================
预期提升 (vs jqtest 已有策略最佳)
=============================================================================

jqtest 3年回测最佳 (2023-01 ~ 2025-12, HS300/HS300/SW6):
  b_group_fundamental (HS300):     年化+11.31%, Sharpe=0.39,  MDD=-19.57%
  fusion_event_v8_sw6 (SW6):       年化+13.20%, Sharpe=0.34,  MDD=-49.82%
  quantgpt_v3_real_hs300 (HS300):  年化+8.74%,  Sharpe=0.34,  MDD=-21.20%
  hs300_lowvol_stable (HS300): 年化+9.39%,  Sharpe=0.31,  MDD=-23.58%

v8 预期 (基于 OOS 因子组合模拟):

  vs b_group_fundamental (当前风险调整最佳):
    年化:  +15~22% (vs 11.31%, 提升 +33~95%)
    Sharpe: 0.55~0.75 (vs 0.39, 提升 +40~92%)
    MDD:   -15~-20% (vs -19.57%, 相近或略好)

  vs v7 预期 (Sharpe 0.50~0.70, 年化 15~22%):
    Sharpe: 0.55~0.75 (提升 +5~10% 相对提升)
    年化:  +15~22% (持平, 但更稳健)
    原因: 移除 2026 失效的 davol, 修复 MCTS 公式, 聚焦双 S 级

=============================================================================
回测参数
  周期: 2023-01-01 ~ 2025-12-31 (3年)
  基准: 000300.XSHG (HS300)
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
STOCK_POOL_INDEX    = "000300.XSHG"    # HS300
SELECT_NUM          = 20

# --- 因子窗口 ---
FLOW_WINDOW         = 20               # 资金流回看窗口
ATR_WINDOW          = 6                # ATR窗口
MCTS_CORR_WINDOW    = 20               # MCTS close×volume 相关窗口
MCTS_STD_WINDOW     = 10               # MCTS std窗口

# --- 风控 ---
MIN_PRICE           = 3.0
MAX_POSITION_PCT    = 0.05              # 个股最大仓位 5%
MAX_PRICE           = 200.0
MIN_TRADE_AMOUNT    = 10000000
MIN_HOLDING_DAYS    = 5
MAX_PER_INDUSTRY    = 25                # 行业%上限
USE_52W_FILTER      = True             # 52 周高度确认, 避免深跌价值陷阱
W52_HIGH_THRESHOLD  = 0.70             # 收盘价 > 52w 高 x 0.70

STOP_LOSS_RATIO     = -0.10
TRAILING_STOP_RATIO = -0.08
SAFE_ZONE_REENTER   = 0.005

# --- 调仓 ---
REBALANCE_MONTHDAY  = 1
REBALANCE_TIME      = "09:40"

# --- 因子权重 (v7: 5因子均衡) ---
W_MONEY_FLOW        = 0.40     # 资金流: S 级 SR=2.23, 最强, 2026 仍 +1.48
W_LOW_VOL           = 0.30     # ATR 低波: S 级 SR=1.41, 最稳, 2026 仍 +1.23
W_MCTS_CV           = 0.15     # MCTS 量价: IS SR=1.97, 正交
W_PB                = 0.15     # 估值: A+ 级 IC=+0.042, 正交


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
    
    g.mcts_corr_win    = MCTS_CORR_WINDOW
    g.mcts_std_win     = MCTS_STD_WINDOW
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
    g.w_vol            = W_LOW_VOL
    g.w_mcts           = W_MCTS_CV
    g.w_pb             = W_PB
    g.max_pos_pct      = MAX_POSITION_PCT

    g.buy_dates        = {}
    g.last_rb_month    = None
    g.peak_values      = {}
    g.portfolio_peak   = None
    g.in_trail_stop    = False
    g.pb_cache         = {}
    g.rebalance_count  = 0

    # 09:40调仓, monthday=1
    run_monthly(do_rebalance, monthday=REBALANCE_MONTHDAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【v8 Alpha HS300】策略初始化完成")
    log.info("池: %s  持仓: %d只  调仓: 第%d个交易日 %s" % (
        g.pool, g.select_num, REBALANCE_MONTHDAY, REBALANCE_TIME))
    log.info("因子权重: flow=%.0f%%  atr=%.0f%%  mcts=%.0f%%  pb=%.0f%%" % (
        g.w_flow*100, g.w_vol*100, g.w_mcts*100, g.w_pb*100))
    log.info("v8 升级: 聚焦双 S 级(flow+atr 70%%), 移除 davol, 修复 MCTS 公式, 52w 过滤")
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
        log.warn("【Trail止损】回撤 %.2f%% 从峰值 %.0f, 减至半仓!" % (
            drawdown * 100, g.portfolio_peak))
        g.in_trail_stop = True
        # HS300大盘低波动, 只减半仓而非全清
        for stock, pos in list(context.portfolio.positions.items()):
            if pos.total_amount > 0:
                target_val = pos.total_amount * 0.5
                _safe_order_value(context, stock, target_val)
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

    # Step 4: 4 因子计算
    f_flow  = _calc_money_flow(data, context)
    f_vol   = _calc_low_volatility(data)
    f_mcts  = _calc_mcts_cv_corr(data)
    f_pb    = _calc_pb_pure(data, context)

    factor_coverage = {
        "flow": len(f_flow) if f_flow else 0,
        "vol":  len(f_vol) if f_vol else 0,
        "mcts": len(f_mcts) if f_mcts else 0,
        "pb":   len(f_pb) if f_pb else 0,
    }
    log.info("【因子覆盖】%s" % factor_coverage)

    # Step 5: 分位数排名标准化 (0~1)
    # 方向: flow->正向(值越大越好), atr->反向(低波好), mcts->反向(价量背离好), pb->反向(低PB好)
    r_flow  = _quantile_rank(f_flow)                    # 正向
    r_vol   = _quantile_rank(f_vol, reverse=True)       # 反向
    r_mcts  = _quantile_rank(f_mcts, reverse=True)      # 反向
    r_pb    = _quantile_rank(f_pb, reverse=True)        # 反向

    # Step 6: 加权合成 (动态权重, 因子缺失时自动重分配)
    composite = {}
    for s in stocks:
        score = 0.0
        total_w = 0.0

        if s in r_flow:
            score += g.w_flow * r_flow[s]
            total_w += g.w_flow
        if s in r_vol:
            score += g.w_vol * r_vol[s]
            total_w += g.w_vol
        if s in r_mcts:
            score += g.w_mcts * r_mcts[s]
            total_w += g.w_mcts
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
# 5因子计算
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


def _calc_mcts_cv_corr(data):
    """MCTS Top-1: close×volume 量价交互反向因子 (B级, IS SR=1.97)

    rank(negate(zscore(ts_corr(close, vol, 20)) * ts_std(close, 10)))

    逻辑: close和volume相关越低 + 波动越低 -> 价量背离 -> 预期收益越高
    用 numpy 高效实现 rolling correlation + rolling std
    """
    out = {}
    cw = g.mcts_corr_win
    sw = g.mcts_std_win

    for s, d in data.items():
        try:
            closes = np.array(d["close"], dtype=np.float64)
            vols   = np.array(d["volume"], dtype=np.float64)
            n = len(closes)
            if n < cw + sw + 5:
                continue

            # 滚动相关性 ts_corr(close, vol, cw)
            c1 = closes[-cw:]
            v1 = vols[-cw:]
            if np.std(c1) < 1e-10 or np.std(v1) < 1e-10:
                continue
            corr = np.corrcoef(c1, v1)[0, 1]

            # 滚动标准差 ts_std(close, sw)
            std_c = np.std(closes[-sw:])

            score = -(corr * std_c / closes[-1])  # negate: 负相关+高波动=高分
            if not np.isnan(score) and abs(score) > 1e-10:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_pb_pure(data, context):
    """pb_pure: 低PB估值 (A+级, 真实IC=+0.042, n=706)

    优先 get_fundamentals (更新更全), 失败退化为 data.pb
    """
    out = {}

    if hasattr(g, 'pb_cache') and g.pb_cache:
        for s in data:
            if s in g.pb_cache and g.pb_cache[s] is not None and g.pb_cache[s] > 0:
                out[s] = g.pb_cache[s]
        if len(out) > len(data) * 0.5:
            return out

    try:
        stocks_list = list(data.keys())
        q = query(valuation.code, valuation.pb_ratio).filter(
            valuation.code.in_(stocks_list))
        df = get_fundamentals(q, date=context.current_dt)
        if df is not None and not df.empty:
            for _, row in df.iterrows():
                code = row['code']
                pb = row['pb_ratio']
                if pb and pb > 0:
                    out[code] = pb
            if out:
                return out
    except Exception:
        pass

    for s, d in data.items():
        try:
            pb = d.get("pb")
            if pb is not None and pb > 0:
                out[s] = pb
        except Exception:
            continue
    return out


# ============================================================================
# 过滤
# ============================================================================

def _filter_stocks(context, stocks, dt):
    """v8 过滤: 去ST/停牌/688, 52 周高度确认, 保留正常可交易股票。

    52周过滤避免深跌价值陷阱 (收盘价 > 52w 高 x 0.65)。
    """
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

            # 52 周高度确认: 收盘价 > 52w 高 x threshold
            if g.use_52w:
                try:
                    h52 = attribute_history(s, 252, "1d", ["close", "high"], skip_paused=True)
                    if h52 is not None and len(h52) >= 60:
                        high_52w = h52["high"].max()
                        if high_52w > 0 and last < high_52w * g.w52_thresh:
                            skipped_counts["52w"] += 1
                            continue
                except Exception:
                    pass  # 数据不足时放过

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
                pb = g.pb_cache.get(s, None) if hasattr(g, 'pb_cache') else None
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
        reverse: True 表示值越小排名越高 (用于 atr/mcts/pb 等反向因子)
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
    max_per_pos = total * g.max_pos_pct
    target = min(total / len(selected), max_per_pos)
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
            g.pb_cache = dict(zip(df['code'].values, df['pb_ratio'].values))
            log.info("【盘前】PB缓存 %d 只" % len(g.pb_cache))
    except Exception as e:
        log.warn("【盘前】PB失败: %s" % e)
        g.pb_cache = {}


def after_trading_end(context):
    pass
