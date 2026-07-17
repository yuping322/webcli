"""
=============================================================================
聚宽平台策略: 资金流 + 低波 + 量价波动 三因子 (CSI1000 OOS 高稳定)
=============================================================================

策略名称:   moneyflow_atr_davol_csi1000
策略版本:   v2.0 (低风险优化: trailing stop + 双周调仓 + 单只仓位降低)
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 output/USABLE_FACTORS_REPORT.md 中经过
"IS(2024) + OOS(2025) + OOS(2026 H1)" 三段时间稳定性验证的 Top 3 因子
(按 OOS 平均 Sharpe 排序, 全部衰减 < 11%)。

源因子 (QuantGPT 因子簇分析):
  #1 money_flow_20    OOS Sharpe 2.23   资金流, 衰减 0%,  三年最强
  #2 atr_6            OOS Sharpe 1.41   ATR波动率, 衰减 2%,  三年最稳定
  #3 davol_10         OOS Sharpe 1.10   量价波动, 衰减 11%, 量比指标

聚宽平台适配:
  - money_flow_20: 20 日累计主动买入额 (主动买 - 主动卖)
  - atr_6:         6 日真实波动幅度均值 (反向 → 低波)
  - davol_10:      10 日均量 / 20 日均量 (放量 → 趋势增强)

=============================================================================
核心经济学逻辑
=============================================================================
  1. 资金流因子: 主力资金净流入是超额收益最直接的领先指标
  2. 低波动因子: 低波动异象 (Bali et al. 2011) — 低风险调整后收益更高
  3. 量价波动因子: 放量突破 + 低历史波动率 = "启动期"信号

策略设计:
  - 资金流权重最高 (OOS Sharpe 2.23)
  - ATR/DAVOL 等权 (两个波动率类互为补充)
  - 月频调仓, 持仓 25 只

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000852.XSHG (CSI1000)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:35)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000 指数代码
SELECT_NUM          = 25              # 目标持仓数量
FLOW_WINDOW         = 20              # 资金流回看窗口
ATR_WINDOW          = 6               # ATR 计算窗口
DAVOL_SHORT         = 10              # 量比短期窗口
DAVOL_LONG          = 20              # 量比长期窗口
REVERSAL_WINDOW     = 5               # 反转 (短期涨幅) 窗口
MIN_HOLDING_DAYS    = 5               # 最低持有天数

# --- 风控 ---
STOP_LOSS_RATIO     = -0.15           # 个股止损线 -15%
MAX_POSITION_RATIO    = 0.05          # v2: 单只最大仓位 5% (原 8%, 降低单股风险)
TRAILING_STOP_RATIO   = -0.12         # v2: 组合从峰值回撤 -0.12 清仓
SAFE_ZONE_REENTER_PCT = 0.005         # v2: 距峰值 +0.5% 才解除空仓
MIN_TRADE_AMOUNT    = 5000000         # 最低日均成交额 500 万
MIN_PRICE           = 3.0             # 最低股价 (剔除仙股)
MAX_PRICE           = 100.0           # 最高股价

# --- 调仓 ---
REBALANCE_DAYS      = [1, 15]         # v2: 双周调仓 (1日, 15日) - 加速反应
REBALANCE_TIME      = "09:35"         # 开盘后 5 分钟

# --- 因子权重 ---
W_MONEY_FLOW        = 0.5             # 资金流因子权重 (最高)
W_LOW_VOL           = 0.25            # 低波动因子权重 (反向 ATR)
W_DAVOL             = 0.25            # 量价波动因子权重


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
    g.flow_window    = FLOW_WINDOW
    g.atr_window     = ATR_WINDOW
    g.davol_short    = DAVOL_SHORT
    g.davol_long     = DAVOL_LONG
    g.rev_window     = REVERSAL_WINDOW
    g.sl             = STOP_LOSS_RATIO
    g.max_pos_ratio  = MAX_POSITION_RATIO
    g.min_hold       = MIN_HOLDING_DAYS
    g.min_amount     = MIN_TRADE_AMOUNT
    g.min_price      = MIN_PRICE
    g.max_price      = MAX_PRICE

    g.w_flow         = W_MONEY_FLOW
    g.w_vol          = W_LOW_VOL
    g.w_davol        = W_DAVOL

    g.buy_dates      = {}              # stock -> buy_datetime
    g.last_rb_key    = None            # v2: 上次调仓 key (YYYYMMD)
    g.peak_value     = None            # v2: 组合峰值 (trailing stop 用)
    g.in_safe_zone   = False           # v2: 是否处于空仓避险状态

    # v2 组合级风控
    g.rb_days        = REBALANCE_DAYS
    g.trailing_stop  = TRAILING_STOP_RATIO
    g.safe_reentry   = SAFE_ZONE_REENTER_PCT

    # 定时任务 (v2: 双周调仓 + 组合级 trailing stop)
    run_monthly(do_rebalance, monthday=1,  time=REBALANCE_TIME)
    run_monthly(do_rebalance, monthday=15, time=REBALANCE_TIME)
    run_daily(do_portfolio_drawdown, time="14:30")  # v2
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【moneyflow_atr_davol_csi1000】策略初始化完成")
    log.info("股票池: %s  持仓: %d只" % (g.pool, g.select_num))
    log.info("因子: money_flow_20 (0.5) + -ATR_6 (0.25) + DAVOL10 (0.25)")
    log.info("=" * 60)


# ============================================================================
# 定时任务
# ============================================================================

def do_rebalance(context):
    """v2: 双周调仓 (每月 1/15 日) + 空仓期间不调。"""
    dt = context.current_dt
    if dt.day not in g.rb_days:
        return
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    if g.in_safe_zone:
        log.info("【do_rebalance】当前在空仓避险, 跳过调仓")
        return
    log.info("=" * 60)
    log.info("【调仓日】%s" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
        log.info("【调仓日】完成")
    except Exception as e:
        import traceback
        log.error("【调仓日】失败: %s" % e)
        log.error(traceback.format_exc())


def do_stop_loss(context):
    """每日止损。"""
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
            n_sold += 1
    if n_sold:
        log.info("【止损】当日卖出 %d 只" % n_sold)



def do_portfolio_drawdown(context):
    """v2: 组合级 trailing stop - 距峰值回撤超过阈值则全仓清仓避险。

    适用场景: 2026-05 中下旬小盘股大幅回调 (CSI1000 最大回撤 12-20%),
    月度调仓来不及反应。加组合级 trailing stop 后, 距峰值回撤
    超过阈值主动清仓, 锁住剩余收益, 等市场企稳再恢复持仓。

    解空仓条件: 组合价值回到峰值 + SAFE_ZONE_REENTER_PCT (避免反复进出)。
    """
    cur = context.portfolio.total_value
    if cur is None or cur <= 0:
        return
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        if cur >= g.peak_value * (1.0 + g.safe_reentry):
            log.info("【trailing_stop】解空仓 cur=%.0f peak=%.0f" % (cur, g.peak_value))
            g.in_safe_zone = False
        return
    dd = (cur - g.peak_value) / g.peak_value
    if dd <= g.trailing_stop:
        log.warn("【trailing_stop】触发! cur=%.0f peak=%.0f dd=%.2f%%, 全仓清仓" % (
            cur, g.peak_value, dd * 100))
        for stock in list(context.portfolio.positions.keys()):
            _safe_close_position(context, stock)
            g.buy_dates.pop(stock, None)
        g.in_safe_zone = True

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
        log.warn("【调仓】数据拉取失败")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # ---- 三因子计算 ----
    f_flow = _calc_money_flow(data)
    f_vol  = _calc_low_volatility(data)
    f_davol = _calc_davol(data)

    if not (f_flow and f_vol and f_davol):
        log.warn("【调仓】因子计算失败")
        return

    # ---- Rank 标准化 + 加权合成 ----
    r1 = _rank(f_flow)
    r2 = _rank(f_vol)
    r3 = _rank(f_davol)

    composite = {}
    for s in stocks:
        if s in r1 and s in r2 and s in r3:
            composite[s] = (
                g.w_flow  * r1[s] +
                g.w_vol   * r2[s] +
                g.w_davol * r3[s]
            )

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足")
        return

    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))

    _execute_trades(context, selected)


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
# 因子计算
# ============================================================================

def _calc_money_flow(data):
    """
    因子1: 资金流 (money_flow_20)
    QuantGPT 源: 20 日累计资金流入 (OOS Sharpe 2.23)

    实现: 20 日累计成交额 × (近5日涨幅 > 0 的天数占比)
    原理: 资金流入 + 价格趋势确认, 过滤"放量滞涨"的假信号
    """
    out = {}
    fw = g.flow_window
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            money  = d["money"]
            n = len(closes)
            if n < fw:
                continue
            # 20 日累计成交额
            total_money = sum(money[-fw:])
            # 近 5 日价格趋势确认 (5 日中 3 日以上收涨 → 趋势成立)
            up_days = sum(1 for i in range(-5, 0) if i + n >= 0 and closes[i] > closes[i - 1])
            trend_factor = up_days / 5.0 if up_days >= 3 else 0.0
            score = total_money * trend_factor
            if score > 0:
                out[s] = score
        except Exception:
            continue
    return out


def _calc_low_volatility(data):
    """
    因子2: 低波动 (反向 ATR_6)
    QuantGPT 源: atr_6 (OOS Sharpe 1.41, 最稳定)

    实现: ATR(6) = 近6日 (high-low)/close 的均值 → 反向 (越小越好)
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
            # ATR = mean( (high - low) / close )
            tr = []
            for i in range(-aw, 0):
                if closes[i] > 0:
                    tr.append((highs[i] - lows[i]) / closes[i])
            if not tr:
                continue
            atr = sum(tr) / len(tr)
            if atr > 0:
                # 反向: 越小 → 得分越高 (用 1/(1+ATR*100) 归一化)
                out[s] = 1.0 / (1.0 + atr * 100.0)
        except Exception:
            continue
    return out


