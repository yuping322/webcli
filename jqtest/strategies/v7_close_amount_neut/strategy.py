"""
v7 Close-Amount 行业中性化选股策略
==============================================

策略编号: V7_CLOSE_AMOUNT_NEUT_v1
策略定位: 行业中性化后的成交额/价格波动低波选股

核心假设:
  在申万一级行业内进行中性化处理后，成交额稳定且价格波动低的
  股票存在显著Alpha。该因子在regime-adaptive框架中是唯一被选中的
  核心因子，test S=1.396, 2026 S=2.848。

参考来源:
  - docs/QUANTGPT_FACTOR_STRATEGY_LANDSCAPE.md
  - output/regime_adaptive_v3/regime_adaptive_report.md

因子体系:
  1. close_amount_neut: 收盘价与成交额组合因子, 行业中性化
  2. 低波因子(20日): 收益率标准差, 行业中性化
  3. 成交稳定因子: 成交额变异系数CV, 行业中性化

行业中性化方法:
  在每个申万一级行业内计算因子的zscore, 以剔除行业暴露。

作者: QuantGPT Strategy Team
创建日期: 2026-06-20
"""

import math

# ============================================================
# 参数配置
# ============================================================

SELECT_NUM = 40                   # 持仓数量
LOOKBACK = 20                     # 因子回溯窗口
INDUSTRY_LEVEL = "sw_l1"          # 申万一级行业分类

# 风控
STOP_LOSS = -0.15
MAX_POS_PCT = 0.05
MIN_HOLD = 5
MIN_PRICE = 3.0
MIN_AMOUNT = 10000000
MIN_STOCKS_IN_INDUSTRY = 5        # 行业内最少股票数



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
    """初始化"""
    g.select_num = SELECT_NUM
    g.lookback = LOOKBACK
    g.industry_level = INDUSTRY_LEVEL
    g.sl = STOP_LOSS
    g.max_pos = MAX_POS_PCT
    g.min_hold = MIN_HOLD
    g.min_ind_stocks = MIN_STOCKS_IN_INDUSTRY

    g.buy_dates = {}
    g.last_month = -1

    run_monthly(rebalance, monthday=1, time="09:40")
    run_daily(check_stop_loss, time="14:30")  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控

    log.info("=" * 60)
    log.info("v7 Close-Amount 行业中性化策略初始化")
    log.info(f"股票池: 全A股 (剔除ST/次新)")
    log.info(f"持仓: {SELECT_NUM}只")
    log.info(f"行业中性化: {INDUSTRY_LEVEL}")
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

    # 全A股选股
    _securities = get_all_securities(["stock"], date=dt)
    stocks = [s for s in _securities.index if s.endswith((".XSHG", ".XSHE"))]
    stocks = filter_stocks(context, stocks)
    if len(stocks) < g.select_num:
        log.warn(f"有效股票不足: {len(stocks)}")
        return

    # 计算行业中性化后的因子得分
    scores = compute_neutralized_scores(context, stocks)

    if not scores:
        log.error("因子计算失败")
        return

    sorted_s = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    selected = [s[0] for s in sorted_s[:g.select_num]]

    # 执行调仓
    total = context.portfolio.total_value
    target = min(total / len(selected), total * g.max_pos)

    for s in list(context.portfolio.positions.keys()):
        if s not in selected:
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)

    for s in selected:
        _safe_order_value(context, s, target)
        if s not in g.buy_dates:
            g.buy_dates[s] = dt

    log.info(f"[调仓] 完成, 买入 {len(selected)} 只")


# ============================================================
# 行业中性化因子计算
# ============================================================

