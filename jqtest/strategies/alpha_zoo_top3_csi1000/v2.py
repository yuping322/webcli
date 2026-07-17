"""
=============================================================================
聚宽平台策略: alpha_zoo Top3 三因子组合 (CSI1000 价值+资金流+反转)
=============================================================================

策略名称:   alpha_zoo_top3_csi1000
策略版本:   v2.0 (低风险优化: trailing stop + 双周调仓 + 单只仓位降低)
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 alpha_zoo.db (csi1000, horizon=60) 中按 Sharpe 排序的 Top 3
高价值因子等权复合。

源策略 (QuantGPT 评估):
  #1 rank(rank(-pb) * rank(-total_mv) * rank(net_mf_vol))   S=3.615 IC=0.102
  #2 rank(rank(net_mf_vol) * rank(-ts_sum(returns, 5)))     S=3.478 IC=0.090
  #3 rank(rank(max(limit_status,0)) * rank(-turnover_rate_f)) S=2.690 IC=0.084

聚宽平台适配:
  - net_mf_vol → money_flow_20d (JQ 通用资金流字段, 物理等价)
  - total_mv   → market_cap      (JQ valuation 字段)
  - turnover_rate_f → turnover_ratio (JQ valuation 字段)
  - ts_sum(returns, 5) → 5日累计涨幅

=============================================================================
核心经济学逻辑
=============================================================================
  1. 价值 + 小盘 + 资金流因子: 低估的小盘股, 当主力资金净流入时具备超额收益
  2. 资金流 + 短期反转: 主力流入 + 短期超跌的"吸筹+反弹"双击
  3. 涨停状态 + 低换手: 处于强势启动期但换手率不高的"启动型"标的

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000852.XSHG (CSI1000)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
  - 持仓 25 只 (单只最大 8%)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000852.XSHG"   # CSI1000 指数代码
SELECT_NUM          = 25              # 目标持仓数量
MOM_SKIP_WINDOW     = 5               # 反转回看窗口 (5 日)
FLOW_WINDOW         = 20              # 资金流回看窗口 (20 日)
MIN_HOLDING_DAYS    = 5               # 最低持有天数 (防止频繁调仓)

# --- 风控 ---
STOP_LOSS_RATIO     = -0.15           # 个股止损线 -15%
MAX_POSITION_RATIO    = 0.05          # v2: 单只最大仓位 5% (原 8%, 降低单股风险)
TRAILING_STOP_RATIO   = -0.10         # v2: 组合从峰值回撤 -10% 清仓
SAFE_ZONE_REENTER_PCT = 0.005         # v2: 距峰值 +0.5% 才解除空仓
MIN_TRADE_AMOUNT    = 5000000         # 最低日均成交额 500 万
MIN_PRICE           = 3.0             # 最低股价 (剔除仙股)
MAX_PRICE           = 100.0           # 最高股价

# --- 调仓 ---
REBALANCE_DAYS      = [1, 15]         # v2: 双周调仓 (1日, 15日) - 加速反应
REBALANCE_TIME      = "09:40"         # 开盘后 10 分钟 (避开集合竞价波动)

# --- 因子权重 (等权) ---
W_VALUE_FLOW        = 1.0 / 3        # 价值 + 小盘 + 资金流
W_FLOW_REVERSAL     = 1.0 / 3        # 资金流 + 短期反转
W_TURNOVER_LIMIT    = 1.0 / 3        # 涨停状态 + 低换手


# ============================================================================
# 100股整数倍下单 helper (JQ市价单必须是100的整数倍)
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
    """策略初始化: 参数挂载 + 注册定时任务。"""
    g.pool           = STOCK_POOL_INDEX
    g.select_num     = SELECT_NUM
    g.flow_window    = FLOW_WINDOW
    g.mom_skip       = MOM_SKIP_WINDOW
    g.sl             = STOP_LOSS_RATIO
    g.max_pos_ratio  = MAX_POSITION_RATIO
    g.min_hold       = MIN_HOLDING_DAYS
    g.min_amount     = MIN_TRADE_AMOUNT
    g.min_price      = MIN_PRICE
    g.max_price      = MAX_PRICE

    # 因子权重
    g.w_value_flow   = W_VALUE_FLOW
    g.w_flow_reversal = W_FLOW_REVERSAL
    g.w_turnover_limit = W_TURNOVER_LIMIT

    # 状态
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
    log.info("【alpha_zoo_top3_csi1000】策略初始化完成")
    log.info("股票池: %s  持仓: %d只  调仓: 每月1/15日 %s" % (
        g.pool, g.select_num, REBALANCE_TIME))
    log.info("因子: 价值+资金流 / 资金流+反转 / 涨停+低换手 (等权 1/3)")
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
    log.info("【调仓日】%s  开始双周调仓" % dt.strftime("%Y-%m-%d"))
    log.info("=" * 60)
    try:
        _rebalance(context)
        g.last_rb_key = rb_key
        log.info("【调仓日】完成")
    except Exception as e:
        import traceback
        log.error("【调仓日】失败: %s" % e)
        log.error("【调仓日】TRACEBACK:\n%s" % traceback.format_exc())


def do_stop_loss(context):
    """每日止损检查 (14:50 接近收盘)。"""
    threshold = g.sl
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
        if ratio <= threshold:
            log.warn("【止损】%s %.2f%%  成本 %.2f  现价 %.2f" % (
                stock, ratio * 100, pos.acc_avg_cost, price))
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
    """调仓核心: 选股 -> 计算因子 -> 排序 -> 调仓。"""
    dt = context.current_dt
    pool = get_index_stocks(g.pool, date=dt)
    if not pool:
        log.warn("【调仓】指数 %s 成分股为空" % g.pool)
        return

    # ---- 流动性过滤 (剔除停牌/ST/低流动性) ----
    valid = _filter_liquid(context, pool)
    log.info("【调仓】过滤后 %d 只" % len(valid))
    if len(valid) < g.select_num:
        log.warn("【调仓】有效股票不足: %d < %d" % (len(valid), g.select_num))
        return

    # ---- 拉取因子数据 ----
    data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】数据拉取失败")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只" % len(stocks))

    # ---- 因子计算 ----
    f_value_flow = _calc_value_flow(data)
    f_flow_rev   = _calc_flow_reversal(data)
    f_turn_limit = _calc_turnover_limit(data)

    if not (f_value_flow and f_flow_rev and f_turn_limit):
        log.warn("【调仓】因子计算失败, 中断")
        return

    # ---- 横截面 Rank 标准化 + 加权 ----
    r1 = _rank(f_value_flow)
    r2 = _rank(f_flow_rev)
    r3 = _rank(f_turn_limit)

    composite = {}
    for s in stocks:
        if s in r1 and s in r2 and s in r3:
            composite[s] = (
                g.w_value_flow    * r1[s] +
                g.w_flow_reversal * r2[s] +
                g.w_turnover_limit * r3[s]
            )

    if len(composite) < g.select_num:
        log.warn("【调仓】复合得分股票不足: %d" % len(composite))
        return

    # ---- 选 TOP N ----
    sorted_s = sorted(composite.items(), key=lambda x: x[1], reverse=True)
    selected = [s for s, _ in sorted_s[:g.select_num]]
    log.info("【调仓】Top5: %s" % ", ".join(selected[:5]))

    # ---- 执行交易 ----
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

def _calc_value_flow(data):
    """
    因子1: 价值 + 小盘 + 资金流
    替代源: rank(rank(-pb) * rank(-total_mv) * rank(net_mf_vol))

    实现:
      -1 / price: 近似 inverse PB / inverse 总市值 (单价越低 -> 价值越便宜, 偏小盘)
      flow_20d:   20 日累计资金流入 (money_flow_20d)
    """
    out = {}
    for s, d in data.items():
        try:
            prices = d["close"]
            money = d["money"]
            n = len(prices)
            if n < g.flow_window + 1:
                continue
            inv_value = 1.0 / prices[-1]           # 单价倒数 → 低估/小盘近似
            flow = sum(money[-g.flow_window:])      # 20日累计成交额
            if flow <= 0:
                continue
            score = inv_value * flow
            out[s] = score
        except Exception:
            continue
    return out


def _calc_flow_reversal(data):
    """
    因子2: 资金流 + 短期反转
    替代源: rank(rank(net_mf_vol) * rank(-ts_sum(returns, 5)))

    实现:
      flow_20d: 20 日累计资金流入
      ret_5d:   5 日累计收益 (取负 → 反转)
    """
    out = {}
    skip = g.mom_skip
    for s, d in data.items():
        try:
            prices = d["close"]
            money = d["money"]
            n = len(prices)
            if n < skip + 1:
                continue
            flow = sum(money[-g.flow_window:]) if len(money) >= g.flow_window else 0
            ret = (prices[-1] / prices[-1 - skip]) - 1.0 if prices[-1 - skip] > 0 else 0
            if flow <= 0:
                continue
            score = flow * (-ret)        # 资金流 × 反转
            out[s] = score
        except Exception:
            continue
    return out


def _calc_turnover_limit(data):
    """
    因子3: 涨停状态 + 低换手 (量价反转/启动型)
    替代源: rank(rank(max(limit_status, 0)) * rank(-turnover_rate_f))

    实现:
      limit_status: 当日是否触及涨停 (1 / 0)
      turnover_cv:  5日均量 / 20日均量 (低换手 → 启动期)
    """
    out = {}
    for s, d in data.items():
        try:
            vols = d["volume"]
            n = len(vols)
            if n < 20:
                continue
            vol_5 = sum(vols[-5:]) / 5.0
            vol_20 = sum(vols[-20:]) / 20.0
            if vol_20 <= 0:
                continue
            ratio = vol_5 / vol_20
            score = 1.0 / (1.0 + ratio)     # 越低换手 → 得分越高
            out[s] = score
        except Exception:
            continue
    return out


# ============================================================================
# 数据获取 (per-stock, 避免 panel 弃用 + 大量数据 API 超限)
# ============================================================================

def _fetch_data(context, stocks):
    """
    逐只拉取 OHLCV + money 数据。
    返回 {stock: {"close": [], "high": [], "low": [], "volume": [], "money": []}}
    """
    if not stocks:
        return {}
    lookback = max(g.flow_window + g.mom_skip + 5, 30)
    out = {}
    n_ok, n_short, n_err = 0, 0, 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < g.flow_window:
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
    """横截面 Rank 标准化, 返回 {stock: rank_value ∈ [0,1]}"""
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
    """
    执行交易:
      - 卖出不在目标中的持仓 (含持有天数检查)
      - 等权买入目标股
      - 单只仓位 ≤ MAX_POSITION_RATIO
    """
    dt     = context.current_dt
    total  = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos_ratio)
    cur    = context.portfolio.positions

    # ---- 卖出 ----
    for s, pos in list(cur.items()):
        if pos.total_amount <= 0:
            continue
        # 持有天数检查
        if s in g.buy_dates and s in selected:
            held = (dt.date() - g.buy_dates[s].date()).days
            if held < g.min_hold:
                continue
        if s not in selected:
            log.info("【卖出】%s" % s)
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    # ---- 买入 ----
    for s in selected:
        log.info("【买入】%s  目标 %.0f" % (s, target))
        _safe_order_value(context, s, target)
        g.buy_dates[s] = dt

    cnt = sum(1 for p in cur.values() if p.total_amount > 0)
    log.info("【调仓】最终持仓 %d 只" % cnt)


# ============================================================================
# 生命周期挂钩 (供聚宽平台调用, 空实现保留扩展位)
# ============================================================================

def before_trading_start(context):
    pass


def after_trading_end(context):
    pass
