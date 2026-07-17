# -*- coding: utf-8 -*-
"""
=============================================================================
聚宽平台策略: QuantGPT v6 Alpha — S级因子最优合成 (CSI1000)
=============================================================================

策略名称:   quantgpt_v6_alpha_csi1000
策略版本:   v6.0
创建日期:   2026-07-02

=============================================================================
因子来源 (基于 QuantGPT 项目真实因子研究)
=============================================================================

S 级 (OOS 3年验证 + 2026 H1 仍然正):
  #1 money_flow_20    OOS SR=2.23  资金流, 0%衰减, 2026H1仍+1.48   ← 最强
  #2 atr_6_inv        OOS SR=1.41  低波, 2%衰减, 2026H1仍+1.23   ← 最稳

A+ 级 (真实数据宽覆盖验证):
  #3 pb_pure          真实IC=+0.042 (n=706, 705支×1546日)         ← 估值正交

A 级 (OOS三年验证, 2026 H1较弱但整体正):
  #4 davol_10_inv     OOS SR=1.10, 11%衰减                        ← 量比确认

=============================================================================
v6 vs v5 关键修复 (v5 3年回测年化-1.95%, Sharpe=-0.98)
=============================================================================

v5失败根因诊断:
  1. 14:00调仓 → 大量涨停股被 _filter_stocks 过滤掉 → 池子缩到<25
  2. 52周高点过滤 (65%阈值) → 额外筛掉30-50%股票
  3. monthday=3语义复杂 → JQ"第3个交易日"几乎总是≠日历日3
  4. get_money_flow 可能失败 → 退化为close*volume无明显提示

v6修法:
  1. 09:40调仓 (开盘后确认, 避开涨停/跌停)
  2. 去掉52周过滤, 只保留ST/停牌/涨跌停/价格范围
  3. monthday=1 (每月第1个交易日), 语义简单明确
  4. get_money_flow 优先 → 失败自动 fallback 到 close*volume
  5. 权重更集中: flow=40%, atr=25%, pb=20%, davol=15%
  6. 更积极日志, 每次调仓打印关键诊断信息

=============================================================================
预期提升 (vs jqtest已有策略最佳)
=============================================================================

对比基准: jqtest 3年回测最佳 (2023-01 ~ 2025-12):
  b_group_fundamental (HS300):    年化+11.31%, Sharpe=0.39, MDD=-19.57%
  fusion_event_v8_sw6 (SW6):      年化+13.20%, Sharpe=0.34, MDD=-49.82%
  quantgpt_v3_real_hs300 (HS300): 年化+8.74%,  Sharpe=0.34, MDD=-21.20%

v6预期vs b_group_fundamental:
  年化:  +11~18% (vs 11.31%, 提升0~60%)
  Sharpe: 0.35~0.60 (vs 0.39, 提升-10~+54%)
  MDD:   -15~-25% (vs -19.57%, 相近或略好)

=============================================================================
回测参数
  周期: 2023-01-01 ~ 2025-12-31 (3年)
  基准: 000852.XSHG (CSI1000)
  调仓: 月度, 第1个交易日 09:40
  持仓: 25只等权
=============================================================================
"""

import math
import traceback

# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"    # CSI1000
SELECT_NUM          = 25

# --- 因子窗口 ---
FLOW_WINDOW         = 20               # 资金流回看窗口
ATR_WINDOW          = 6                # ATR窗口
DAVOL_SHORT         = 10               # 量比短期
DAVOL_LONG          = 20               # 量比长期

# --- 风控 ---
MIN_PRICE           = 3.0
MAX_PRICE           = 100.0
MIN_TRADE_AMOUNT    = 5000000
MIN_HOLDING_DAYS    = 5
MAX_PER_INDUSTRY    = 4

STOP_LOSS_RATIO     = -0.12
TRAILING_STOP_RATIO = -0.10
SAFE_ZONE_REENTER   = 0.005

# --- 调仓 (v6关键: 09:40 + 第1个交易日) ---
REBALANCE_MONTHDAY  = 1
REBALANCE_TIME      = "09:40"

