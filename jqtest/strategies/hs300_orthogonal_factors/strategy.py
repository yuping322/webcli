"""
HS300 正交因子组选股策略
============================================

策略编号: HS300_ORTHOGONAL_v1
策略定位: 沪深300大盘股低相关稳定信号复合选股

核心假设:
  沪深300大盘股池虽然同质化程度高，但仍存在少量低相关系数的
  稳定Alpha信号。通过正交化处理挑选低相关因子组合，可以在
  大盘股中获得超额收益。
  QuantGPT验证: 3因子test S=2.23, full S=1.32。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - output/stable_v9_final_report.md

因子体系:
  1. 低波因子(60日): 低波动异象在大盘股同样存在
  2. 动量因子(6月-1月): 剔除短期反转的中期动量
  3. BP价值因子: 市净率倒数(账面市值比效应)
  4. 质量因子: ROE(盈利能力因子)
  5. 成交额变化因子: 成交额趋势(流动性Alpha)

正交处理: 计算因子间相关系数, 当|r|>0.70时, 剔除其中一个。

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""

import math

# ============================================================
# 参数配置
# ============================================================

INDEX_SYMBOL = "000300.XSHG"     # 沪深300
SELECT_NUM = 30                   # 持仓数量
MAX_FACTOR_CORR = 0.70            # 因子相关性阈值

# 因子窗口
VOL_WINDOW = 60                   # 低波窗口
MOM_WINDOW = 120                  # 动量窗口(6个月)
MOM_SKIP = 20                     # 动量跳过(1个月)
REV_WINDOW = 20                   # 反转窗口

# 风控
STOP_LOSS = -0.12
MAX_POS_PCT = 0.06
MIN_HOLD = 5
MIN_PRICE = 8.0
MIN_AMOUNT = 50000000


def initialize(context):
    """初始化"""
    g.index = INDEX_SYMBOL
    g.select_num = SELECT_NUM
    g.max_corr = MAX_FACTOR_CORR
    g.sl = STOP_LOSS
    g.max_pos = MAX_POS_PCT
    g.min_hold = MIN_HOLD

    g.buy_dates = {}
    g.last_month = -1

    run_monthly(rebalance, monthday=1, time="09:40")
    run_daily(check_stop_loss, time="open")

    log.info("=" * 60)
    log.info("HS300 正交因子组策略初始化")
    log.info(f"股票池: 沪深300")
    log.info(f"因子: 低波 + 动量(6M-1M) + BP + ROE + 成交额变化")
    log.info(f"因子正交阈值: |r|<{MAX_FACTOR_CORR}")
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

    stocks = get_index_stocks(g.index)
    stocks = filter_stocks(context, stocks)
    if len(stocks) < g.select_num:
        log.warn(f"有效股票不足: {len(stocks)}")
        return

    # 计算因子并正交化
    scores = compute_orthogonal_scores(context, stocks)

    if not scores:
        log.error("因子计算失败")
        return

    # 选股
    sorted_s = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_s[:g.select_num]]

    # 执行
    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos)

    for s in list(context.portfolio.positions.keys()):
        if s not in selected:
            order_target_value(s, 0)
            g.buy_dates.pop(s, None)

    for s in selected:
        order_target_value(s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    log.info(f"[调仓] 完成, 买入 {len(selected)} 只")


# ============================================================
# 因子计算 + 正交化
# ============================================================

def compute_orthogonal_scores(context, stocks):
    """
    计算多因子得分，进行正交化处理:
    1. 计算每个因子值
    2. 截面rank归一化
    3. 检查因子间相关性，剔除高度相关的因子
    4. 剩余因子等权合成
    """
    end = context.current_dt
    start = end - timedelta(days=MOM_WINDOW + VOL_WINDOW + 40)

    # 批量获取行情数据 — 一次 API 调用拿全部股票
    price_data = {}
    try:
        panel = get_price(stocks, start_date=start, end_date=end,
                          frequency="daily",
                          fields=["close", "volume", "money", "high", "low"],
                          skip_paused=False, fq="pre", panel=False)
        if panel is not None:
            min_len = max(MOM_WINDOW + 5, VOL_WINDOW + 5)
            for s in stocks:
                try:
                    if panel["close"].shape[1] == 0 or s not in panel["close"].columns:
                        continue
                    closes = panel["close"][s].dropna()
                    if len(closes) >= min_len:
                        # 构造一个简单的 DataFrame-like dict
                        price_data[s] = {
                            "close": panel["close"][s],
                            "volume": panel["volume"][s],
                            "money": panel["money"][s],
                            "high": panel["high"][s],
                            "low": panel["low"][s],
                        }
                except Exception:
                    continue
    except Exception as e:
        log.warn(f"[orthogonal] batch get_price failed: {e}")

    if len(price_data) < g.select_num:
        log.warn(f"[orthogonal] price_data only {len(price_data)} stocks")
        return {}

    # 计算各因子原始值
    f_lowvol = {}    # 低波(逆向)
    f_momentum = {}  # 动量
    f_bp = {}        # 账面市值比
    f_roe = {}       # ROE
    f_amount = {}    # 成交额变化

    for s, df_dict in price_data.items():
        try:
            # price_data[s] is now a dict of pandas Series (from batch get_price with panel=True)
            vals = df_dict["close"].dropna().values

            # 低波因子: 60日波动率(逆向)
            rets = [(vals[i] - vals[i-1]) / vals[i-1]
                    for i in range(max(1, len(vals)-VOL_WINDOW), len(vals))]
            if len(rets) >= 20:
                r_mean = sum(rets) / len(rets)
                r_var = sum((r - r_mean)**2 for r in rets) / len(rets)
                f_lowvol[s] = -math.sqrt(r_var)

            # 动量因子: 6月收益 - 1月收益
            if len(vals) > MOM_WINDOW + MOM_SKIP:
                mom_long = (vals[-(MOM_SKIP + 1)] - vals[-(MOM_WINDOW + MOM_SKIP)]) / vals[-(MOM_WINDOW + MOM_SKIP)]
                f_momentum[s] = mom_long

            # 成交额变化因子: 过去5日均额 / 过去20日均额
            amount_vals = df_dict["money"].dropna().values
            if len(amount_vals) >= 20:
                ma5 = amount_vals[-5:].mean()
                ma20 = amount_vals[-20:].mean()
                if ma20 > 0:
                    f_amount[s] = ma5 / ma20
                else:
                    f_amount[s] = 1.0

        except Exception:
            continue

    # 基本面因子: 使用聚宽基本面数据
    for s in price_data:
        try:
            # BP因子 (市净率倒数) - 使用valuation表
            vdf = get_fundamentals(
                query(valuation.pb_ratio).filter(valuation.code == s),
                date=end
            )
            if vdf is not None and len(vdf) > 0:
                pb = vdf["pb_ratio"].iloc[0]
                if pb is not None and pb > 0 and not math.isnan(pb):
                    f_bp[s] = 1.0 / pb

            # ROE因子
            idf = get_fundamentals(
                query(indicator.roe).filter(indicator.code == s),
                date=end
            )
            if idf is not None and len(idf) > 0:
                roe = idf["roe"].iloc[0]
                if roe is not None and not math.isnan(roe):
                    f_roe[s] = roe / 100.0  # 百分比转小数

        except Exception:
            continue

    # 整理各因子, 确保有足够的覆盖
    all_factors = {
        "lowvol": f_lowvol,
        "momentum": f_momentum,
        "bp": f_bp,
        "roe": f_roe,
        "amount_trend": f_amount,
    }

    # 过滤: 至少需要3个因子有值的股票
    scores = {}
    for s in price_data:
        # rank归一化各因子
        factor_ranks = []
        factor_names = []

        for fname, fdict in all_factors.items():
            if s in fdict:
                r = rank_pct(fdict, s)
                factor_ranks.append(r)
                factor_names.append(fname)

        if len(factor_ranks) >= 3:
            # 正交化: 检查选中的因子间相关性
            selected_ranks = orthogonal_filter(context, stocks,
                                                factor_names, factor_ranks,
                                                all_factors)
            if selected_ranks:
                scores[s] = sum(selected_ranks) / len(selected_ranks)

    return scores


def orthogonal_filter(context, stocks, factor_names, factor_ranks, all_factors):
    """
    正交过滤: 剔除相关性过高的因子。
    保留原则: IC优先 -> 低相关优先。
    """
    if len(factor_names) <= 2:
        return factor_ranks

    # 计算各因子间的截面相关性
    n = len(factor_names)
    corr_matrix = [[0.0] * n for _ in range(n)]

    for i in range(n):
        for j in range(i + 1, n):
            fi = all_factors[factor_names[i]]
            fj = all_factors[factor_names[j]]

            common = [s for s in fi if s in fj]
            if len(common) < 20:
                continue

            vi = [fi[s] for s in common]
            vj = [fj[s] for s in common]
            r = pearson_corr(vi, vj)
            corr_matrix[i][j] = r
            corr_matrix[j][i] = r

    # 贪心选择: 保留低相关的因子
    kept = list(range(n))
    changed = True
    while changed:
        changed = False
        for i in range(len(kept)):
            for j in range(i + 1, len(kept)):
                if abs(corr_matrix[kept[i]][kept[j]]) > g.max_corr:
                    # 移除其中一个(保留IC更高的, 这里简化: 移除序号大的)
                    kept.pop(j)
                    changed = True
                    break
            if changed:
                break

    return [factor_ranks[i] for i in kept if i < len(factor_ranks)]


def pearson_corr(x, y):
    """Pearson相关系数"""
    n = len(x)
    if n < 5:
        return 0
    mx = sum(x) / n
    my = sum(y) / n
    num = sum((x[i] - mx) * (y[i] - my) for i in range(n))
    denom = math.sqrt(sum((x[i] - mx)**2 for i in range(n)) *
                       sum((y[i] - my)**2 for i in range(n)))
    if denom == 0:
        return 0
    return num / denom


# ============================================================
# 工具函数
# ============================================================

def rank_pct(fdict, target):
    """截面百分位排名"""
    vals = [v for v in fdict.values() if v is not None]
    if not vals:
        return 0.5
    tv = fdict.get(target)
    if tv is None:
        return 0.5
    pos = sum(1 for v in vals if v < tv)
    return pos / max(len(vals) - 1, 1)


def filter_stocks(context, stocks):
    """基础过滤"""
    # 批量获取上市日期缓存 (避免 per-stock 调用 get_all_securities)
    try:
        sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
    except Exception:
        sec_cache = None
    valid = []
    for s in stocks:
        try:
            cd = get_current_data()[s]
            if cd.paused:
                continue
            if str(s).startswith('688'):
                continue
            if cd.is_st:
                continue
            if cd.last_price <= MIN_PRICE:
                continue
            # §4.2: 防止 None == None 误判 (非持仓股票属性为 None)
            hl = getattr(cd, "high_limit", None)
            ll = getattr(cd, "low_limit", None)
            last = getattr(cd, "last_price", None)
            if hl is not None and last is not None and last >= hl:
                continue
            if ll is not None and last is not None and last <= ll:
                continue
                continue
            if not enough_days(s, 120, sec_cache):
                continue
            valid.append(s)
        except Exception as e:
            log.warn(f"[filter] {s} excluded: {e}")
            continue
    log.info(f"[filter] {len(stocks)} -> {len(valid)} stocks")
    return valid


def enough_days(stock, n, sec_cache=None):
    try:
        if sec_cache is None:
            sec_cache = get_all_securities(types=["stock"], date=context.current_dt)
        if stock not in sec_cache.index:
            return False
        start = sec_cache.loc[stock, "start_date"]
        # §11.1: sec_info.loc[s, ...] 在某些 JQ 版本抛 KeyError/TypeError,
        # 外部已有 try/except 兜底, 此处只 fallback 到 True
        try:
            return (context.current_dt - start).days >= n
        except Exception:
            return True
    except Exception:
        return True


def check_stop_loss(context):
    """止损"""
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


"""
=============================================================
回测建议
=============================================================
- 回测起始: 2018-01-01
- 基准: 000300.XSHG (沪深300)
- 初始资金: 1,000,000
- 风险提示: Val期(2022-2023)可能偏弱; 低波因子在大盘股中
  的效果不如小盘; 基本面因子存在PIT对齐问题

QuantGPT 参考:
  - HS300 3因子test S=2.23, full S=1.32
  - 跨池风险平价 S=0.92, Ret 11.7%/年, MDD -17.0%
  - 建议重建行业快照后做配置池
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
