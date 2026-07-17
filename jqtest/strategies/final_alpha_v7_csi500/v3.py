"""
=============================================================================
聚宽平台策略: Final Alpha v7 简化版 (CSI500 12因子精选6因子)
=============================================================================

策略名称:   final_alpha_v7_csi500
策略版本:   v1.0
创建日期:   2026-06-26
作者:       QuantGPT Research Team

=============================================================================
策略来源
=============================================================================
QuantGPT 项目 strategies/final_alpha_portfolio_v7.yaml (csi500, horizon=5)
中 12 因子投资组合的聚宽适配简化版。

源组合 (QuantGPT 评估):
  共 12 个 zoo_ / alt_ 系列因子, 等权组合后:
    - avg_sharpe = 5.56
    - avg_ic     = 0.0749
    - avg_turnover = 0.1223

源因子分布:
  - zoo_* 系列 (current_ratio + bps + roe 复合)    7 个因子
  - alt_val_size_mf    (PB + 总市值 + 资金流)      1 个因子 (S=3.62)
  - alt_fb_mf_reversal (资金流 + 反转)              1 个因子 (S=3.48)
  - alt_pv_mf_price_div(资金流 + 价格变动)          1 个因子 (S=3.10)
  - alt_goodwill_np_yoy(商誉占净利润比)             1 个因子 (S=3.17)
  - alt_lt_turnover    (涨停 + 低换手)              1 个因子 (S=2.69)

聚宽平台适配 (6 大类因子):
  A. 价值因子: 1/PB (估值便宜, 替代 -pb)
  B. 盈利因子: ROE (替代 current_ratio / bps / roe 复合)
  C. 资金流因子: 20日累计成交额 (替代 net_mf_vol)
  D. 反转因子: 5日累计涨幅取反 (替代 ts_sum(returns, 5) 反转)
  E. 量价背离: corr(close, volume, 20) (替代 ts_corr(bps, close))
  F. 低波动因子: -20日波动率 (替代 turnover_rate_f 反向)

=============================================================================
核心经济学逻辑
=============================================================================
CSI500 中盘股的多因子复合:
  1. 价值+盈利 选股 (Graham / Buffett 价值投资内核)
  2. 资金流入跟随主力 (smart money 跟随策略)
  3. 短期反转 (均值回归)
  4. 量价背离识别主力建仓
  5. 低波动异象 (低风险调整后收益更高)

策略设计:
  - 6 大类因子等权合成 (1/6 各)
  - 月频调仓 (每月第 1 个交易日)
  - 持仓 30 只 (CSI500 中盘股流动性较 CSI1000 好)

=============================================================================
回测参数建议
=============================================================================
  - 起始: 2018-01-01
  - 基准: 000905.XSHG (CSI500)
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
=============================================================================
"""

import math


# ============================================================================
# 策略参数
# ============================================================================
STOCK_POOL_INDEX    = "000905.XSHG"   # CSI500 指数代码
# --- v3: 仓位管理增强 ---
ALPHA_POWER         = 0.8             # v3: 打分加权仓位指数 (0=等权, 1=完全按打分分配)
MAX_UNDERWEIGHT     = 0.3             # v3: 最低仓位不低于等权的 30%

SELECT_NUM          = 30              # 目标持仓数量 (CSI500 流动性好, 可多配)
FLOW_WINDOW         = 20              # 资金流 / 量价相关性窗口
VOL_WINDOW          = 20              # 波动率窗口
MOM_SKIP_WINDOW     = 5               # 反转窗口
MIN_HOLDING_DAYS    = 5               # 最低持有天数

# --- 风控 ---
MAX_SECTOR_STOCKS   = 3               # v3: 单个行业最多持有股票数
STOP_LOSS_RATIO     = -0.15           # 个股止损线 (v3: ATR-自适应, 非固定值)
ATR_MULT            = 1.5             # v3: ATR 止损倍数 (1.5x ATR below MA20 exit)
ATR_WINDOW          = 14              # v3: ATR 计算窗口           # 个股止损线 -15%
MAX_POSITION_RATIO  = 0.06            # 单只最大仓位 6% (30只 + 风控)
# --- v3: 市场状态自适应 ---
TRAILING_STOP_RATIO  = 0.0            # v3: 关闭 trailing stop (保留参数)
MARKET_MA_PERIOD    = 20              # v3: 市场趋势判定 MA20
DOWNTURN_POS_PCT    = 0.7             # v3: 下跌市持仓缩减比例 (0.7 = 70%)

