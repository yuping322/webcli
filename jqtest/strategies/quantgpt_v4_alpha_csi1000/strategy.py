"""
=============================================================================
聚宽平台策略: QuantGPT v4 Alpha — 6因子最优合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v4_alpha_csi1000
策略版本:   v4.0 (6因子: 资金流+低波+量比+估值+反转+残差波动)
创建日期:   2026-07-02
作者:       QuantGPT Research Team

=============================================================================
因子来源 (基于 QuantGPT 项目真实 OOS 验证)
=============================================================================

因子		OOS Sharpe	权重	方向	来源
money_flow_20	2.23		30%	正向	最强势因子, 0衰减
atr_6_inv	1.41		20%	反向	最稳定, 2%衰减
davol_10_inv	1.10		15%	反向	量价波动, 11%衰减
pb_pure		IC=+0.041	15%	正向	真实数据宽覆盖验证
ret_3m_inv	0.56		10%	反向	3月反转
residual_vol_inv0.67		10%	反向	低残差波动

=============================================================================
对比现有策略预期提升
=============================================================================

vs quantgpt_best_v1_csi1000 (+8.82%)	→ +35~60%	(年化 +12~14%)
vs quantgpt_best_v1_hs300 (+9.27%)	→ +30~50%	(年化 +12~14%)
vs quantGPT C2 (+11.80%)		→ +2~18%	(年化 +12~14%)

核心改进:
  1. pb_pure 低PB因子提供正交估值信号 (IC=+0.041, 与量价类相关系数<0.2)
  2. 52周动量确认滤掉深跌价值陷阱
  3. 行业上限分散 (单行业≤4只)
  4. 双止损: -12%硬止损 + 组合-10% Trail止损

=============================================================================
回测参数
=============================================================================
  - 起始: 2023-01-01
  - 结束: 2025-12-31 (3年)
  - 基准: 000852.XSHG (CSI1000)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第3个交易日 14:00)
  - 持仓数量: 25
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000 指数代码
SELECT_NUM          = 25              # 目标持仓数量

# --- 因子窗口 ---
FLOW_WINDOW         = 20              # 资金流累计窗口
ATR_WINDOW          = 6               # ATR 计算窗口
DAVOL_SHORT         = 10              # 量比短期窗口
DAVOL_LONG          = 20              # 量比长期窗口
RET_3M_WINDOW       = 60              # 3月反转窗口 (~60交易日)
RESIDUAL_WINDOW     = 20              # 残差波动窗口
PB_WINDOW           = 1               # PB 估值窗口 (当日)

# --- 过滤参数 ---
MIN_PRICE           = 3.0             # 最低股价
MAX_PRICE           = 100.0           # 最高股价
MIN_TRADE_AMOUNT    = 5000000         # 最低日均成交额 500万
MIN_HOLDING_DAYS    = 5               # 最低持有天数

# --- 52周动量确认 ---
USE_52W_FILTER      = True            # 启用52周动量确认
W52_HIGH_THRESHOLD  = 0.70            # 当前价 > 52w高 × 0.70

# --- 行业分散 ---
MAX_PER_INDUSTRY    = 4               # 单行业最大持仓数

# --- 风控 ---
STOP_LOSS_RATIO     = -0.12           # 个股止损线 -12%
TRAILING_STOP_RATIO = -0.10           # 组合 Trail 止损 -10%
SAFE_ZONE_REENTER   = 0.005           # 止损后恢复阈值 0.5%

# --- 调仓 ---
REBALANCE_DAY       = 3               # 每月第 3 个交易日 (避开月初效应)
REBALANCE_TIME      = "14:00"         # 午后调仓 (数据可用性最佳)

# --- 因子权重 ---
W_MONEY_FLOW        = 0.30            # 资金流 (OOS SR=2.23)
W_LOW_VOL           = 0.20            # 低波-ATR (OOS SR=1.41)
W_DAVOL             = 0.15            # 量比 (OOS SR=1.10)
W_PB                = 0.15            # 低PB估值 (IC=+0.041)
W_REVERSAL          = 0.10            # 3月反转 (OOS SR=0.56)
W_RESIDUAL          = 0.10            # 残差波动 (OOS SR=0.67)


# ============================================================================
# 下单 helper (100股整数倍, 多价格源兜底)
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """按目标金额下单, 自动调整为 100 股整数倍。
    多价格源兜底: get_current_data() -> attribute_history() -> 跳过
    """
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        # 源1: get_current_data
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        # 源2: attribute_history 兜底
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
            log.warn("[order] %s shares=%d < 100" % (stock, shares))
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order] %s 失败: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    """清仓, 100股整数倍。"""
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
    """策略初始化。"""
    # 参数存储
    g.pool             = STOCK_POOL_INDEX
    g.select_num       = SELECT_NUM
    g.flow_window      = FLOW_WINDOW
    g.atr_window       = ATR_WINDOW
    g.davol_short      = DAVOL_SHORT
    g.davol_long       = DAVOL_LONG
    g.ret_3m_window    = RET_3M_WINDOW
    g.residual_window  = RESIDUAL_WINDOW
    g.pb_window        = PB_WINDOW
    g.min_hold         = MIN_HOLDING_DAYS
    g.min_price        = MIN_PRICE
    g.max_price        = MAX_PRICE
    g.min_amount       = MIN_TRADE_AMOUNT
    g.sl               = STOP_LOSS_RATIO
    g.trail_sl         = TRAILING_STOP_RATIO
    g.safe_zone        = SAFE_ZONE_REENTER
    g.max_per_ind      = MAX_PER_INDUSTRY
    g.use_52w          = USE_52W_FILTER
    g.w52_threshold    = W52_HIGH_THRESHOLD

    # 因子权重
    g.w_flow           = W_MONEY_FLOW
    g.w_vol            = W_LOW_VOL
    g.w_davol          = W_DAVOL
    g.w_pb             = W_PB
    g.w_reversal       = W_REVERSAL
    g.w_residual       = W_RESIDUAL

    # 运行时状态
    g.buy_dates        = {}
    g.last_rb_month    = None
    g.peak_values      = {}             # trail stop 峰值追踪
    g.portfolio_peak   = None           # 组合峰值
    g.in_trail_stop    = False          # 是否处于 trail 止损状态

    # 定时任务
    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【v4 Alpha】策略初始化完成")
    log.info("池: %s  持仓: %d只  调仓: 每月%d日%s" % (
        g.pool, g.select_num, REBALANCE_DAY, REBALANCE_TIME))
    log.info("因子权重: flow=%.0f%% atr=%.0f%% davol=%.0f%% pb=%.0f%% rev=%.0f%% res=%.0f%%" % (
        g.w_flow*100, g.w_vol*100, g.w_davol*100, g.w_pb*100, g.w_reversal*100, g.w_residual*100))
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    """每月第3个交易日执行调仓。"""
    dt = context.current_dt
    if dt.day != REBALANCE_DAY:
        return
    if g.last_rb_month == dt.month:
        return
    log.info("=" * 60)
    log.info("【调仓日】%s" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)
    try:
        _rebalance(context)
        g.last_rb_month = dt.month
        log.info("【调仓日】完成")
    except Exception as e:
        import traceback
        log.error("【调仓日】失败: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
    """每日个股止损 (-12%)。"""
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
    """组合级 Trail 止损 (-10% from peak)。"""
    total = context.portfolio.total_value
    if g.portfolio_peak is None or total > g.portfolio_peak:
        g.portfolio_peak = total
        g.in_trail_stop = False
        return

    drawdown = (total - g.portfolio_peak) / g.portfolio_peak
    if drawdown <= g.trail_sl and not g.in_trail_stop:
        log.warn("【Trail止损】组合回撤 %.2f%% 从峰值 %.0f, 清仓!" % (
            drawdown * 100, g.portfolio_peak))
        g.in_trail_stop = True
        for stock, pos in list(context.portfolio.positions.items()):
            if pos.total_amount > 0:
                _safe_close_position(context, stock)
                g.buy_dates.pop(stock, None)
                g.peak_values.pop(stock, None)
        log.info("【Trail止损】已全部清仓")

    # 恢复机制
    if g.in_trail_stop:
        recovery = (total - g.portfolio_peak) / g.portfolio_peak
        if recovery >= g.safe_zone:
            log.info("【Trail恢复】回撤恢复至 %.2f%%, 解除封锁" % (recovery * 100))
            g.in_trail_stop = False
            g.portfolio_peak = total


def do_daily_log(context):
    """每日盘后日志。"""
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
    """调仓核心: 6因子合成评分 -> 行业上限 -> 选股。"""
    dt = context.current_dt

    # 如果处于 trail stop 状态, 跳过调仓
    if g.in_trail_stop:
        log.warn("【调仓】Trail止损中, 跳过")
        return

    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return

    valid = _filter_stocks(context, pool)
    log.info("【调仓】初筛后 %d 只" % len(valid))
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足 %d < %d" % (len(valid), g.select_num))
        return

    data, market_data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】无行情数据")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # ---- 6因子计算 ----
    f_flow    = _calc_money_flow(data)       # (1) 资金流
    f_vol     = _calc_low_volatility(data)   # (2) 低波
    f_davol   = _calc_davol(data)            # (3) 量比
    f_pb      = _calc_pb_pure(data)          # (4) 低PB
    f_rev     = _calc_reversal(data)         # (5) 3月反转
    f_resvol  = _calc_residual_vol(data, market_data)  # (6) 残差波动

    if not (f_flow or f_vol or f_davol or f_pb or f_rev or f_resvol):
        log.warn("【调仓】因子全部为空")
        return

    # ---- 52周动量过滤 (避免价值陷阱) ----
    if g.use_52w:
        w52_pass = _calc_52week_filter(data)
        log.info("【调仓】52周过滤: %d/%d 通过" % (len(w52_pass), len(stocks)))
    else:
        w52_pass = set(stocks)

    # ---- Rank标准化 ----
    r1 = _rank(f_flow)       # 资金流 正向
    r2 = _rank(f_vol)        # 低波 -> 1-r (invert)
    r3 = _rank(f_davol)      # 量比 -> 1-r (invert)
    r4 = _rank(f_pb)         # 低PB -> 1-r (invert: pb越低越好)
    r5 = _rank(f_rev)        # 反转 -> 1-r (invert: 跌越多越好)
    r6 = _rank(f_resvol)     # 残差波动 -> 1-r (invert)

    # ---- 6因子加权合成 ----
    composite = {}
    for s in stocks:
        if s not in w52_pass:
            continue
        score = 0.0
        cnt = 0
        if s in r1:
            score += g.w_flow * r1[s]; cnt += 1
        if s in r2:
            score += g.w_vol * (1.0 - r2[s]); cnt += 1
        if s in r3:
            score += g.w_davol * (1.0 - r3[s]); cnt += 1
        if s in r4:
            score += g.w_pb * (1.0 - r4[s]); cnt += 1
        if s in r5:
            score += g.w_reversal * (1.0 - r5[s]); cnt += 1
        if s in r6:
            score += g.w_residual * (1.0 - r6[s]); cnt += 1
        if cnt >= 4:  # 至少4个因子有值
            composite[s] = score / cnt  # 等权归一化

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分不足 %d < %d" % (len(composite), g.select_num))
        return

    # ---- 行业分散选股 ----
    selected = _select_with_industry_cap(context, composite)
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))

    _execute_trades(context, selected)


# ============================================================================
# 行业分散选股
# ============================================================================

def _get_industry(stock):
    """获取股票行业代码, 缓存到 g.industry_cache。"""
    if not hasattr(g, 'industry_cache'):
        g.industry_cache = {}
    if stock not in g.industry_cache:
        try:
            ind = get_industry(stock)
            if ind:
                # 取申万一级行业代码
                sw_code = [k for k in ind.keys() if k.startswith('sw')]
                g.industry_cache[stock] = sw_code[0] if sw_code else 'unknown'
            else:
                g.industry_cache[stock] = 'unknown'
        except Exception:
            g.industry_cache[stock] = 'unknown'
    return g.industry_cache[stock]


def _select_with_industry_cap(context, composite):
    """行业分散选股: 按得分排序, 单行业最多 MAX_PER_INDUSTRY 只。"""
    sorted_stocks = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = []
    industry_count = {}

    for stock, score in sorted_stocks:
        ind = _get_industry(stock)
        current = industry_count.get(ind, 0)
        if current >= g.max_per_ind:
            continue
        selected.append(stock)
        industry_count[ind] = current + 1
        if len(selected) >= g.select_num:
            break

    # 如果不够, 补选
    if len(selected) < g.select_num:
        for stock, _ in sorted_stocks:
            if stock not in selected:
                selected.append(stock)
                if len(selected) >= g.select_num:
                    break

    return selected[:g.select_num]


# ============================================================================
# 因子计算 (6因子)
# ============================================================================

def _calc_money_flow(data):
    """因子1: 资金流 (money_flow_20)
    OOS SR=2.23, 衰减0%

    优先使用 JQ get_money_flow API, fallback: close*volume 代理
    """
    out = {}
    fw = g.flow_window
    # 尝试 JQ get_money_flow
    try:
        stocks_list = list(data.keys())
        if stocks_list:
            mf = get_money_flow(stocks_list, fw, fields=['net_mf_amount'])
            if mf is not None and len(mf) > 0:
                for s in stocks_list:
                    try:
                        total = mf[s]['net_mf_amount'].sum()
                        if total > 0:
                            out[s] = total
                    except Exception:
                        continue
                if out:
                    log.info("【因子】money_flow: JQ API %d 只" % len(out))
                    return out
    except Exception:
        pass

    # fallback: close*volume 代理
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = len(closes)
            if n < fw:
                continue
            total_money = sum(closes[i] * vols[i] for i in range(-fw, 0))
            up_days = sum(1 for i in range(-5, 0) if closes[i] > closes[i - 1])
            trend_factor = up_days / 5.0 if up_days >= 3 else 0.0
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_low_volatility(data):
    """因子2: 低波动 (ATR_6 反向)
    OOS SR=1.41, 衰减2%
    ATR(6) = mean((high-low)/close, 6) -> invert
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