def compute_neutralized_scores(context, stocks):
    """
    计算行业中性化后的复合因子得分。

    步骤:
    1. 对每只股票计算原始因子值:
       a) close_amount_ratio: 价格/成交额比率的稳定性
       b) 低波因子: 20日收益率标准差(逆向)
       c) 成交稳定因子: 成交额变异系数(逆向)
    2. 在申万一级行业内做zscore标准化
    3. 三个因子等权合成
    """
    end = context.current_dt
    start = end - timedelta(days=g.lookback * 3 + 30)

    # 批量获取行情数据 — 一次 API 调用拿全部股票
    price_data = {}
    try:
        # §15.6 patch: panel=True 已弃用,改 per-stock attribute_history
        min_len = g.lookback + 5
        for s in stocks:
            try:
                h = attribute_history(s, min_len, "1d",
                                      ["close", "money", "volume"],
                                      skip_paused=True, fq="pre")
                if h is not None and len(h) >= min_len:
                    price_data[s] = {
                        "close":  h["close"],
                        "money":  h["money"],
                        "volume": h["volume"],
                    }
            except Exception:
                continue
    except Exception as e:
        log.warn(f"[v7] batch get_price failed: {e}")

    if len(price_data) < g.select_num:
        log.warn(f"[v7] price_data only {len(price_data)} stocks")
        return {}

    # 计算原始因子值
    raw_factors = {
        "ca_ratio": {},    # close-amount ratio
        "lowvol": {},      # 低波(逆向)
        "vol_stab": {},    # 成交稳定(逆向)
    }

    for s, df_dict in price_data.items():
        try:
            vals = df_dict["close"].dropna().values
            amount_vals = df_dict["money"].dropna().values

            if len(vals) < g.lookback + 1 or len(amount_vals) < g.lookback:
                continue

            # 1. Close-Amount比率因子:
            #    价格变化与成交额变化的比值稳定性
            close_rets = [(vals[i] - vals[i-1]) / vals[i-1]
                          for i in range(len(vals)-g.lookback, len(vals))]
            amount_chg = [(amount_vals[i] - amount_vals[i-1]) / amount_vals[i-1]
                          if amount_vals[i-1] > 0 else 0
                          for i in range(len(amount_vals)-g.lookback, len(amount_vals))]

            if len(close_rets) >= 10 and len(amount_chg) >= 10:
                # 价量比率: 价格变化 / 成交额变化(越小越好, 表示缩量调整)
                ca_ratio_list = [
                    abs(close_rets[i]) / abs(amount_chg[i])
                    if abs(amount_chg[i]) > 0.001 else 0
                    for i in range(min(len(close_rets), len(amount_chg)))
                ]
                # 使用变异系数的倒数: 越稳定越好
                avg_ca = sum(ca_ratio_list) / len(ca_ratio_list)
                var_ca = sum((r - avg_ca)**2 for r in ca_ratio_list) / len(ca_ratio_list)
                cv = math.sqrt(var_ca) / (avg_ca if abs(avg_ca) > 0.001 else 1)
                raw_factors["ca_ratio"][s] = -cv

            # 2. 低波因子(逆向)
            rets = [(vals[i] - vals[i-1]) / vals[i-1]
                    for i in range(len(vals)-g.lookback, len(vals))]
            if len(rets) >= 10:
                r_mean = sum(rets) / len(rets)
                r_var = sum((r - r_mean)**2 for r in rets) / len(rets)
                raw_factors["lowvol"][s] = -math.sqrt(r_var)

            # 3. 成交稳定因子(逆向)
            if len(amount_vals) >= g.lookback:
                recent_amt = amount_vals[-g.lookback:]
                amt_mean = recent_amt.mean()
                if amt_mean > 0:
                    amt_std = math.sqrt(
                        sum((a - amt_mean)**2 for a in recent_amt) / len(recent_amt)
                    )
                    cv = amt_std / amt_mean
                    raw_factors["vol_stab"][s] = -cv

        except Exception:
            continue

    # 按行业分组做zscore中性化
    # 获取股票行业分类
    industry_map = get_industries_for_stocks(price_data.keys(), end)

    # 对每个因子做行业中性化
    neutralized = {}
    for fname in raw_factors:
        neutralized[fname] = industry_neutralize(raw_factors[fname], industry_map)

    # 等权合成
    scores = {}
    for s in price_data:
        vals = []
        for fname in neutralized:
            if s in neutralized[fname] and neutralized[fname][s] is not None:
                vals.append(neutralized[fname][s])
        if len(vals) >= 2:
            scores[s] = sum(vals) / len(vals)

    return scores