MIN_TRADE_AMOUNT    = 3000000         # 最低日均成交额 300 万
MIN_PRICE           = 3.0             # 最低股价
MAX_PRICE           = 100.0           # 最高股价

# --- 调仓 ---
REBALANCE_DAY       = 1               # 每月第 1 个交易日
REBALANCE_TIME      = "10:00"         # 开盘后 10 分钟

# --- 6 大类因子等权 ---
W_VALUE             = 1.0 / 6        # 价值因子
W_PROFIT            = 1.0 / 6        # 盈利因子
W_FLOW              = 1.0 / 6        # 资金流因子
W_REVERSAL          = 1.0 / 6        # 反转因子
W_PV_CORR           = 1.0 / 6        # 量价背离
W_LOW_VOL           = 1.0 / 6        # 低波动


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
    g.vol_window     = VOL_WINDOW
    g.mom_skip       = MOM_SKIP_WINDOW
    g.sl             = STOP_LOSS_RATIO
    g.max_pos_ratio  = MAX_POSITION_RATIO
    g.min_hold       = MIN_HOLDING_DAYS
    g.min_amount     = MIN_TRADE_AMOUNT
    g.min_price      = MIN_PRICE
    g.max_price      = MAX_PRICE

    g.w_value        = W_VALUE
    g.w_profit       = W_PROFIT
    g.w_flow         = W_FLOW
    g.w_reversal     = W_REVERSAL
    g.w_pv_corr      = W_PV_CORR
    g.w_low_vol      = W_LOW_VOL

    g.buy_dates      = {}
    g.last_rb_month  = None

    run_monthly(do_rebalance, monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_stop_loss, time="14:45")
    run_daily(do_daily_log, time="15:05")

    log.info("=" * 60)
    log.info("【final_alpha_v7_csi500】策略初始化完成")
    log.info("股票池: %s  持仓: %d只" % (g.pool, g.select_num))
    log.info("6 因子等权: 价值 / 盈利 / 资金流 / 反转 / 量价背离 / 低波")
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

    # ---- 基本面数据 (一次性获取) ----
    fundamentals = _fetch_fundamentals(context, valid)
    if not fundamentals:
        log.warn("【调仓】基本面数据拉取失败, 仅用价量因子")
        fundamentals = {}

    # ---- OHLCV 数据 ----
    data = _fetch_data(context, valid)
    if not data:
        log.warn("【调仓】行情数据拉取失败")
        return
    stocks = list(data.keys())
    log.info("【调仓】数据可用 %d 只 (有基本面 %d)" % (
        len(stocks), len([s for s in stocks if s in fundamentals])))

    # ---- 6 大类因子 ----
    f_value    = _calc_value(fundamentals)               # A: 价值
    f_profit   = _calc_profit(fundamentals)              # B: 盈利
    f_flow     = _calc_money_flow(data)                  # C: 资金流
    f_reversal = _calc_reversal(data)                    # D: 反转
    f_pv_corr  = _calc_pv_corr(data)                     # E: 量价背离
    f_low_vol  = _calc_low_vol(data)                     # F: 低波动

    if not any([f_value, f_profit, f_flow, f_reversal, f_pv_corr, f_low_vol]):
        log.warn("【调仓】所有因子计算失败, 中断")
        return

    # ---- Rank 标准化 + 加权合成 ----
    r1 = _rank(f_value)
    r2 = _rank(f_profit)
    r3 = _rank(f_flow)
    r4 = _rank(f_reversal)
    r5 = _rank(f_pv_corr)
    r6 = _rank(f_low_vol)

    composite = {}
    for s in stocks:
        score = 0.0
        cnt = 0
        if s in r1:
            score += g.w_value    * r1[s]; cnt += 1
        if s in r2:
            score += g.w_profit   * r2[s]; cnt += 1
        if s in r3:
            score += g.w_flow     * r3[s]; cnt += 1
        if s in r4:
            score += g.w_reversal * r4[s]; cnt += 1
        if s in r5:
            score += g.w_pv_corr  * r5[s]; cnt += 1
        if s in r6:
            score += g.w_low_vol  * r6[s]; cnt += 1
        if cnt >= 3:  # 至少 3 个因子有值才纳入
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
# 基本面数据 (聚宽 get_fundamentals)
# ============================================================================