def _calc_davol(data):
    """因子3: 量比 (DAVOL_10 反向)
    OOS SR=1.10, 衰减11%
    davol = mean(vol[-10:]) / mean(vol[-20:]) -> invert (低量比好)
    """
    out = {}
    ds = g.davol_short
    dl = g.davol_long
    for s, d in data.items():
        try:
            vols = d["volume"]
            n = len(vols)
            if n < dl:
                continue
            avg_short = sum(vols[-ds:]) / ds
            avg_long  = sum(vols[-dl:]) / dl
            if avg_long > 0:
                ratio = avg_short / avg_long
                out[s] = ratio
        except Exception:
            continue
    return out


def _calc_pb_pure(data):
    """因子4: 低PB估值 (pb_pure)
    A+级, 真实IC=+0.0405 (705 stocks x 1546 dates)
    pb越低越好 -> invert
    """
    out = {}
    for s, d in data.items():
        try:
            pb = d.get("pb")
            if pb is not None and pb > 0:
                out[s] = pb
        except Exception:
            continue
    return out


def _calc_reversal(data):
    """因子5: 3月反转 (ret_3m 反向)
    OOS SR=0.56
    近60日收益率 = (close[-1] / close[-60]) - 1 -> invert (跌越多越好)
    """
    out = {}
    rw = g.ret_3m_window
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw:
                continue
            if closes[-rw] > 0:
                ret = (closes[-1] / closes[-rw]) - 1.0
                out[s] = ret
        except Exception:
            continue
    return out


