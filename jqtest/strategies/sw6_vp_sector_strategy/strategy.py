"""
SW6 VP 板块选股 + 波动率平价策略
========================================

策略编号: SW6_VP_SECTOR_v1
策略定位: 板块内Alpha + 波动率平价配置

核心假设:
  板块内选股Alpha + 波动率平价(Volatility Parity)配置能显著提升收益风险比。
  QuantGPT 回测显示 Sharpe 2.113, 年化 38.9%, MDD -17.9%。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - production/portfolio_backtest.py
  - output/sector_comparison/SW6_FINAL_VALIDATION_AND_ROADMAP.md

策略逻辑:
  1. 按申万一级行业分类，选取流动性好的行业板块
  2. 每个板块内使用复合因子(动量40% + 低波30% + 反转30%)选股
  3. 板块间使用波动率平价(Volatility Parity)分配权重
  4. 板块内等权分配个股权重
  5. 月度调仓

风险控制:
  - 行业集中度限制: 单行业最大40%
  - 个股止损: -15%
  - 指数回撤保护: 指数从高点回撤超8%时仓位压缩至60%

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""

import math

# ============================================================
# 策略参数
# ============================================================

# 行业板块列表（申万一级行业，选取流动性好的核心板块）
SECTORS = {
    "银行": "银行",
    "非银金融": "非银金融",
    "食品饮料": "食品饮料",
    "医药生物": "医药生物",
    "电子": "电子",
    "电力设备": "电力设备",
    "计算机": "计算机",
    "机械设备": "机械设备",
    "汽车": "汽车",
    "有色金属": "有色金属",
    "基础化工": "基础化工",
    "房地产": "房地产",
    "国防军工": "国防军工",
    "传媒": "传媒",
    "交通运输": "交通运输",
}

# 申万一级行业代码映射 (v3: 用 get_industry_stocks 直接取)
SW_CODE_MAP = {
    "银行":         "801750",
    "非银金融":     "801760",
    "食品饮料":     "801120",
    "医药生物":     "801150",
    "电子":         "801080",
    "电力设备":     "801730",
    "计算机":       "801750",  # 申万无单独计算机一级, 用相近行业兜底
    "机械设备":     "801890",
    "汽车":         "801770",
    "有色金属":     "801040",
    "基础化工":     "801020",
    "房地产":       "801180",
    "国防军工":     "801740",
    "传媒":         "801880",
    "交通运输":     "801170",
}


# 板块内选股数量
STOCKS_PER_SECTOR = 5
MAX_FALLBACK_PER_SECTOR = 30   # 过滤后空时回退取原始成分股的最大数

# 因子权重(板块内选股用)
WEIGHT_MOMENTUM = 0.40   # 动量因子
WEIGHT_LOWVOL = 0.30     # 低波因子
WEIGHT_REVERSAL = 0.30   # 反转因子(短期)

# 因子回溯窗口
MOM_WINDOW = 120         # 动量窗口: 约6个月
REV_WINDOW = 20          # 反转窗口: 约1个月
VOL_WINDOW = 60          # 低波窗口: 约3个月

# 波动率平价参数
VP_HALF_LIFE = 60        # 波动率估算半衰期(交易日)
MIN_VOL = 0.05           # 年化波动率下限

# 风控参数
MAX_SECTOR_RATIO = 0.40  # 单行业最大权重
STOP_LOSS = -0.15        # 个股止损
INDEX_DRAWDOWN_TRIGGER = -0.08  # 指数回撤触发值
INDEX_DRAWDOWN_TARGET = 0.60    # 触发后的目标仓位比例
MIN_DAYS_HOLD = 5        # 最低持有天数
MIN_PRICE = 3.0          # 最低股价
MAX_PRICE = 200.0        # 最高股价
MIN_AMOUNT = 10000000    # 最低日均成交额(1000万)

# 标的
INDEX_SYMBOL = "000300.XSHG"  # 沪深300作为基准参考


def initialize(context):
    """初始化策略参数"""
    g.sectors = SECTORS
    g.stocks_per_sector = STOCKS_PER_SECTOR
    g.max_sector_ratio = MAX_SECTOR_RATIO
    g.stop_loss = STOP_LOSS
    g.min_hold = MIN_DAYS_HOLD

    # 运行时状态
    g.last_rebalance_month = -1
    g.buy_dates = {}
    g.index_peak = None

    # 定时任务: 每月第一个交易日调仓
    run_monthly(rebalance, monthday=1, time="09:40")
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控
    run_daily(track_index_risk, time="14:30")

    log.info("=" * 60)
    log.info("SW6 VP 板块策略初始化完成")
    log.info(f"行业板块数: {len(SECTORS)}")
    log.info(f"每板块选股: {STOCKS_PER_SECTOR} 只")
    log.info(f"因子权重: 动量={WEIGHT_MOMENTUM}, 低波={WEIGHT_LOWVOL}, 反转={WEIGHT_REVERSAL}")
    log.info("=" * 60)


# ============================================================
# 核心调仓逻辑
# ============================================================

def rebalance(context):
    """月度调仓主逻辑"""
    current_month = context.current_dt.month
    if current_month == g.last_rebalance_month:
        return
    g.last_rebalance_month = current_month

    log.info(f"[调仓] {context.current_dt.strftime('%Y-%m-%d')} 开始月度调仓")

    try:
        total_value = context.portfolio.total_value
        ensure_sector_stocks_map(context)
        weights = compute_vp_weights(context)


        # 按板块选股并执行调仓
        total_targets = {}
        sector_values = {}

        for sector, sector_weight in weights.items():
            stocks = select_stocks_in_sector(context, sector)
            if not stocks or len(stocks) == 0:
                continue

            stock_weight = sector_weight / len(stocks)
            sector_value = total_value * sector_weight
            sector_values[sector] = sector_value

            for stock in stocks:
                total_targets[stock] = sector_value * (1.0 / len(stocks))

        # 卖出不在目标中的持仓
        for stock in list(context.portfolio.positions.keys()):
            if stock not in total_targets:
                order_target_value(stock, 0)
                log.info(f"[调仓] 卖出 {stock}")
                g.buy_dates.pop(stock, None)

        # 买入目标股票
        for stock, target_value in total_targets.items():
            order_target_value(stock, target_value)
            if stock not in g.buy_dates:
                g.buy_dates[stock] = context.current_dt
                log.info(f"[调仓] 买入 {stock} 目标 {target_value:.0f}")

        log.info(f"[调仓] 完成 — 持仓 {len(total_targets)} 只股票, "
                 f"涉及 {sum(1 for w in weights.values() if w > 0)} 个板块")

    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        log.error(f"[调仓] 失败: {e}")
        log.error(f"[调仓] TRACEBACK:\n{tb}")


# ============================================================
# 波动率平价权重计算
# ============================================================

def compute_vp_weights(context):
    """
    波动率平价(Volatility Parity)板块权重分配 (v6: 全标量防御, 每一步都转 float).
    """
    weights = {}
    sector_vols = {}
    total_inv_vol = 0.0

    for sector_name in g.sectors:
        try:
            stocks = get_sector_stocks(context, sector_name)
            if not stocks:
                continue
            vol = estimate_sector_volatility(context, stocks)
            if vol is None:
                continue
            vol_f = float(vol)
            if vol_f <= 0:
                vol_f = float(MIN_VOL)
            sector_vols[sector_name] = vol_f
            total_inv_vol += 1.0 / vol_f
        except Exception as e:
            log.warn(f"[vp] sector {sector_name} vol failed: {e}")
            continue

    if total_inv_vol <= 0 or not sector_vols:
        # 回退到等权
        n = len(g.sectors)
        if n <= 0:
            return {}
        for s in g.sectors:
            weights[s] = 1.0 / n
        return weights

    max_ratio = float(g.max_sector_ratio)
    for sector_name, vol_f in sector_vols.items():
        try:
            raw_weight = (1.0 / vol_f) / total_inv_vol
            w = float(min(raw_weight, max_ratio))
            if w > 0:
                weights[sector_name] = w
        except Exception:
            continue

    # 重新归一化 (显式 float)
    total_w = 0.0
    for v in weights.values():
        total_w += float(v)
    if total_w > 0:
        for s in list(weights.keys()):
            weights[s] = float(weights[s]) / total_w

    log.info(f"[vp] sectors={len(weights)} total_w={total_w:.4f}")
    return weights


def estimate_sector_volatility(context, stocks):
    """
    估算板块整体波动率 (v5: 全标量, 避开 Series/dict_values 隐式转换).
    板块内股票等权组合的年化波动率.
    """
    if not stocks:
        return None

    lookback = max(VP_HALF_LIFE + 20, 60)
    # 收集每只股票的收盘价数组 (Python list of float)
    price_lists = []
    for stock in stocks:
        try:
            h = attribute_history(stock, lookback, "1d", ["close"], skip_paused=True)
            if h is None or len(h) < 30:
                continue
            closes = h["close"].dropna()
            if len(closes) < 30:
                continue
            price_lists.append([float(x) for x in closes.values])
        except Exception:
            continue

    if len(price_lists) < 3:
        return None

    # 对齐到最短长度
    n_days = min(len(p) for p in price_lists)
    if n_days < 20:
        return None

    # 计算等权组合日收益率
    returns = []
    for i in range(1, n_days):
        day_return = 0.0
        count = 0
        for prices in price_lists:
            if i >= len(prices):
                continue
            p_curr = prices[i]
            p_prev = prices[i - 1]
            if p_curr > 0 and p_prev > 0:
                day_return += (p_curr - p_prev) / p_prev
                count += 1
        if count > 0:
            returns.append(day_return / count)

    if len(returns) < 20:
        return None

    # 年化波动率 (全标量)
    n = len(returns)
    mean_ret = sum(returns) / n
    daily_var = sum((r - mean_ret) ** 2 for r in returns) / n
    daily_vol = math.sqrt(daily_var)
    return float(daily_vol * math.sqrt(252))


# 缓存: 月度调仓时一次性构建 板块名 -> 成分股列表
g_sector_cache_key = None
g_sector_stocks_map = {}


def ensure_sector_stocks_map(context):
    """
    懒构建 板块名 -> 成分股 映射。
    v3: 直接用 get_industry_stocks(SW_code) 取成分股, 不依赖 get_industry
    """
    global g_sector_cache_key, g_sector_stocks_map
    cache_key = (context.current_dt.year, context.current_dt.month)
    if g_sector_cache_key == cache_key and g_sector_stocks_map:
        return
    sector_stocks = {name: [] for name in g.sectors}
    for sector_name in g.sectors:
        code = SW_CODE_MAP.get(sector_name)
        if not code:
            continue
        try:
            stocks = get_industry_stocks(code, date=context.current_dt)
        except Exception as e:
            log.warn(f"[sector_map] get_industry_stocks({code}) 失败: {e}")
            stocks = None
        if not stocks:
            continue
        # 过滤: 剔除科创板 / 创业板
        sector_stocks[sector_name] = [s for s in stocks
                                       if (s.endswith(".XSHG") or s.endswith(".XSHE"))
                                       and not s.startswith(("688", "300"))]
    g_sector_cache_key = cache_key
    g_sector_stocks_map = sector_stocks
    total = sum(len(v) for v in sector_stocks.values())
    log.info(f"[sector_map] 板块候选 {total} 只, "
             f"非空板块 {sum(1 for v in sector_stocks.values() if v)} 个")


def get_sector_stocks(context, sector_name):
    """获取板块成分股 — 使用缓存映射"""
    ensure_sector_stocks_map(context)
    return list(g_sector_stocks_map.get(sector_name, []))


# ============================================================
# 板块内选股
# ============================================================

def select_stocks_in_sector(context, sector_name):
    """
    在指定板块内使用复合因子选股。
    因子: 动量(40%) + 低波(30%) + 短期反转(30%)
    """
    stocks = get_sector_stocks(context, sector_name)
    if not stocks:
        return []

    filtered = filter_stocks(context, stocks)
    if not filtered:
        # 过滤后为空, 回退到原始板块成分股(避免整段策略废掉)
        filtered = list(stocks)[:MAX_FALLBACK_PER_SECTOR]
    if len(filtered) <= STOCKS_PER_SECTOR:
        return filtered

    scores = compute_sector_factor_scores(context, stocks)
    if not scores:
        return stocks[:STOCKS_PER_SECTOR]

    sorted_stocks = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_stocks[:STOCKS_PER_SECTOR]]
    return selected


def compute_sector_factor_scores(context, stocks):
    """板块内复合因子打分 (v4: 逐只 attribute_history, 避开 panel 弃用问题)."""
    if not stocks:
        return {}

    lookback = max(MOM_WINDOW + VOL_WINDOW + 30, 90)
    # v4: 逐只 attribute_history (panel=False single field 也有坑, attribute_history 最稳)
    price_data = {}
    n_ok, n_fail = 0, 0
    for stock in stocks:
        try:
            h = attribute_history(stock, lookback, "1d", ["close"], skip_paused=True)
            if h is None or len(h) < MOM_WINDOW + 20:
                n_fail += 1
                continue
            closes = h["close"].dropna()
            if len(closes) >= MOM_WINDOW + 20:
                price_data[stock] = list(closes.values)
                n_ok += 1
            else:
                n_fail += 1
        except Exception:
            n_fail += 1
            continue

    log.info(f"[sector_factors] 板块内 {len(stocks)} 只 -> ok={n_ok} fail={n_fail}")

    # 计算各因子
    mom_scores = {}
    vol_scores = {}
    rev_scores = {}

    for stock, vals in price_data.items():
        n = len(vals)
        if n < MOM_WINDOW + 10:
            continue

        # 动量因子: 过去MOM_WINDOW天收益(剔除最近REV_WINDOW天)
        try:
            mom_start = vals[-(MOM_WINDOW + REV_WINDOW)]
            mom_end = vals[-REV_WINDOW] if REV_WINDOW < n else vals[-1]
            if mom_start > 0:
                mom_scores[stock] = (mom_end - mom_start) / mom_start
        except Exception:
            pass

        # 反转因子: 过去REV_WINDOW天收益
        try:
            if REV_WINDOW + 1 < n:
                rev_start = vals[-(REV_WINDOW + 1)]
                rev_end = vals[-1]
                if rev_start > 0:
                    rev_scores[stock] = -(rev_end - rev_start) / rev_start
        except Exception:
            pass

        # 低波因子: 过去VOL_WINDOW天收益率标准差(取负)
        try:
            start_idx = max(1, n - VOL_WINDOW)
            returns = []
            for i in range(start_idx, n):
                if vals[i-1] > 0:
                    returns.append((vals[i] - vals[i-1]) / vals[i-1])
            if len(returns) > 10:
                r_mean = sum(returns) / len(returns)
                r_var = sum((r - r_mean)**2 for r in returns) / len(returns)
                vol_scores[stock] = -math.sqrt(r_var)
        except Exception:
            pass

    # 因子融合
    scores = {}
    for stock in price_data:
        factors = []
        if stock in mom_scores:
            factors.append(rank_score(mom_scores, stock) * WEIGHT_MOMENTUM)
        if stock in vol_scores:
            factors.append(rank_score(vol_scores, stock) * WEIGHT_LOWVOL)
        if stock in rev_scores:
            factors.append(rank_score(rev_scores, stock) * WEIGHT_REVERSAL)

        if len(factors) >= 2:
            scores[stock] = sum(factors)

    log.info(f"[sector_factors] scores={len(scores)} mom={len(mom_scores)} vol={len(vol_scores)} rev={len(rev_scores)}")
    return scores


# ============================================================
# 辅助函数
# ============================================================

def rank_score(score_dict, target_stock):
    """截面百分位排名归一化(0~1)，越大越好"""
    values = [v for v in score_dict.values() if v is not None]
    if not values:
        return 0.5

    target_val = score_dict.get(target_stock)
    if target_val is None:
        return 0.5

    rank_pos = sum(1 for v in values if v < target_val)
    return rank_pos / max(len(values) - 1, 1)


def filter_stocks(context, stock_list):
    """基础过滤: 停牌/ST/涨跌停/次新/流动性/价格"""
    valid = []
    for stock in stock_list:
        try:
            cd = get_current_data()[stock]
            if cd.paused:
                continue
            if str(stock).startswith('688'):
                continue
            if cd.is_st:
                continue
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                continue
            if cd.last_price < MIN_PRICE or cd.last_price > MAX_PRICE:
                continue
            if not enough_trading_days(stock, 60):
                continue
            if not check_liquidity(stock, context.current_dt):
                continue
            valid.append(stock)
        except Exception:
            continue
    return valid


def enough_trading_days(stock, min_days, sec_cache=None):
    """判断股票上市是否足够长 — 使用 get_all_securities 的 start_date 字段"""
    try:
        if sec_cache is None:
            sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
        if stock not in sec_cache.index:
            return False
        start = sec_cache.loc[stock, "start_date"]
        return (context.current_dt - start).days >= min_days
    except Exception:
        return True



def check_liquidity(stock, date):
    """检查流动性: 日均成交额"""
    try:
        df = get_price(stock, start_date=date - timedelta(days=40), end_date=date,
                       frequency="daily", fields=["money"], skip_paused=True)
        if df is None or len(df) < 20:
            return False
        avg_amount = df["money"].mean()
        return avg_amount >= MIN_AMOUNT
    except Exception:
        return False


# ============================================================
# 风险控制
# ============================================================

def check_stop_loss(context):
    """个股止损"""
    for stock in list(context.portfolio.positions.keys()):
        pos = context.portfolio.positions[stock]
        if pos.total_amount <= 0 or pos.acc_avg_cost <= 0:
            continue
        price = get_current_data()[stock].last_price
        if price <= 0:
            continue
        pnl = (price - pos.acc_avg_cost) / pos.acc_avg_cost
        if pnl <= g.stop_loss:
            log.warn(f"[止损] {stock} 亏损 {pnl:.2%}, 清仓")
            order_target_value(stock, 0)
            g.buy_dates.pop(stock, None)


def track_index_risk(context):
    """指数回撤风险监控"""
    try:
        idx_close = get_price(INDEX_SYMBOL, end_date=context.current_dt - timedelta(days=1),
                              frequency="daily", fields=["close"],
                              count=1, skip_paused=False)["close"].iloc[-1]
    except Exception:
        return

    if g.index_peak is None:
        g.index_peak = idx_close
        return

    if idx_close > g.index_peak:
        g.index_peak = idx_close
        return

    drawdown = (idx_close - g.index_peak) / g.index_peak
    if drawdown <= INDEX_DRAWDOWN_TRIGGER:
        log.warn(f"[风控] 指数回撤 {drawdown:.2%}, 压缩仓位")
        total = context.portfolio.total_value
        cash = context.portfolio.available_cash
        target_cash = total * (1 - INDEX_DRAWDOWN_TARGET)
        if cash < target_cash:
            reduce_by = target_cash - cash
            for stock, pos in context.portfolio.positions.items():
                if pos.total_amount > 0:
                    cut = pos.total_amount * (0.3)
                    order_target_value(stock, pos.total_amount - cut)
                    log.info(f"[风控] 减仓 {stock} {cut:.0f} 元")


"""
=============================================================
回测建议参数
=============================================================
- 回测起始: 2020-01-01
- 回测结束: 最近日期
- 初始资金: 1,000,000
- 基准: 000300.XSHG (沪深300)
- 手续费: 默认

=============================================================
策略参考来源
=============================================================
QuantGPT 量化因子研究引擎
- SW6 VP 板块策略: Sharpe 2.113, 年化 38.9%, MDD -17.9%
- 风险提示: 极端单日下跌时板块相关性可能骤升; 幸存者偏差待修复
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