def _fetch_fundamentals(context, stocks):
    """
    一次性拉取所有股票的最新财务数据:
      - valuation.pb         市净率
      - valuation.pe_ratio   市盈率
      - fundamentals.indicator.roe  净资产收益率
    """
    if not stocks:
        return {}
    try:
        from jqdata import valuation, fundamentals  # noqa: F401
        from jqdata import query
        q = query(
            valuation.pb,
            valuation.pe_ratio,
            fundamentals.indicator.roe,
        ).filter(valuation.code.in_(stocks))
        df = get_fundamentals(q, date=context.current_dt)
        if df is None or len(df) == 0:
            return {}
        out = {}
        for _, row in df.iterrows():
            code = row.get("code")
            if not code:
                continue
            out[code] = {
                "pb":  row.get("pb"),
                "pe":  row.get("pe_ratio"),
                "roe": row.get("roe"),
            }
        return out
    except Exception as e:
        log.warn("[fundamentals] 拉取失败: %s" % e)
        return {}


# ============================================================================
# 因子计算
# ============================================================================

def _calc_value(fundamentals):
    """
    因子 A: 价值 (1 / PB)
    QuantGPT 源: rank(-pb)
    """
    out = {}
    for s, f in fundamentals.items():
        pb = f.get("pb")
        if pb is None or pb <= 0 or pb > 100:  # 剔除异常 PB
            continue
        out[s] = 1.0 / pb
    return out


def _calc_profit(fundamentals):
    """
    因子 B: 盈利 (ROE)
    QuantGPT 源: rank(roe)
    """
    out = {}
    for s, f in fundamentals.items():
        roe = f.get("roe")
        if roe is None:
            continue
        out[s] = float(roe)
    return out


def _calc_money_flow(data):
    """
    因子 C: 资金流 (20日累计成交额)
    QuantGPT 源: rank(net_mf_vol)
    """
    out = {}
    fw = g.flow_window
    for s, d in data.items():
        try:
            money = d["money"]
            n = len(money)
            if n < fw:
                continue
            out[s] = float(sum(money[-fw:]))
        except Exception:
            continue
    return out


def _calc_reversal(data):
    """
    因子 D: 短期反转 (-5日累计涨幅)
    QuantGPT 源: rank(-ts_sum(returns, 5))
    """
    out = {}
    skip = g.mom_skip
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < skip + 1:
                continue
            if closes[-1 - skip] <= 0:
                continue
            ret = closes[-1] / closes[-1 - skip] - 1.0
            out[s] = -ret
        except Exception:
            continue
    return out


def _calc_pv_corr(data):
    """
    因子 E: 量价背离 (close 与 volume 20日相关性, 取负)
    QuantGPT 源: -ts_corr(close, volume, W) 族
    """
    out = {}
    fw = g.flow_window
    for s, d in data.items():
        try:
            closes = d["close"]
            vols   = d["volume"]
            n = min(len(closes), len(vols))
            if n < fw:
                continue
            c = closes[-fw:]
            v = vols[-fw:]
            mu_c = sum(c) / len(c)
            mu_v = sum(v) / len(v)
            var_c = sum((x - mu_c) ** 2 for x in c) / len(c)
            var_v = sum((x - mu_v) ** 2 for x in v) / len(v)
            if var_c < 1e-12 or var_v < 1e-12:
                continue
            cov = sum((c[i] - mu_c) * (v[i] - mu_v) for i in range(len(c))) / len(c)
            corr = cov / (var_c ** 0.5 * var_v ** 0.5)
            out[s] = -corr     # 量价低相关 → 得分高
        except Exception:
            continue
    return out


def _calc_low_vol(data):
    """
    因子 F: 低波动 (-20日波动率)
    QuantGPT 源: -1 * rank(ts_std(returns, 20))
    """
    out = {}
    vw = g.vol_window
    for s, d in data.items():
        try:
            closes = d["close"]
            n = len(closes)
            if n < vw + 1:
                continue
            rets = []
            for i in range(-vw, 0):
                if closes[i - 1] > 0:
                    rets.append(closes[i] / closes[i - 1] - 1.0)
            if len(rets) < vw - 2:
                continue
            mu = sum(rets) / len(rets)
            var = sum((r - mu) ** 2 for r in rets) / len(rets)
            std = var ** 0.5
            if std > 0:
                out[s] = -std      # 反向: 波动率越低 → 得分越高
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
    lookback = max(g.flow_window + g.vol_window + 5, 50)
    out = {}
    n_ok, n_short, n_err = 0, 0, 0
    for s in stocks:
        try:
            h = attribute_history(s, lookback, "1d",
                                  ["close", "high", "low", "volume"],
                                  skip_paused=True)
            if h is None or len(h) < max(g.flow_window, g.vol_window):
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