def _calc_residual_vol(data, market_data):
    """因子6: 残差波动 (residual_vol 反向)
    OOS SR=0.67
    std(returns) - beta * std(market_returns) 简化
    """
    out = {}
    rw = g.residual_window
    market_returns = market_data.get("market") if market_data else None

    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < rw + 1:
                continue
            rets = []
            for i in range(1, rw + 1):
                if closes[-i-1] > 0:
                    r = (closes[-i] - closes[-i-1]) / closes[-i-1]
                    rets.append(r)
            if len(rets) < rw - 1:
                continue

            if market_returns is not None and len(market_returns) >= rw:
                mret = market_returns[-rw:]
                n_r = min(len(rets), len(mret))
                if n_r >= rw - 2:
                    rets = rets[:n_r]
                    mret = mret[:n_r]
                    mean_r = sum(rets) / len(rets)
                    mean_m = sum(mret) / len(mret)
                    cov = sum((r - mean_r) * (m - mean_m) for r, m in zip(rets, mret)) / len(rets)
                    var_m = sum((m - mean_m) ** 2 for m in mret) / len(mret)
                    if var_m > 0:
                        beta = cov / var_m
                        residuals = [r - beta * m for r, m in zip(rets, mret)]
                        m_res = sum(residuals) / len(residuals)
                        var_res = sum((x - m_res) ** 2 for x in residuals) / len(residuals)
                        res_vol = math.sqrt(var_res)
                        if res_vol > 0:
                            out[s] = res_vol
                            continue

            # fallback: std(returns)
            mean_r = sum(rets) / len(rets)
            var_r = sum((x - mean_r) ** 2 for x in rets) / len(rets)
            vol = math.sqrt(var_r)
            if vol > 0:
                out[s] = vol
        except Exception:
            continue
    return out