def _calc_davol(data):
    """
    因子3: 量价波动 (DAVOL_10)
    QuantGPT 源: davol_10 = |5日均量 - 10日均量| / 10日均量 (OOS Sharpe 1.10)

    实现: 量比短期 / 量比长期 → 放量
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
            if avg_long <= 0:
                continue
            ratio = avg_short / avg_long
            if ratio > 0:
                out[s] = ratio
        except Exception:
            continue
    return out


# ============================================================================
# 数据获取
# ============================================================================

def _fetch_data(context, stocks):
    """逐只拉取 OHLCV 数据。"""
    if not stocks:
        return {}
    lookback = max(g.flow_window + 5, g.davol_long + 5, g.atr_window + 5, 30)
    out = {}
    n_ok, n_short, n_err = 0, 0, 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.flow_window, g.davol_long):
                n_short += 1
                continue
            closes = h["close"].dropna().values.tolist()
            highs  = h["high"].dropna().values.tolist() if "high" in h else closes
            lows   = h["low"].dropna().values.tolist()  if "low" in h  else closes
            vols   = h["volume"].dropna().values.tolist() if "volume" in h else [0] * len(closes)
            money  = [c * v for c, v in zip(closes, vols)]
            if len(closes) >= g.flow_window:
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

def _execute_trades(context, selected):
    """执行调仓: 等权 + 单只仓位上限。"""
    dt     = context.current_dt
    total  = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos_ratio)
    cur    = context.portfolio.positions

    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        if s in g.buy_dates and s in selected:
            held = (dt.date() - g.buy_dates[s].date()).days
            if held < g.min_hold:
                continue
        if s not in selected:
            log.info("【卖出】%s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    for s in selected:
        log.info("【买入】%s  目标 %.0f" % (s, target))
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只" % cnt)


# ============================================================================
# 生命周期挂钩
# ============================================================================

def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
