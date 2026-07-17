"""
CSI1000 低波稳定 10 因子选股策略
========================================

策略编号: CSI1000_LOWVOL_STABLE_v1
策略定位: 中证1000小盘低波 / 成交稳定 / 价量低相关复合选股

核心假设:
  小盘低波动、成交稳定性强、价量相关性低的股票存在持续 Alpha。
  该方向在 QuantGPT 研究中通过 10/10 Real OOS 验证，
  测试期 IC 全为正，OOS Sharpe Ratio 0.81~1.62。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - REAL_FINAL_RESULTS.md
  - production/STRATEGY_AUDIT_FULL_PROCESS.md

策略逻辑:
  1. 股票池：中证1000 指数成份股
  2. 因子构建：
     a) 低波动因子 — 20日收益率标准差（权重 35%）
       60日收益率标准差（权重 25%）
     b) 成交稳定因子 — 20日成交量变异系数 CV = std/mean（权重 25%）
     c) 价量低相关因子 — 20日价格-成交量滚动相关性取负值（权重 15%）
  3. 复合打分：各因子经截面 rank 标准化后加权求和
  4. 选股数量：持仓 25 只（每月调仓时选出排名前 25）
  5. 调仓频率：每月第一个交易日
  6. 风险控制：
     - 个股最大持仓比例不超过 8%
     - 跌停/停牌/ST 过滤
     - 当个股从持仓日最高点回撤超过 15% 时减半仓
     - 指数连续下跌超过 5% 时启动仓位压缩

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""



# ============================================================
# 100-share helper (v4 fix)
# ============================================================
def _safe_order_value(context, stock, target_value):
    try:
        if target_value is None or target_value <= 0:
            return 0
        cd = get_current_data().get(stock)
        if cd is None:
            return 0
        price = getattr(cd, "last_price", 0) or getattr(cd, "close", 0)
        if price is None or price <= 0:
            return 0
        shares = int(target_value / price / 100) * 100
        if shares < 100:
            return 0
        order(stock, shares)
        return shares
    except Exception as e:
        log.warn("[order_helper] %s 失败: %s" % (stock, e))
        return 0


def _safe_close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)  # §15.6: 保留原 try/except 结构
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[close_helper] %s 失败: %s" % (stock, e))



def initialize(context):
    """初始化策略参数"""
    # --- 策略参数 ---
    g.stock_num = 25                          # 持仓数量
    g.max_position_pct = 0.08                 # 个股最大仓位
    g.stop_loss_drawdown = 0.15               # 个股回撤止损线
    g.index_shrink_threshold = -0.05          # 指数连续跌幅阈值
    g.lookback_vol_20 = 20                    # 20日波动率窗口
    g.lookback_vol_60 = 60                    # 60日波动率窗口
    g.lookback_cv = 20                        # 成交变异系数窗口
    g.lookback_corr = 20                      # 价量相关性窗口

    # --- 因子权重 ---
    g.weight_vol20 = 0.35
    g.weight_vol60 = 0.25
    g.weight_cv = 0.25
    g.weight_corr = 0.15

    # --- 标的 ---
    g.index_symbol = "000852.XSHG"            # 中证1000指数代码
    g.index_etf_symbol = "512100.XSHG"        # 南方中证1000ETF(用于参考)

    # --- 运行时状态 ---
    g.last_trade_month = -1                   # 上次调仓月份
    g.index_peak = None                       # 指数峰值跟踪(用于仓位压缩)
    g.stock_buy_price = {}                    # 记录买入成本价
    g.stock_peak_price = {}                   # 记录持仓期最高价

    # --- 设置定时任务：每月第一个交易日调仓 ---
    run_monthly(rebalance, monthday=1, time="09:35")
    # --- 每日盘后检查止损 ---
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控

    # --- 打印策略摘要 ---
    log.info("=" * 60)
    log.info("CSI1000 低波稳定策略 初始化完成")
    log.info(f"股票池: {g.index_symbol}")
    log.info(f"持仓数量: {g.stock_num}")
    log.info(f"调仓频率: 每月首个交易日")
    log.info(f"因子权重: vol20={g.weight_vol20}, vol60={g.weight_vol60}, "
             f"cv={g.weight_cv}, corr={g.weight_corr}")
    log.info("=" * 60)


def handle_bar(context, data):
    """每日 Bar 回调 — 主要负责指数风险监控"""
    track_index_risk(context, data)


# ==============================================================
#  调仓核心逻辑
# ==============================================================

def rebalance(context):
    """每月调仓主逻辑"""
    current_month = context.current_dt.month
    # 防止同月重复调仓
    if current_month == g.last_trade_month:
        return
    g.last_trade_month = current_month

    log.info(f"[调仓] {context.current_dt.strftime('%Y-%m-%d')} 开始月度调仓")

    # Step 1: 获取股票池
    stock_list = get_index_stocks(g.index_symbol)
    stock_list = filter_stocks(context, stock_list)
    if len(stock_list) < g.stock_num:
        log.warn(f"[调仓] 有效股票 {len(stock_list)} 只，不足 {g.stock_num}")
        return

    # Step 2: 计算各因子得分
    scores = compute_composite_score(context, stock_list)

    # Step 3: 选取得分最高的股票
    sorted_stocks = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_stocks[:g.stock_num]]
    if not selected:
        log.warn("[调仓] 选股为空, 跳过本次调仓")
        return

    # Step 4: 调仓执行
    if not selected:
        log.warn("[调仓] 选股为空, 跳过本次调仓")
        return
    target_weight = 1.0 / len(selected)
    total_value = context.portfolio.total_value

    # 卖出不在持仓中的股票
    for stock in list(context.portfolio.positions.keys()):
        if stock not in selected:
            _safe_close_position(context, stock)
            log.info("[调仓] 卖出 %s" % stock)

    # 买入新选出的股票
    for stock in selected:
        current_weight = min(target_weight, g.max_position_pct)
        target_value = total_value * current_weight
        if stock in context.portfolio.positions:
            current_value = context.portfolio.positions[stock].total_amount
            if abs(current_value - target_value) / total_value < 0.005:
                continue
        _safe_order_value(context, stock, target_value)
        try:
            cd = get_current_data().get(stock)
            if cd:
                # §15.6 patch: cd.close 已弃用,改用 .last_price 兜底
                px = getattr(cd, "last_price", None)
                if px and px > 0:
                    g.stock_buy_price[stock] = float(px)
                    g.stock_peak_price[stock] = float(px)
        except Exception:
            pass

    log.info(f"[调仓] 完成 — 买入 {len(selected)} 只股票")
    # 重置指数峰值跟踪
    g.index_peak = get_current_data()[g.index_etf_symbol].last_price


# ==============================================================
#  选股过滤
# ==============================================================

def filter_stocks(context, stock_list):
    """对股票池进行基础过滤"""
    current_data = get_current_data()
    valid_stocks = []
    # 批量获取上市日期 (避免 per-stock 调用 get_all_securities)
    try:
        sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
    except Exception:
        sec_cache = None

    for stock in stock_list:
        try:
            cd = current_data[stock]
            if cd.paused:
                continue
            if str(stock).startswith('688'):
                continue
            if cd.is_st:
                continue
            # 跳过涨停/跌停
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                continue
            # 跳过上市不足 60 个交易日的次新股
            if not enough_trading_days(stock, 60, sec_cache):
                continue
            valid_stocks.append(stock)
        except Exception as e:
            log.warn(f"[filter] {stock} excluded: {e}")
            continue

    log.info(f"[filter] {len(stock_list)} -> {len(valid_stocks)} stocks")
    return valid_stocks


def enough_trading_days(stock, min_days, sec_cache=None):
    """判断股票上市是否足够长 — 使用 get_all_securities 的 start_date 字段做批量过滤"""
    try:
        if sec_cache is None:
            sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
        if stock not in sec_cache.index:
            return False
        start = sec_cache.loc[stock, "start_date"]
        return (context.current_dt - start).days >= min_days
    except Exception:
        return True


# ==============================================================
#  因子计算
# ==============================================================


def _compute_factors_per_stock(context, stock_list, need_days):
    """Per-stock fallback when batch get_price(panel=True) fails.
    Uses attribute_history() one stock at a time."""
    factors = {"vol20": {}, "vol60": {}, "cv": {}, "corr": {}}
    for stock in stock_list:
        try:
            hist = attribute_history(stock, need_days, "1d",
                                     ["close", "volume"],
                                     skip_paused=True)
            closes = hist["close"].dropna().values
            volumes = hist["volume"].dropna().values
            if len(closes) >= g.lookback_vol_20 + 1:
                rets20 = (closes[-(g.lookback_vol_20+1):][1:] - closes[-(g.lookback_vol_20+1):][:-1]) / closes[-(g.lookback_vol_20+1):][:-1]
                if len(rets20) >= 2:
                    factors["vol20"][stock] = float(rets20.std(ddof=1))
            if len(closes) >= g.lookback_vol_60 + 1:
                rets60 = (closes[-(g.lookback_vol_60+1):][1:] - closes[-(g.lookback_vol_60+1):][:-1]) / closes[-(g.lookback_vol_60+1):][:-1]
                if len(rets60) >= 2:
                    factors["vol60"][stock] = float(rets60.std(ddof=1))
            if len(volumes) >= g.lookback_cv:
                recent_vol = volumes[-g.lookback_cv:]
                mean_v = float(recent_vol.mean())
                std_v = float(recent_vol.std(ddof=1))
                if mean_v > 0:
                    factors["cv"][stock] = std_v / mean_v
            if len(closes) >= g.lookback_corr + 1 and len(volumes) >= g.lookback_corr:
                p = closes[-(g.lookback_corr):]
                v = volumes[-(g.lookback_corr):]
                if len(p) >= 2 and len(v) >= 2:
                    pm = float(p.mean()); vm = float(v.mean())
                    num = float(((p - pm) * (v - vm)).sum())
                    den = float(((p - pm)**2).sum()**0.5 * ((v - vm)**2).sum()**0.5)
                    if den > 0:
                        r = num / den
                        factors["corr"][stock] = max(-1.0, min(1.0, r))
        except Exception:
            continue
    return factors


def compute_composite_score(context, stock_list):
    """
    复合打分:
      score = rank(vol20_inv) * w20 + rank(vol60_inv) * w60
            + rank(cv_inv) * w_cv + rank(corr_neg) * w_corr

    其中 rank 为截面百分位排名 (0~1)，方向统一为越大越好。
    使用 batch get_price 一次拿到所有股票数据，避免 per-stock 超时。
    """
    if not stock_list:
        return {}
    # 需要 lookback_vol_60 天数据来算 vol60
    need_days = max(g.lookback_vol_60, g.lookback_cv, g.lookback_corr) + 10
    end = context.current_dt
    start = end - timedelta(days=int(need_days * 1.5))

    factors = {"vol20": {}, "vol60": {}, "cv": {}, "corr": {}}
    # §15.6 patch: panel=True 已弃用,直接走 per-stock attribute_history fallback
    use_panel = False
    try:
        panel = None  # §15.6: 不再用 get_price batch panel, 改 per-stock
        if panel is None or panel["close"].shape[1] == 0:
            use_panel = False
            log.warn("[csi1000] panel=True 返回空, 改走 per-stock attribute_history")
        if use_panel:
            for stock in stock_list:
                try:
                    if stock not in panel["close"].columns or stock not in panel["volume"].columns:
                        continue
                    closes = panel["close"][stock].dropna().values
                    volumes = panel["volume"][stock].dropna().values
                    if len(closes) >= g.lookback_vol_20 + 1:
                        rets20 = (closes[-(g.lookback_vol_20+1):][1:] - closes[-(g.lookback_vol_20+1):][:-1]) / closes[-(g.lookback_vol_20+1):][:-1]
                        if len(rets20) >= 2:
                            factors["vol20"][stock] = float(rets20.std(ddof=1))
                    if len(closes) >= g.lookback_vol_60 + 1:
                        rets60 = (closes[-(g.lookback_vol_60+1):][1:] - closes[-(g.lookback_vol_60+1):][:-1]) / closes[-(g.lookback_vol_60+1):][:-1]
                        if len(rets60) >= 2:
                            factors["vol60"][stock] = float(rets60.std(ddof=1))
                    if len(volumes) >= g.lookback_cv:
                        recent_vol = volumes[-g.lookback_cv:]
                        mean_v = float(recent_vol.mean())
                        std_v = float(recent_vol.std(ddof=1))
                        if mean_v > 0:
                            factors["cv"][stock] = std_v / mean_v
                    if len(closes) >= g.lookback_corr + 1 and len(volumes) >= g.lookback_corr:
                        p = closes[-(g.lookback_corr):]
                        v = volumes[-(g.lookback_corr):]
                        if len(p) >= 2 and len(v) >= 2:
                            pm = float(p.mean()); vm = float(v.mean())
                            num = float(((p - pm) * (v - vm)).sum())
                            den = float(((p - pm)**2).sum()**0.5 * ((v - vm)**2).sum()**0.5)
                            if den > 0:
                                r = num / den
                                factors["corr"][stock] = max(-1.0, min(1.0, r))
                except Exception:
                    continue
    except Exception as e:
        log.warn(f"[csi1000] batch get_price panel=True failed: {e}, falling back to per-stock")
        use_panel = False

    if not use_panel:
        factors = _compute_factors_per_stock(context, stock_list, need_days)

    scores = {}
    for stock in stock_list:
        vol20 = factors["vol20"].get(stock)
        vol60 = factors["vol60"].get(stock)
        cv = factors["cv"].get(stock)
        corr = factors["corr"].get(stock)
        if vol20 is None or vol60 is None or cv is None:
            continue
        # corr 缺失时仍可入选, 用 0 中性值代替
        score = (
            rank_inv(factors["vol20"], stock) * g.weight_vol20
            + rank_inv(factors["vol60"], stock) * g.weight_vol60
            + rank_inv(factors["cv"], stock) * g.weight_cv
            + (rank_neg(factors["corr"], stock) if factors["corr"].get(stock) is not None else 0.0) * g.weight_corr
        )
        scores[stock] = score
    log.info(f"[csi1000] composite scores: {len(scores)}/{len(stock_list)} stocks scored")
    return scores


def calc_volatility(stock, window):
    """计算收益率标准差（波动率）"""
    hist = attribute_history(stock, window + 1, "1d", ["close"], skip_paused=True)
    close = hist["close"].values
    if len(close) < window:
        return None
    returns = (close[1:] - close[:-1]) / close[:-1]
    return returns.std(ddof=1)


def calc_volume_cv(stock, window):
    """计算成交量变异系数 CV = std(volume) / mean(volume)"""
    hist = attribute_history(stock, window, "1d", ["volume"], skip_paused=True)
    volume = hist["volume"].values
    if len(volume) < window:
        return None
    mean_v = volume.mean()
    if mean_v <= 0:
        return None
    return volume.std(ddof=1) / mean_v


def calc_price_volume_corr(stock, window):
    """计算价格与成交量的滚动 Pearson 相关性"""
    hist = attribute_history(stock, window, "1d", ["close", "volume"], skip_paused=True)
    close = hist["close"].values
    volume = hist["volume"].values
    if len(close) < window or len(volume) < window:
        return None
    # 手动计算相关系数
    n = len(close)
    sum_x = close.sum()
    sum_y = volume.sum()
    sum_xy = (close * volume).sum()
    sum_xx = (close ** 2).sum()
    sum_yy = (volume ** 2).sum()
    denom = (n * sum_xx - sum_x ** 2) * (n * sum_yy - sum_y ** 2)
    if denom <= 0:
        return 0.0
    r = (n * sum_xy - sum_x * sum_y) / (denom ** 0.5)
    return max(-1.0, min(1.0, r))


# ==============================================================
#  Rank 转换函数
# ==============================================================

def rank_inv(factor_dict, target_stock):
    """
    因子值取负后 rank 归一化至 [0, 1]。
    用于"越小越好"的因子（波动率、变异系数），
    使其排名越大越好。
    """
    values = [v for v in factor_dict.values() if v is not None]
    if not values:
        return 0.0
    target_val = factor_dict.get(target_stock)
    if target_val is None:
        return 0.0
    # 对负值进行排序（即原值越小，rank 越高）
    neg_values = [-v for v in values]
    neg_target = -target_val
    rank_pos = sum(1 for v in neg_values if v < neg_target)
    return rank_pos / max(len(values) - 1, 1)


def rank_neg(factor_dict, target_stock):
    """
    因子值取负后 rank 归一化至 [0, 1]。
    用于价量相关性（我们希望相关性低，即负相关性值越大越好）。
    """
    values = [v for v in factor_dict.values() if v is not None]
    if not values:
        return 0.0
    target_val = factor_dict.get(target_stock)
    if target_val is None:
        return 0.0
    # 取负：相关性越低（越接近 -1），score 越高
    neg_values = [-v for v in values]
    neg_target = -target_val
    rank_pos = sum(1 for v in neg_values if v < neg_target)
    return rank_pos / max(len(values) - 1, 1)


# ==============================================================
#  风险控制
# ==============================================================

def track_index_risk(context, data):
    """跟踪指数风险 — 连续大跌时压缩仓位"""
    etf_close = get_current_data()[g.index_etf_symbol].last_price
    if g.index_peak is None:
        g.index_peak = etf_close
        return

    # 更新指数峰值
    if etf_close > g.index_peak:
        g.index_peak = etf_close
        return

    # 计算从峰值回撤
    drawdown = (etf_close - g.index_peak) / g.index_peak

    if drawdown <= g.index_shrink_threshold:
        log.warn(f"[风控] 指数回撤 {drawdown:.2%} 触发仓位压缩")
        total_value = context.portfolio.total_value
        current_cash = context.portfolio.available_cash
        target_cash_ratio = min(0.5, abs(drawdown))
        target_cash = total_value * target_cash_ratio

        if current_cash < target_cash:
            reduce_amount = target_cash - current_cash
            # 按持仓市值比例卖出
            for stock, position in context.portfolio.positions.items():
                sell_value = position.total_amount * (reduce_amount / total_value)
                if sell_value > 100:
                    try:
                        diff = int((position.total_amount - sell_value) / 100) * 100
                        if diff >= 100:
                            order(stock, -diff)
                    except Exception:
                        pass
                    log.info(f"[风控] 减仓 {stock} 卖出 {sell_value:.0f} 元")


def check_stop_loss(context):
    """个股止损检查 — 从持仓最高点回撤超过阈值时减半仓"""
    current_data = get_current_data()

    for stock in context.portfolio.positions:
        current_price = current_data[stock].last_price
        if stock not in g.stock_peak_price:
            g.stock_peak_price[stock] = current_price
            continue

        # 更新持仓期最高价
        if current_price > g.stock_peak_price[stock]:
            g.stock_peak_price[stock] = current_price
            continue

        # 计算回撤
        drawdown = (current_price - g.stock_peak_price[stock]) / g.stock_peak_price[stock]
        if drawdown <= -g.stop_loss_drawdown:
            current_value = context.portfolio.positions[stock].total_amount
            target_value = current_value * 0.5
            _safe_order_value(context, stock, target_value)
            log.warn(f"[止损] {stock} 回撤 {drawdown:.2%}，减半仓至 {target_value:.0f} 元")


# ==============================================================
#  辅助函数
# ==============================================================

# Using JoinQuant built-in get_current_data()


# ==============================================================
#  策略备注（不参与执行）
# ==============================================================

"""
================================================================
回测建议参数
================================================================
- 回测起始: 2018-01-01（建议使用完整的市场周期）
- 回测结束: 最近日期
- 初始资金: 1,000,000
- 基准: 000852.XSHG（中证1000）
- 手续费: 默认（买入万3，卖出千1+万3）
- 滑点: 默认 0.01

================================================================
策略参考来源
================================================================
QuantGPT 量化因子研究引擎
- CSI1000 低波稳定 10 因子：10/10 Real OOS pass
- OOS Sharpe Ratio: 0.81 ~ 1.62
- 风险提示：熊市可能失效；因子主成分偏单一；实盘 PIT 后收益可能下修

建议后续优化方向:
  1. 加入市场体制识别 (regime switching)
  2. 行业中性化处理避免行业集中
  3. 加入 PIT (Point-in-Time) 数据对齐
  4. 考虑交易成本与冲击成本模型
================================================================
"""
