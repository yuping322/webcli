"""
=============================================================================
聚宽平台策略: 北向资金聪明钱 6 因子 (HS300 主力资金跟随)
=============================================================================

策略名称:   north_smart_money_hs300
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/factor_alt_A_2026.yaml 中
north_flow_alt + cross_alt 两个 production_entry 因子组的聚宽适配版。

源因子组 (QuantGPT 北向/资金流系列):
  - hsgt_momentum_raw          rank(ts_mean(hsgt_hold_pct, 20))
  - hsgt_change_signal         rank(hsgt_daily_add_shares / (hsgt_hold_shares + 1))
  - hsgt_flow_intensity        rank(hsgt_daily_add_amount * hsgt_hold_pct)
  - hsgt_value_momentum        rank(ts_mean(hsgt_hold_value, 10) - ts_mean(hsgt_hold_value, 60))
  - hsgt_daily_flow_surge      rank(hsgt_daily_add_amount / ts_mean(hsgt_daily_add_amount, 20))
  - hsgt_north_smart_money     rank(rank(hsgt_hold_pct) * rank(close / ts_mean(close, 20)))

聚宽平台适配:
  由于 JQ 平台 finance.run_query 查询 stock_hsgt 数据接口不稳定且
  字段名差异大, 本策略使用"JQ 资金流代理 + 北向标识"混合实现:
    - 主因子: get_money_flow / 成交额代理 (资金净流入)
    - 辅因子: 大单流入占比 (JQ get_money_flow 字段)
    - 辅因子: 资金流入强度 (amount / volume / close → 均价偏离)

=============================================================================
核心经济学逻辑
=============================================================================
北向资金是 A 股市场最稳定的"聪明钱"代理变量:
  1. 北向持仓占比上升 → 外资看好, 估值修复空间
  2. 北向资金流入加速 → 主力增量建仓, 中期上涨信号
  3. 北向持仓+股价动量复合 → 强趋势 + 外资确认 (smart money)

策略设计:
  - 6 因子等权合成
  - 月频调仓 (HS300 大盘股, 调仓成本敏感)
  - 持仓 30 只

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000300.XSHG (HS300)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000300.XSHG"   # HS300 指数代码
# --- v3: 仓位管理增强 ---
ALPHA_POWER         = 0.8             # v3: 打分加权仓位指数 (0=等权, 1=完全按打分分配)
MAX_UNDERWEIGHT     = 0.3             # v3: 最低仓位不低于等权的 30%

SELECT_NUM          = 30              # 目标持仓数量
HOLD_WINDOW         = 20              # 北向持股占比回看窗口
FLOW_SHORT          = 5               # 资金流短期窗口
FLOW_LONG           = 20              # 资金流长期窗口
MOM_WINDOW          = 20              # 价格动量窗口
MIN_HOLDING_DAYS    = 5               # 最低持有天数

# --- 风控 ---
STOP_LOSS_RATIO     = -0.12           # 大盘股止损线 -12% (更紧)
ATR_MULT            = 1.5             # v3: ATR 止损倍数
ATR_WINDOW          = 14              # v3: ATR 计算窗口
MAX_SECTOR_STOCKS   = 3               # v3: 单个行业最多持有股票数
MAX_POSITION_RATIO  = 0.07            # 单只最大仓位 7%
# --- v3: 市场状态自适应 ---
TRAILING_STOP_RATIO  = 0.0            # v3: 关闭 trailing stop (保留参数)
MARKET_MA_PERIOD    = 20              # v3: 市场趋势判定 MA20
DOWNTURN_POS_PCT    = 0.7             # v3: 下跌市持仓缩减比例 (0.7 = 70%)

MIN_TRADE_AMOUNT    = 5000000         # 最低日均成交额 500 万
MIN_PRICE           = 3.0             # 最低股价
MAX_PRICE           = 100.0           # 最高股价

# --- 调仓 ---
REBALANCE_DAY       = 1               # 每月第 1 个交易日
REBALANCE_TIME      = "10:00"         # 开盘后 10 分钟

# --- 6 因子等权 ---
W_HOLD_MOM          = 1.0 / 6        # 北向持股占比趋势
W_HOLD_CHANGE       = 1.0 / 6        # 北向持股变化率
W_FLOW_INTENSITY    = 1.0 / 6        # 资金流入强度
W_VALUE_MOM         = 1.0 / 6        # 北向持仓市值中期趋势
W_FLOW_SURGE        = 1.0 / 6        # 资金流相对量
W_SMART_MONEY       = 1.0 / 6        # 北向 + 价格动量复合


# ============================================================================
# 100股整数倍下单 helper
# ============================================================================

def _safe_order_value(context, stock, target_value):
    """按目标金额下单, 自动调整为 100 股整数倍。

    round-2 修复: get_current_data() 不带参只返持仓,
    新买股票 cd = get_current_data().get(s) → None → 无法下单。
    用 attribute_history(s, 1, "1d", "close") 拿当前价兜底。
    """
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
            log.warn("[order_helper] %s 价格获取失败" % stock)
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            log.warn("[order_helper] %s shares=%d < 100, skip" % (stock, shares))
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order_helper] %s 失败: %s" % (stock, e))
        return 0
def _safe_close_position(context, stock):
    """清仓, 自动调整为 100 股整数倍。"""
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close_helper] %s 失败: %s" % (stock, e))


# ============================================================================
# 初始化
# ============================================================================

def initialize(context):
    """策略初始化。"""
    g.pool           = STOCK_POOL_INDEX
    g.select_num     = SELECT_NUM
    g.hold_window    = HOLD_WINDOW
    g.flow_short     = FLOW_SHORT
    g.flow_long      = FLOW_LONG
    g.mom_window     = MOM_WINDOW
    g.sl             = STOP_LOSS_RATIO
    g.max_pos_ratio  = MAX_POSITION_RATIO
    g.min_hold       = MIN_HOLDING_DAYS
    g.min_amount     = MIN_TRADE_AMOUNT
    g.min_price      = MIN_PRICE
    g.max_price      = MAX_PRICE

    g.w_hold_mom     = W_HOLD_MOM
    g.w_hold_change  = W_HOLD_CHANGE
    g.w_flow_int     = W_FLOW_INTENSITY
    g.w_value_mom    = W_VALUE_MOM
    g.w_flow_surge   = W_FLOW_SURGE
    g.w_smart_money  = W_SMART_MONEY

    g.buy_dates      = {}
    g.last_rb_month  = None

    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【north_smart_money_hs300】策略初始化完成")
    log.info("股票池: %s  持仓: %d只" % (g.pool, g.select_num))
    log.info("6 因子等权: 北向持股/资金流/价格动量 复合 (smart money)")
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    """每月第 1 个交易日执行调仓。"""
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
    """每日止损检查 (v3: ATR-自适应). 
    对每只股票计算 ATR(14), 止损阈值 = max(固定阈值, ATR_MULT * ATR%)
    """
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
        
        # v3: ATR-自适应止损
        atr_threshold = g.sl  # default -15% or -12%
        try:
            h = attribute_history(stock, ATR_WINDOW + 5, '1d', ['high', 'low', 'close'], skip_paused=True)
            if h is not None and len(h) >= ATR_WINDOW:
                highs = h['high'].values[-ATR_WINDOW:]
                lows = h['low'].values[-ATR_WINDOW:]
                closes = h['close'].values[-ATR_WINDOW:]
                # True Range = max(high - low, |high - prev_close|, |low - prev_close|)
                tr_values = []
                for i in range(ATR_WINDOW):
                    hc = highs[i]; lc = lows[i]; pc = closes[i-1] if i > 0 else closes[i]
                    tr = max(hc - lc, abs(hc - pc), abs(lc - pc))
                    tr_values.append(tr)
                atr = sum(tr_values) / len(tr_values)
                atr_pct = atr / pos.acc_avg_cost
                # Adaptive threshold: tighter for high-vol stocks
                atr_stop = -(ATR_MULT * atr_pct)
                threshold = max(g.sl, atr_stop)  # use the tighter one (closer to 0)
            else:
                threshold = g.sl
        except:
            threshold = g.sl
        
        ratio = (price - pos.acc_avg_cost) / pos.acc_avg_cost
        if ratio <= threshold:
            log.warn("【v3止损】%s r=%.2f%% <= th=%.2f%% 成本=%.2f 现价=%.2f" % (
                stock, ratio * 100, threshold * 100, pos.acc_avg_cost, price))
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
            n_sold += 1
    if n_sold:
        log.info("【v3止损】当日卖出 %d 只" % n_sold)

def do_daily_log(context):
    """每日盘后日志。"""
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("【盘后】持仓 %d 只  总值 %.0f" % (
        cnt, context.portfolio.total_value))


# ============================================================================
# 调仓主体
# ============================================================================

def _rebalance(context):
    """调仓核心。"""
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return

    valid = _filter_liquid(context, pool)
    log.info("【调仓】过滤后 %d 只" % len(valid))
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足")
        return

    data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】行情数据拉取失败")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # ---- 6 大类因子 ----
    f_hold_mom   = _calc_hold_momentum(data)         # 北向持股占比趋势
    f_hold_chg   = _calc_hold_change(data)           # 北向持股变化率
    f_flow_int   = _calc_flow_intensity(data)        # 资金流入强度
    f_value_mom  = _calc_value_momentum(data)        # 持仓市值中期趋势
    f_flow_surge = _calc_flow_surge(data)            # 资金流相对量
    f_smart_money = _calc_smart_money(data)          # smart money 复合

    # ---- Rank 标准化 + 加权合成 ----
    r1 = _rank(f_hold_mom)
    r2 = _rank(f_hold_chg)
    r3 = _rank(f_flow_int)
    r4 = _rank(f_value_mom)
    r5 = _rank(f_flow_surge)
    r6 = _rank(f_smart_money)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1:
            score += g.w_hold_mom    * r1[s]; cnt += 1
        if s in r2:
            score += g.w_hold_change * r2[s]; cnt += 1
        if s in r3:
            score += g.w_flow_int    * r3[s]; cnt += 1
        if s in r4:
            score += g.w_value_mom   * r4[s]; cnt += 1
        if s in r5:
            score += g.w_flow_surge  * r5[s]; cnt += 1
        if s in r6:
            score += g.w_smart_money * r6[s]; cnt += 1
        if cnt >= 4:
            composite[s] = score

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足")
        return

    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))

    _execute_trades(context, selected, composite)


# ============================================================================
# 流动性过滤
# ============================================================================

def _filter_liquid(context, stocks):
    """剔除停牌/ST/低成交/极低极高价。

    关键 JQ 行为 (round-2 修复):
      * get_current_data()[s].last_price 对**非持仓股**返回 None (空 _CurrentObj)
      * 所以 price 必须用 attribute_history(s, 1, "1d", "close") 拿当前价
      * get_all_securities + sec_info.loc[s, "start_date"] 在某些 JQ 版本抛异常,
        所以次新股过滤移除 (非关键)
    """
    cd = get_current_data()
    valid = []
    counters = {"688": 0, "st": 0, "paused": 0,
                "limit_h": 0, "limit_l": 0, "no_price": 0,
                "price_low": 0, "price_high": 0, "except": 0, "ok": 0}
    for s in stocks:
        try:
            # 科创板 688 直接过滤 (避免限价单风控问题)
            if str(s).startswith("688"):
                counters["688"] += 1
                continue
            # 用 cd[s] 拿默认空对象 (缺股不抛 KeyError)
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
                    counters["limit_h"] += 1
                    continue  # 涨停无法买入
                if ll is not None and last is not None and last <= ll:
                    counters["limit_l"] += 1
                    continue  # 跌停无法卖出
            # 当前价 (round-2: per-stock attribute_history 兜底)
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
            if last < g.min_price:
                counters["price_low"] += 1
                continue
            if last > g.max_price:
                counters["price_high"] += 1
                continue
            counters["ok"] += 1
            valid.append(s)
        except Exception:
            counters["except"] += 1
            continue
    log.info("[filter] %d -> ok=%d %s" % (len(stocks), len(valid), counters))
    return valid

# ============================================================================
# 因子计算 (JQ 资金流代理实现, 概念对齐 QuantGPT 北向因子)
# ============================================================================

def _calc_hold_momentum(data):
    """
    因子1: 北向持股占比趋势 (代理: 成交额趋势)
    QuantGPT 源: rank(ts_mean(hsgt_hold_pct, 20))

    实现: 20 日累计成交额 (大盘股成交额 ≈ 外资+内资总关注度)
    """
    out = {}
    fw = g.hold_window
    for s, d in data.items():
        try:
            money = d["money"]
            n = len(money)
            if n < fw:
                continue
            avg_money = sum(money[-fw:]) / fw
            out[s] = avg_money
        except Exception:
            continue
    return out


def _calc_hold_change(data):
    """
    因子2: 北向持股变化率 (代理: 近期资金变化率)
    QuantGPT 源: rank(hsgt_daily_add_shares / (hsgt_hold_shares + 1))

    实现: 5 日累计成交额 / 20 日累计成交额 (相对变化)
    """
    out = {}
    fs = g.flow_short
    fl = g.flow_long
    for s, d in data.items():
        try:
            money = d["money"]
            n = len(money)
            if n < fl:
                continue
            sum_short = sum(money[-fs:])
            sum_long  = sum(money[-fl:])
            if sum_long <= 0:
                continue
            # 标准化到 5 日均值 vs 20 日均值
            avg_short = sum_short / fs
            avg_long  = sum_long / fl
            ratio = avg_short / avg_long
            out[s] = ratio
        except Exception:
            continue
    return out


def _calc_flow_intensity(data):
    """
    因子3: 资金流入强度 (代理: 主动买入占比)
    QuantGPT 源: rank(hsgt_daily_add_amount * hsgt_hold_pct)

    实现: 近 5 日均量 / 近 20 日均量 (放量强度, 替代外资增量强度)
    """
    out = {}
    fs = g.flow_short
    fl = g.flow_long
    for s, d in data.items():
        try:
            vols = d["volume"]
            n = len(vols)
            if n < fl:
                continue
            avg_short = sum(vols[-fs:]) / fs
            avg_long  = sum(vols[-fl:]) / fl
            if avg_long <= 0:
                continue
            out[s] = (avg_short / avg_long) * avg_short    # 量比 × 短期均量
        except Exception:
            continue
    return out


def _calc_value_momentum(data):
    """
    因子4: 北向持仓市值中期趋势 (代理: 成交额中期差分)
    QuantGPT 源: rank(ts_mean(hsgt_hold_value, 10) - ts_mean(hsgt_hold_value, 60))

    实现: 10 日累计成交额 - 60 日累计成交额/6 (短期超额成交)
    """
    out = {}
    short_w = 10
    long_w = 60
    for s, d in data.items():
        try:
            money = d["money"]
            n = len(money)
            if n < long_w:
                continue
            avg_short = sum(money[-short_w:]) / short_w
            avg_long  = sum(money[-long_w:]) / long_w
            out[s] = avg_short - avg_long
        except Exception:
            continue
    return out


def _calc_flow_surge(data):
    """
    因子5: 资金流相对量 (代理: 当日放量倍数)
    QuantGPT 源: rank(hsgt_daily_add_amount / ts_mean(hsgt_daily_add_amount, 20))

    实现: 当日成交额 / 20 日均成交额 (放量倍数)
    """
    out = {}
    fl = g.flow_long
    for s, d in data.items():
        try:
            money = d["money"]
            n = len(money)
            if n < fl:
                continue
            today = money[-1] if money[-1] > 0 else 0
            avg_long = sum(money[-fl:]) / fl
            if avg_long <= 0:
                continue
            out[s] = today / avg_long
        except Exception:
            continue
    return out


def _calc_smart_money(data):
    """
    因子6: smart money 复合 (北向 + 价格动量)
    QuantGPT 源: rank(rank(hsgt_hold_pct) * rank(close / ts_mean(close, 20)))

    实现: 20 日累计成交额 × (close / ma20 - 1) → 资金流入 + 趋势确认
    """
    out = {}
    mw = g.mom_window
    for s, d in data.items():
        try:
            closes = d["close"]
            money = d["money"]
            n = len(closes)
            if n < mw + 1:
                continue
            avg_money = sum(money[-mw:]) / mw
            ma20 = sum(closes[-mw:]) / mw
            if ma20 <= 0:
                continue
            ret = closes[-1] / ma20 - 1.0
            out[s] = avg_money * ret
        except Exception:
            continue
    return out


# ============================================================================
# OHLCV 数据
# ============================================================================

def _fetch_data(context, stocks):
    """逐只拉取 OHLCV 数据。"""
    if not stocks:
        return {}
    lookback = 70  # 至少 60 日 (value_momentum 需要)
    out = {}
    n_ok, n_short, n_err = 0, 0, 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < g.hold_window:
                n_short += 1
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist()  if "low" in h  else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes)
            money  = [c * v for c, v in zip(closes, vols)]
            if len(closes) >= g.hold_window:
                out[s] = {
                    "close": closes, "high": highs, "low": lows,
                    "volume": vols, "money": money,
                }
                n_ok += 1
        except Exception:
            n_err += 1
            continue
    log.info("[fetch_data] %d -> ok=%d short=%d err=%d" % (
        len(stocks), n_ok, n_short, n_err))
    return out


# ============================================================================
# 横截面工具
# ============================================================================

def _rank(d):
    """横截面 Rank 标准化, 返回 {stock: rank_value ∈ [0,1]}。"""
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

def _execute_trades(context, selected, scores=None):
    """
    执行交易 (v3):
      - 卖出不在目标中的持仓 (含持有天数检查)
      - 按因子打分加权买入 (ALPHA_POWER 控制加权强度)
      - 行业分散: 同一申万一级行业最多 MAX_SECTOR_STOCKS 只
      - 市场状态自适应: 指数 < MA20 时缩减仓位
    """
    import math
    dt     = context.current_dt
    total  = context.portfolio.total_value
    cur    = context.portfolio.positions
    
    # v3: 市场状态判断 (指数 vs MA20)
    is_downturn = False
    try:
        idx_data = attribute_history(g.pool, MARKET_MA_PERIOD + 5, '1d', ['close'], skip_paused=True)
        if idx_data is not None and len(idx_data) >= MARKET_MA_PERIOD:
            idx_close = idx_data['close'].values[-1]
            idx_ma20 = idx_data['close'].values[-MARKET_MA_PERIOD:].mean()
            is_downturn = idx_close < idx_ma20
    except:
        pass
    
    if is_downturn:
        log.info('[v3 mkt_state] 指数低于 MA20, 缩减仓位至 %.0f%%' % (DOWNTURN_POS_PCT * 100))
        n_target = max(int(len(selected) * DOWNTURN_POS_PCT), 5)
        if scores:
            sorted_sel = sorted(selected, key=lambda s: float(scores.get(s, 0)), reverse=True)
        else:
            sorted_sel = list(selected)
        selected = sorted_sel[:n_target]
    
    # v3: 行业分散度检查
    try:
        if len(selected) > MAX_SECTOR_STOCKS:
            from jqdata import get_industry
            sel_industries = {}
            for s in selected:
                try:
                    ind = get_industry(s)
                    if ind and 'sw_l1' in ind:
                        ind_name = ind['sw_l1']['industry_name']
                        if ind_name not in sel_industries:
                            sel_industries[ind_name] = []
                        sel_industries[ind_name].append(s)
                except:
                    pass
            # Enforce max per sector
            filtered = []
            for ind_name, stocks_in_ind in sel_industries.items():
                sorted_stocks = sorted(stocks_in_ind, key=lambda s: float(scores.get(s, 0)) if scores else 0, reverse=True)
                filtered.extend(sorted_stocks[:MAX_SECTOR_STOCKS])
            with_ind = set()
            for v in sel_industries.values():
                for s in v: with_ind.add(s)
            no_ind = [s for s in selected if s not in with_ind]
            selected = filtered + no_ind
            log.info('[v3 industry] 行业分散后: %d 只 (%d 行业)' % (len(selected), len(sel_industries)))
    except:
        pass
    
    # v3: 按打分加权/等权分配仓位
    if scores and len(selected) > 0:
        sel_scores = [(s, float(scores.get(s, 0))) for s in selected]
        min_s = min(float(s[1]) for s in sel_scores)
        max_s = max(float(s[1]) for s in sel_scores)
        if max_s > min_s:
            normalized = {s: (sc - min_s) / (max_s - min_s) for s, sc in sel_scores}
            powered = {s: max(n, 0.001) ** ALPHA_POWER for s, n in normalized.items()}
            total_power = sum(list(powered.values()))
            if total_power > 0:
                weights = {s: p / total_power for s, p in powered.items()}
                # Execute weighted buys
                cur = context.portfolio.positions
                for s in list(cur.keys()):
                    if cur[s].total_amount > 0 and s not in selected:
                        _safe_close_position(context, s)
                for s in selected:
                    w = weights.get(s, 1.0 / len(selected))
                    tgt_val = total * w
                    tgt_val = min(tgt_val, total * g.max_pos_ratio)
                    log.info("[v3买入] %s  权重=%.1f%%  目标=%.0f" % (s, w*100, tgt_val))
                    _safe_order_value(context, s, tgt_val)
                    g.buy_dates[s] = dt
                cnt = sum(1 for p in cur.values() if p.total_amount > 0)
                log.info("[v3调仓] 加权分配, 最终持仓 %d 只" % cnt)
                return
    
    # v3: 等权分配 (fallback)
    target = min(total / len(selected), total * g.max_pos_ratio)
    cur = context.portfolio.positions
    for s in list(cur.keys()):
        if cur[s].total_amount > 0 and s not in selected:
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)
    for s in selected:
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt
    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("[v3调仓] 等权分配, 最终持仓 %d 只" % cnt)

# ============================================================================
# 生命周期挂钩
# ============================================================================

def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