def get_industries_for_stocks(stocks, date):
    """获取股票行业映射: stock -> 申万一级行业(确保 hashable 字符串)"""
    def _coerce(v):
        """兼容各种嵌套结构, 始终返回可哈希的字符串"""
        if v is None:
            return "UNKNOWN"
        seen = set()
        cur = v
        while isinstance(cur, dict) and id(cur) not in seen:
            seen.add(id(cur))
            code = cur.get("industry_code")
            if code is None:
                return "UNKNOWN"
            if isinstance(code, dict):
                cur = code
                continue
            try:
                return str(code)
            except Exception:
                return "UNKNOWN"
        if isinstance(cur, (list, tuple, set)):
            return "UNKNOWN"
        try:
            return str(cur)
        except Exception:
            return "UNKNOWN"
    industry_map = {}
    try:
        ind = get_industry(list(stocks), date=date)
        for s in stocks:
            entry = ind.get(s) if isinstance(ind, dict) else None
            info = entry if isinstance(entry, dict) else {}
            chosen = None
            for key in ("sw_l1", "jq_l1", "sw_l2", "jq_l2"):
                if key in info and info[key] is not None:
                    chosen = info[key]
                    break
            industry_map[s] = _coerce(chosen)
    except Exception:
        for s in stocks:
            industry_map[s] = "UNKNOWN"
    return industry_map


def industry_neutralize(factor_dict, industry_map):
    """
    行业中性化: 在每个行业内做zscore标准化。
    zscore = (x -行业均值) / 行业标准差
    """
    # 按行业分组
    ind_groups = {}
    for s, val in factor_dict.items():
        ind = industry_map.get(s, "UNKNOWN")
        # 兜底: 任何不可哈希的值都强制转为字符串
        if not isinstance(ind, (str, int, float, bool)):
            try:
                ind = str(ind) if ind is not None else "UNKNOWN"
            except Exception:
                ind = "UNKNOWN"
        if ind not in ind_groups:
            ind_groups[ind] = []
        ind_groups[ind].append((s, val))

    # 对每个行业做zscore
    result = {}
    for ind, members in ind_groups.items():
        if len(members) < g.min_ind_stocks:
            # 行业内股票太少, 跳过
            continue

        vals = [m[1] for m in members if m[1] is not None]
        if not vals:
            continue

        mean_v = sum(vals) / len(vals)
        var_v = sum((v - mean_v)**2 for v in vals) / len(vals)
        std_v = math.sqrt(var_v) if var_v > 0 else 1

        for s, v in members:
            if v is not None:
                result[s] = (v - mean_v) / std_v

    return result


# ============================================================
# 工具函数
# ============================================================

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
            if cd.high_limit == cd.last_price or cd.low_limit == cd.last_price:
                continue
            if not enough_days(s, 60, sec_cache):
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
        return (context.current_dt - start).days >= n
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
            _safe_close_position(context, s)
            g.buy_dates.pop(s, None)


"""
=============================================================
回测建议
=============================================================
- 回测起始: 2018-01-01
- 基准: 000985.XSHG (中证全指)
- 初始资金: 1,000,000
- 风险提示: 全A股选股交易成本较高; 行业中性化依赖行业
  分类的准确性; 2022/2023年该因子曾为负

QuantGPT 参考:
  - v7_close_amount_neut: test S=1.396, 2026 S=2.848
  - Regime-adaptive框架核心因子
  - 跨体制测试, 可与HS300/CSI1000组合使用
"""