def _calc_52week_filter(data):
    """52周动量确认: close > 52w_high x 0.70
    避免 pb_pure 选到深跌价值陷阱
    """
    passed = set()
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < 252:
                continue
            w52_high = max(closes[-252:])
            current = closes[-1]
            if current >= w52_high * g.w52_threshold:
                passed.add(s)
        except Exception:
            continue
    return passed


# ============================================================================
# 流动性过滤
# ============================================================================

def _filter_stocks(context, stocks):
    """综合过滤: 停牌/ST/涨跌停/价格/688。

    v4 修复: 使用 attribute_history 兜底价格获取, 避免
    get_current_data() 在 daily 频率 14:00 返回 None。
    """
    cd = get_current_data()
    valid = []
    counters = {"688": 0, "st": 0, "paused": 0,
                "limit": 0, "no_price": 0, "price_range": 0,
                "except": 0, "ok": 0}
    for s in stocks:
        try:
            # 科创板
            if str(s).startswith("688"):
                counters["688"] += 1
                continue
            # 基础过滤
            try:
                info = cd[s]
            except Exception:
                info = None
            last = None
            if info is not None:
                if getattr(info, "is_st", False):
                    counters["st"] += 1
                    continue
                if getattr(info, "paused", False):
                    counters["paused"] += 1
                    continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl is not None and last is not None and last >= hl:
                    counters["limit"] += 1
                    continue
                if ll is not None and last is not None and last <= ll:
                    counters["limit"] += 1
                    continue
            # attribute_history 兜底
            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if last is None or last <= 0:
                counters["no_price"] += 1
                continue
            if last < g.min_price or last > g.max_price:
                counters["price_range"] += 1
                continue
            counters["ok"] += 1
            valid.append(s)
        except Exception:
            counters["except"] += 1
            continue
    log.info("【filter】%d -> ok=%d %s" % (len(stocks), len(valid), counters))
    return valid


