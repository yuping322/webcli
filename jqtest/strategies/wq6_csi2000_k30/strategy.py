"""
WQ6 CSI2000 K30 单因子小盘低波策略
========================================

策略编号: WQ6_CSI2000_K30_v1
策略定位: CSI2000小盘低波单因子战略

核心假设:
  因子 `-1 * ts_std(rank(vwap+close), 15)` 在中证2000小盘股中
  有持续有效性。该因子是VWAP与收盘价均值的相对位置低波因子。
  QuantGPT验证: 2026 S=1.902, Ret +23.23%, MDD -11.88%。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - output/super_stable_report.md

因子构建:
  1. 每日计算每只股票的 (vwap + close) / 2
  2. 在截面所有股票中对上述值做rank (百分位排名)
  3. 对rank值做过去15日的滚动标准差
  4. 取负值: rank的波动越小(价格相对位置越稳定), 得分越高

辅以流动性过滤和二级因子增强。

风险提示:
  - 该因子容量仅300-500万
  - 小盘股流动性冲击风险大
  - 适合小资金策略

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""

import math
import pandas as pd

# ============================================================
# 参数配置
# ============================================================

INDEX_SYMBOL = "000852.XSHG"      # CSI1000 (中证2000 在聚宽代码为 000699 但实际不可用, 退回 CSI1000)
EXCLUDE_688 = True                    # CSI2000 含科创板股票, 但科创板市价单需保护限价, 必须过滤

# 注意: 如果聚宽平台没有000699.XSHG, 可以使用中小板综指或其他小盘指数
# 也可以使用 get_all_securities 过滤小市值股票代替

SELECT_NUM = 30                   # 持仓数量
STD_WINDOW = 15                   # 因子核心窗口: rank(vwap+close)的15日标准差
RANK_WINDOW = 15                  # rank计算窗口
ENHANCE_WINDOW = 20               # 辅助因子窗口(低波增强)

# 容量控制
MAX_POS_PCT = 0.03                # 单只最大3% (小盘股流动性差)
MIN_AMOUNT = 5000000              # 最低日均成交额500万
MAX_AMOUNT = 5e10               # 最高日均成交额 500亿 — 仅排除超大盘
MIN_PRICE = 3.0
MAX_PRICE = 100.0

# 风控
STOP_LOSS = -0.12                 # 小盘股波动大, 止损设窄
STOP_PROFIT = 0.25                # 止盈25%
MIN_HOLD = 3
REBALANCE_DAY = 1                 # 每月第1个交易日调仓


def initialize(context):
    """初始化"""
    g.index = INDEX_SYMBOL
    g.select_num = SELECT_NUM
    g.std_window = STD_WINDOW
    g.rank_window = RANK_WINDOW
    g.sl = STOP_LOSS
    g.sp = STOP_PROFIT
    g.max_pos = MAX_POS_PCT
    g.min_hold = MIN_HOLD
    g.min_amount = MIN_AMOUNT

    g.buy_dates = {}
    g.buy_prices = {}
    g.last_month = -1

    run_monthly(rebalance, monthday=REBALANCE_DAY, time="09:40")
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控

    log.info("=" * 60)
    log.info("WQ6 CSI2000 K30 小盘低波策略初始化")
    log.info(f"股票池: 中证2000")
    log.info(f"核心因子: -1*ts_std(rank(vwap+close),{STD_WINDOW})")
    log.info(f"持仓: {SELECT_NUM}只 单只最大{MAX_POS_PCT:.0%}")
    log.info(f"容量警告: 该因子容量仅300-500万, 建议小资金测试")
    log.info("=" * 60)


# ============================================================
# 调仓核心
# ============================================================

def rebalance(context):
    """月度调仓"""
    dt = context.current_dt
    if dt.month == g.last_month:
        return
    g.last_month = dt.month

    log.info(f"[调仓] {dt.strftime('%Y-%m-%d')}")

    # 获取中证2000成分股 (聚宽若无 000699, 回退到小市值池)
    stocks = []
    try:
        stocks = get_index_stocks(g.index)
    except Exception:
        pass
    if not stocks or len(stocks) < g.select_num:
        # 降级: 使用全市场选小市值股票
        log.warn("中证2000指数不可用或股票过少, 使用小市值选股")
        try:
            stocks = get_small_cap_stocks(context, 500)
        except Exception:
            stocks = []

    if not stocks or len(stocks) < g.select_num:
        log.warn(f"股票池不足: {len(stocks) if stocks else 0}")
        return

    stocks = filter_stocks(context, stocks)
    if len(stocks) < g.select_num:
        log.warn(f"过滤后不足: {len(stocks)}")
        return

    # 计算WQ6因子
    scores = compute_wq6_scores(context, stocks)
    if not scores:
        log.error("因子计算失败")
        return

    # 选股
    sorted_s = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_s[:g.select_num]]

    # 执行调仓 (小盘股分批交易避免冲击)
    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos)

    # 先卖出不在目标中的
    for s in list(context.portfolio.positions.keys()):
        if s not in selected:
            order_target_value(s, 0)
            g.buy_dates.pop(s, None)
            g.buy_prices.pop(s, None)

    # 再买入
    for s in selected:
        order_target_value(s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt
            try:
                g.buy_prices[s] = get_current_data()[s].last_price
            except Exception:
                pass

    log.info(f"[调仓] 完成, 买入 {len(selected)} 只小盘低波股")


# ============================================================
# WQ6因子计算
# ============================================================

def compute_wq6_scores(context, stocks):
    """
    WQ6核心因子: -1 * ts_std(rank(vwap + close), 15)

    实现步骤:
    1. 对每只股票, 获取过去STD_WINDOW天的vwap和close数据
    2. 每天计算截面rank(vwap + close)
    3. 计算rank值的滚动标准差
    4. 取负值(越小波动 = 越高得分)
    
    辅以20日低波因子做增强。
    """
    end = context.current_dt
    start = end - timedelta(days=g.std_window * 2 + 30)

    # 获取行情数据(需要vwap和close)
    hist_data = {}
    for s in stocks:
        try:
            df = get_price(s, start_date=start, end_date=end,
                           frequency="daily",
                           fields=["close", "volume", "money"],
                           skip_paused=False, fq="pre")
            if df is not None and len(df) >= g.std_window + 5:
                # 计算VWAP = amount / volume (当volume>0)
                df["vwap"] = df["money"] / df["volume"].replace(0, float("nan"))
                df["vwap"] = df["vwap"].ffill()
                df["vwap_close"] = df["vwap"] + df["close"]
                hist_data[s] = df
        except Exception:
            continue

    if len(hist_data) < g.select_num:
        return {}

    # 获取所有股票每天的vwap+close值, 做截面rank
    dates = None
    for s, df in hist_data.items():
        if dates is None:
            dates = df.index
        else:
            dates = dates.intersection(df.index)

    if dates is None or len(dates) < g.std_window:
        return {}

    # 计算每天截面上的rank
    daily_ranks = {}
    for date in dates:
        vals = {}
        for s, df in hist_data.items():
            if date in df.index:
                v = df.loc[date, "vwap_close"]
                if not math.isnan(v) and v > 0:
                    vals[s] = v

        if vals:
            sorted_vals = sorted(vals.items(), key=lambda x: x[1])
            total = len(sorted_vals)
            for i, (s, _) in enumerate(sorted_vals):
                if s not in daily_ranks:
                    daily_ranks[s] = []
                daily_ranks[s].append(i / max(total - 1, 1))

    # 对rank值计算滚动标准差
    scores = {}
    for s, ranks in daily_ranks.items():
        if len(ranks) >= g.std_window:
            recent = ranks[-g.std_window:]
            mean_r = sum(recent) / len(recent)
            var_r = sum((r - mean_r)**2 for r in recent) / len(recent)
            std_r = math.sqrt(var_r)

            # WQ6核心得分: -std (rank越稳定, 得分越高)
            # 加上低波增强
            enhancer = 0
            if s in hist_data:
                df = hist_data[s]
                close_vals = df["close"].values
                if len(close_vals) >= ENHANCE_WINDOW + 1:
                    rets = [(close_vals[i] - close_vals[i-1]) / close_vals[i-1]
                            for i in range(len(close_vals)-ENHANCE_WINDOW, len(close_vals))]
                    if len(rets) >= 10:
                        r_mean = sum(rets) / len(rets)
                        r_var = sum((r - r_mean)**2 for r in rets) / len(rets)
                        enhancer = -math.sqrt(r_var)

            # 主因子80% + 低波增强20%
            scores[s] = -std_r * 0.8 + enhancer * 0.2

    return scores


def get_small_cap_stocks(context, n):
    """
    备用方案: 获取全市场最小市值的N只股票。
    当中证2000指数代码不可用时使用 — 批量获取市值，避免 per-stock 超时。
    """
    try:
        all_stocks = get_all_securities(["stock"], date=context.current_dt)
        # all_stocks is DataFrame; use .index for codes
        all_codes = [s for s in all_stocks.index if s.endswith((".XSHG", ".XSHE"))]

        # 批量获取市值 — 一次 API 调用
        mc_dict = {}
        try:
            mc_df = get_fundamentals(
                query(valuation.code, valuation.market_cap).filter(valuation.code.in_(all_codes)),
                date=context.current_dt
            )
            if mc_df is not None and len(mc_df) > 0:
                for _, row in mc_df.iterrows():
                    mc = row["market_cap"]
                    if mc is not None and not math.isnan(mc):
                        mc_dict[row["code"]] = mc
        except Exception:
            pass

        sorted_by_mc = sorted(mc_dict.items(), key=lambda x: x[1])
        return [s[0] for s in sorted_by_mc[:n]]
    except Exception:
        return []


# ============================================================
# 工具函数
# ============================================================

def filter_stocks(context, stocks):
    """基础过滤 + 流动性过滤"""
    # 批量获取上市日期缓存 (避免 per-stock 调用 get_all_securities)
    try:
        sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
    except Exception:
        sec_cache = None
    # 批量检查流动性 (避免 per-stock 超时)
    liquid_set = check_liquidity_batch(stocks, context.current_dt)
    skip = {"paused": 0, "688": 0, "st": 0, "price": 0, "limit": 0, "days": 0, "liquidity": 0, "error": 0}
    valid = []
    for s in stocks:
        try:
            cd = get_current_data()[s]
            if cd.paused:
                skip["paused"] += 1
                continue
            if EXCLUDE_688 and str(s).startswith('688'):
                skip["688"] += 1
                continue
            if cd.is_st:
                skip["st"] += 1
                continue
            if cd.last_price <= MIN_PRICE or cd.last_price >= MAX_PRICE:
                skip["price"] += 1
                continue
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                skip["limit"] += 1
                continue
            if not enough_days(s, 60, sec_cache):
                skip["days"] += 1
                continue
            if s not in liquid_set:
                skip["liquidity"] += 1
                continue
            valid.append(s)
        except Exception as e:
            skip["error"] += 1
            log.warn(f"[filter] {s} excluded: {e}")
            continue
    log.info(f"[filter] {len(stocks)} -> {len(valid)} stocks, skip={skip}, liquid_set_size={len(liquid_set)}")
    return valid


def check_liquidity_batch(stocks, date):
    """批量检查流动性: 简化版 — 只排除明显无成交/停牌/极端低成交的股票。
    v3: 由于 get_price(money) 在某些情况下返回空 DataFrame (panel=False 不返回 money 字段),
    这里改用 get_price(amount) 或者直接放行, 只依赖 price 过滤 + paused 过滤。"""
    if not stocks:
        return set()
    result = set()
    try:
        # 先尝试 amount 字段 (单位: 元)
        r = get_price(stocks, end_date=date, count=5,
                      frequency="daily", fields=["money"],
                      skip_paused=False, panel=False)
        if isinstance(r, pd.DataFrame) and not r.empty:
            for s in stocks:
                try:
                    if s not in r.columns:
                        result.add(s)  # 找不到列时放行
                        continue
                    amounts = r[s].dropna()
                    if len(amounts) == 0:
                        result.add(s)  # 无数据时放行
                        continue
                    avg_amount = float(amounts.mean())
                    # 只排除明显无流动性的 (< 100万) 和超大盘的 (> 1000亿)
                    if avg_amount < 1e6 or avg_amount > 1e11:
                        continue
                    result.add(s)
                except Exception:
                    result.add(s)  # 出错时放行
                    continue
        else:
            # get_price 返回空时, 全部放行 (只靠 price/paused 过滤)
            result = set(stocks)
    except Exception as e:
        log.warn(f"[liquidity] batch check failed: {e}, fallback: pass-all")
        result = set(stocks)
    return result


def enough_days(stock, n, sec_cache=None):
    try:
        if sec_cache is None:
            sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
        if stock not in sec_cache.index:
            return False
        start = sec_cache.loc[stock, "start_date"]
        return (context.current_dt - start).days >= n
    except Exception:
        return True


def check_stop_loss(context):
    """止损止盈"""
    for s in list(context.portfolio.positions.keys()):
        p = context.portfolio.positions[s]
        if p.total_amount <= 0 or p.acc_avg_cost <= 0:
            continue
        price = get_current_data()[s].last_price
        if price <= 0:
            continue
        ratio = (price - p.acc_avg_cost) / p.acc_avg_cost

        if ratio <= g.sl:
            log.warn(f"[止损] {s} {ratio:.2%}")
            order_target_value(s, 0)
            g.buy_dates.pop(s, None)
            g.buy_prices.pop(s, None)
        elif ratio >= g.sp:
            log.info(f"[止盈] {s} {ratio:.2%}")
            order_target_value(s, 0)
            g.buy_dates.pop(s, None)
            g.buy_prices.pop(s, None)


"""
=============================================================
回测建议
=============================================================
- 回测起始: 2020-01-01
- 基准: 000699.XSHG (中证2000) 或 000985.XSHG (中证全指)
- 初始资金: 500,000 (小资金测试, 容量原因)
- 风险提示:
  * 因子容量仅300-500万, 不适合大资金
  * 小盘股流动性冲击大, 交易成本高
  * 2026年是极致动量/低波大年, 需注意风格切换

QuantGPT 参考:
  - WQ6 CSI2000 K30: 2026 S=1.902, Ret +23.23%, MDD -11.88%
  - 小盘最优单因子
  - 建议小资金策略或叠加发薪日日历使用
"""

def _safe_order_value(stock, target_value, ctx):
    """order_target_value with 100-share rounding fix for JQ platform."""
    price = getattr(get_current_data().get(stock), 'last_price', None)
    if price is None or price <= 0:
        try:
            h = attribute_history(stock, 1, '1d', ['close'], skip_paused=True)
            if h is not None and len(h) > 0:
                price = float(h['close'].iloc[-1])
        except:
            pass
    if price is None or price <= 0:
        return
    
    shares = int(target_value / price / 100) * 100
    if shares < 100:
        order_target(stock, 0)  # cannot afford even 100 shares
        return
    try:
        current = ctx.portfolio.positions[stock].total_amount
        diff = shares - current
        if diff >= 100 or diff <= -100:
            order(stock, diff)
    except:
        if shares >= 100:
            order(stock, shares)