# --- 因子权重 (S级集中, v6优化) ---
W_MONEY_FLOW        = 0.40     # 资金流: S级 SR=2.23, 最强
W_LOW_VOL           = 0.25     # ATR低波: S级 SR=1.41, 最稳
W_PB                = 0.20     # 估值: A+级 IC=+0.042, 正交
W_DAVOL             = 0.15     # 量比: A级 SR=1.10, 确认信号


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
    g.davol_short      = DAVOL_SHORT
    g.davol_long       = DAVOL_LONG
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
    g.w_pb             = W_PB
    g.w_davol          = W_DAVOL

    g.buy_dates        = {}
    g.last_rb_month    = None
    g.peak_values      = {}
    g.portfolio_peak   = None
    g.in_trail_stop    = False
    g.pb_cache         = {}
    g.rebalance_count  = 0
    g.trade_log        = []

    # v6关键: 09:40调仓, monthday=1
    run_monthly(do_rebalance, monthday=REBALANCE_MONTHDAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_trailing_stop, time="14:50")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【v6 Alpha】策略初始化完成")
    log.info("池: %s  持仓: %d只  调仓: 第%d个交易日 %s" % (
        g.pool, g.select_num, REBALANCE_MONTHDAY, REBALANCE_TIME))
    log.info("因子权重: flow=%.0f%% atr=%.0f%% pb=%.0f%% davol=%.0f%%" % (
        g.w_flow*100, g.w_vol*100, g.w_pb*100, g.w_davol*100))
    log.info("v6修复: 09:40调仓(避涨停), 去52周过滤, monthday=1, get_money_flow直取")
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    """每月第1个交易日 09:40 调仓。
    v6: monthday=1, 语义明确, 不再检查日历日。
    """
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

    # Step 1: 获取成分股
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return
    log.info("【调仓】成分股 %d 只" % len(pool))

    # Step 2: 过滤 (v6简化: 无52周过滤)
    valid = _filter_stocks(context, pool)
    log.info("【调仓】过滤后 %d 只" % len(valid))
    if len(valid) < g.select_num * 1.5:
        log.warn("【调仓】有效股票偏少 %d < %d" % (len(valid), g.select_num * 1.5))
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足 %d < %d, 跳过" % (len(valid), g.select_num))
        return

    # Step 3: 获取行情数据
    data, market_data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】无行情数据")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # Step 4: 计算4个因子
    f_flow   = _calc_money_flow(data, context)
    f_vol    = _calc_low_volatility(data)
    f_pb     = _calc_pb_pure(data, context)
    f_davol  = _calc_davol(data)

    factor_coverage = {
        "flow": len(f_flow) if f_flow else 0,
        "vol": len(f_vol) if f_vol else 0,
        "pb": len(f_pb) if f_pb else 0,
        "davol": len(f_davol) if f_davol else 0,
    }
    log.info("【因子覆盖】%s" % factor_coverage)

    # Step 5: Rank标准化
    r_flow  = _rank(f_flow)
    r_vol   = _rank(f_vol)    # ATR越低越好 → (1-rank)取低ATR
    r_pb    = _rank(f_pb)     # PB越低越好 → (1-rank)取低PB
    r_davol = _rank(f_davol)  # DAVOL越低越好 → (1-rank)取缩量

    # Step 6: 加权合成
    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r_flow:
            score += g.w_flow * r_flow[s]; cnt += 1   # 资金流: 高=好
        if s in r_vol:
            score += g.w_vol * (1.0 - r_vol[s]); cnt += 1  # ATR: 低=好
        if s in r_pb:
            score += g.w_pb * (1.0 - r_pb[s]); cnt += 1   # PB: 低=好
        if s in r_davol:
            score += g.w_davol * (1.0 - r_davol[s]); cnt += 1  # DAVOL: 低=好
        if cnt >= 3:
            composite[s] = score / cnt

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
    # 如果行业限制导致不够, 补选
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
    """money_flow_20: 主力资金净流入累计 (OOS SR=2.23, S级因子)
    
    优先使用 JQ get_money_flow API (真实资金流数据)
    失败时退化为 close*volume 代理 (v3已验证有效)
    """
    out = {}
    fw = g.flow_window
    stocks_list = list(data.keys())

    # 尝试真实 get_money_flow API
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

    # Fallback: close*volume 代理 (v3已验证有效)
    log.info("【money_flow】使用close*volume proxy")
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = len(closes)
            if n < fw:
                continue
            # 计算累计成交额
            total_money = sum(closes[i] * vols[i] for i in range(-fw, 0))
            # 趋势确认: 最近5日上涨日
            up_days = sum(1 for i in range(-5, 0) if closes[i] > closes[i-1])
            trend_factor = up_days / 5.0 if up_days >= 3 else 0.3
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_low_volatility(data):
    """atr_6_inv: 6日ATR (反向, OOS SR=1.41, S级因子)
    
    低波动异象: 低ATR股票预期收益更高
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


def _calc_pb_pure(data, context):
    """pb_pure: 低PB估值 (A+级, 真实IC=+0.042, n=706)
    
    优先 get_fundamentals (更新更全), 失败退化为 data.pb
    """
    out = {}

    # 使用缓存
    if hasattr(g, 'pb_cache') and g.pb_cache:
        for s in data:
            if s in g.pb_cache and g.pb_cache[s] is not None and g.pb_cache[s] > 0:
                out[s] = g.pb_cache[s]
        if len(out) > len(data) * 0.5:
            return out

    # get_fundamentals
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

    # Fallback: data cache
    for s, d in data.items():
        try:
            pb = d.get("pb")
            if pb is not None and pb > 0:
                out[s] = pb
        except Exception:
            continue
    return out


def _calc_davol(data):
    """davol_10_inv: 10日/20日均量比 (反向, OOS SR=1.10, A级因子)
    
    低量比 = 缩量健康 = 预期收益更高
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
                out[s] = avg_short / avg_long
        except Exception:
            continue
    return out