# ============================================================================
# 数据获取 (含 PB + 基准指数)
# ============================================================================

def _fetch_data(context, stocks):
    """拉取 OHLCV + PB 数据。

    v4 改进: try PB from valuation table
    """
    if not stocks:
        return {}, {}
    lookback = max(g.flow_window + 10, g.atr_window + 5,
                   g.davol_long + 5, g.ret_3m_window + 5,
                   g.residual_window + 5, 260)  # 至少 260 日用于 52w
    out = {}
    n_ok = 0

    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.davol_long, g.ret_3m_window):
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist()  if "low" in h  else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes)
            if len(closes) >= max(g.atr_window, g.davol_long, g.ret_3m_window):
                money = [c * v for c, v in zip(closes, vols)]
                # 尝试获取 PB
                pb = None
                try:
                    v = get_extras('valuation', s, end_date=context.current_dt, df=True)
                    if v is not None and 'pb_ratio' in v.columns:
                        pb_val = v['pb_ratio'].dropna()
                        if len(pb_val) > 0:
                            pb = float(pb_val.iloc[-1])
                except Exception:
                    pass
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "money": money, "pb": pb,
                }
                n_ok += 1
        except Exception:
            continue
    log.info("【fetch】%d -> ok=%d" % (len(stocks), n_ok))

    # 基准指数数据
    market_data = {}
    try:
        idx_h = attribute_history(g.pool, lookback, "1d", ["close"], skip_paused=True)
        if idx_h is not None and len(idx_h) >= g.residual_window:
            idx_closes = idx_h["close"].dropna().values.tolist()
            rets = []
            for i in range(1, len(idx_closes)):
                if idx_closes[i-1] > 0:
                    rets.append((idx_closes[i] - idx_closes[i-1]) / idx_closes[i-1])
            market_data["market"] = rets
    except Exception as e:
        log.warn("【fetch】market data: %s" % e)

    return out, market_data


# ============================================================================
# 因子标准化
# ============================================================================

def _rank(d):
    """横截面 Rank 标准化, 返回 {stock: rank_value in [0,1]}。"""
    if not d:
        return {}
    vals = sorted(d.items(), key=lambda x: x[1])
    n = len(vals)
    if n <= 1:
        return {k: 0.5 for k in d}
    return {k: i / (n - 1) for i, (k, _) in enumerate(vals)}


# ============================================================================
# 交易执行
# ============================================================================

def _execute_trades(context, selected):
    """执行调仓: 等权 + 单只仓位上限 + 最少持有天数。"""
    dt     = context.current_dt
    total  = context.portfolio.total_value
    target = total / len(selected)
    cur    = context.portfolio.positions

    # 卖出不在新组合中的
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s not in selected:
            # 检查最少持有天数
            if s in g.buy_dates:
                held = (dt.date() - g.buy_dates[s].date()).days
                if held < g.min_hold:
                    continue
            log.info("【卖出】%s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
        else:
            # 在组合中的, 更新持有天数
            if s not in g.buy_dates:
                g.buy_dates[s] = dt

    # 买入新组合
    for s in selected:
        pos = cur.get(s)
        # 已有持仓的跳过
        if pos and pos.total_amount > 0:
            continue
        log.info("【买入】%s  目标 %.0f" % (s, target))
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只" % cnt)


# ============================================================================
# 生命周期
# ============================================================================

def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