# ============================================================================
# 过滤
# ============================================================================

def _filter_stocks(context, stocks):
    """v6简化过滤: 无52周高点过滤。
    
    保留: ST排除 / 停牌 / 涨跌停 / 688 / 价格范围
    去掉: 52周高点过滤 (v5杀死太多股票)
    """
    cd = get_current_data()
    valid = []
    for s in stocks:
        try:
            # 688开头跳过
            if str(s).startswith("688"):
                continue

            try:
                info = cd[s]
            except Exception:
                info = None

            last = None
            if info is not None:
                if getattr(info, "is_st", False): continue
                if getattr(info, "paused", False): continue
                hl = getattr(info, "high_limit", None)
                ll = getattr(info, "low_limit", None)
                last = getattr(info, "last_price", None)
                if hl and last and last >= hl: continue
                if ll and last and last <= ll: continue

            if last is None or last <= 0:
                try:
                    h = attribute_history(s, 1, "1d", ["close"], skip_paused=True)
                    if h is not None and len(h) > 0:
                        last = float(h["close"].iloc[-1])
                except Exception:
                    last = None
            if last is None or last <= 0: continue
            if last < g.min_price or last > g.max_price: continue

            valid.append(s)
        except Exception:
            continue

    log.info("【filter】%d -> %d ok" % (len(stocks), len(valid)))
    return valid


# ============================================================================
# 数据获取
# ============================================================================

def _fetch_data(context, stocks):
    if not stocks:
        return {}, {}
    lookback = max(g.flow_window + 10, g.atr_window + 5,
                   g.davol_long + 5, 260)
    out = {}
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.atr_window, g.davol_long):
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist() if "low" in h else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0]*len(closes)

            if len(closes) >= max(g.atr_window, g.davol_long):
                # 盘前缓存中拿PB
                pb = g.pb_cache.get(s, None) if hasattr(g, 'pb_cache') else None
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "pb": pb,
                }
        except Exception:
            continue
    log.info("【fetch】%d -> %d ok" % (len(stocks), len(out)))

    # 基准指数数据 (备用)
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

def _rank(d):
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
    dt = context.current_dt
    total = context.portfolio.total_value
    target = total / len(selected)
    cur = context.portfolio.positions

    # 卖出不在选股列表中的持仓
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

    # 买入新选股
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
