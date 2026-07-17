# QuantGPT BEST 9F csi1000 K=10 — 聚宽（JoinQuant）回测程序
# =====================================================
# 策略: 低波动率异象 (QuantGPT 生产组合, 9 因子等权)
# 选股: CSI1000 成分股, 每5天调仓, 选 Top 10, 等权
# 回测: 任意 (建议 2023-01-01 至今)
#
# 因子:
#   1. 成交额Std          -rank(ts_std(amount, 10))
#   2. 价量异动Std        -ts_std(-(zscore(close/open-1)+zscore(close)), 15)
#   3. 成交量均值下降     -rank(adv60 - ts_mean(adv60, 20))
#   4. 收盘价排名Std      -rank(ts_std(rank(close), 15))
#   5. VWAP价Std          -rank(ts_std(rank(vwap*close), 15))
#   6. 价量负相关10d      rank(-ts_corr(close, volume, 10))
#   7. 振幅成交额Std      -ts_std(-(zscore(volume)+zscore(close)), 13)
#   8. Delta价量负相关    rank(-ts_corr(ts_delta(close,5), ts_delta(volume,5), 15))
#   9. IndNeut收益额Std   rank(indneutralize(-ts_std(returns*amount,10), industry))
#
# 运行方式: 复制到聚宽研究环境或回测模块运行

import numpy as np
import pandas as pd
from jqdata import *
from jqfactor import *
from pandas.tseries.offsets import *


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


# ── 1. 策略参数 ──────────────────────────────────────────────────────────

INDEX_CODE      = '000852.XSHG'    # CSI1000
TOP_N           = 10               # 持仓数
REBALANCE_DAYS  = 5                # 每5个交易日调仓
LOOKBACK        = 120              # 因子回溯窗口 (天)
MIN_HISTORY     = 30               # 有效股票最少历史天数
COMMISSION_RATE = 0.0003           # 买入佣金
TAX_RATE        = 0.001            # 卖出印花税
SLIPPAGE        = 0.001            # 滑点


# ── 2. 工具函数 ──────────────────────────────────────────────────────────

def _cross_rank(series):
    """横截面百分位排名"""
    return series.rank(pct=True)


def _cross_zscore(df):
    """对 DataFrame 每行(每天)做 zscore"""
    return df.apply(lambda row: (row - row.mean()) / (row.std() + 1e-10), axis=1)


def _day_rank(df):
    """对 DataFrame 每行做横截面 rank(pct)"""
    return df.rank(axis=1, pct=True)


def _ind_neutralize(series, ind_map):
    """行业中性化"""
    means = series.groupby(ind_map).transform('mean')
    return series - means


def filter_st_stocks(stocks, date_str):
    """过滤 ST 股票"""
    cd = get_current_data()
    return [s for s in stocks if s in cd and not getattr(cd[s], 'is_st', False)]


def filter_paused_stocks(stocks, date_str):
    """过滤停牌股票"""
    cd = get_current_data()
    return [s for s in stocks if s in cd and not getattr(cd[s], 'paused', False)]


def filter_new_stocks(stocks, date_str, list_days=60):
    """过滤上市不足 list_days 天的次新股"""
    out = []
    for s in stocks:
        info = get_security_info(s)
        if info and info.start_date:
            days = (pd.Timestamp(date_str) - pd.Timestamp(info.start_date)).days
            if days >= list_days:
                out.append(s)
    return out


def get_industry_map(stocks, date_str):
    """申万一级行业映射"""
    info = get_industry(stocks, date=date_str)
    return {s: (info[s].get('sw_l1', {}).get('industry_code', 'OTHER')
                if s in info else 'OTHER')
            for s in stocks}


# ── 3. 初始化 ──────────────────────────────────────────────────────────

def initialize(context):
    set_benchmark(INDEX_CODE)
    set_option('use_real_price', True)
    set_subportfolios([SubPortfolioConfig(context.portfolio.starting_cash, 'stock')])

    # context.set_commission removed: JQ platform does not support this API
    # context.set_slippage removed: JQ platform does not support this API

    g.stock_pool     = get_index_stocks(INDEX_CODE)
    g.K              = TOP_N
    g.rebalance_days = REBALANCE_DAYS
    g.trade_count    = 0
    g.last_rebal     = None

    log.info(f"QuantGPT BEST 9F csi1000 K={g.K}")
    log.info(f"成分股: {len(g.stock_pool)}, 调仓频率: 每 {g.rebalance_days} 交易日")

    run_daily(handle_daily, time='14:30')  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控


# ── 4. 因子计算 ──────────────────────────────────────────────────────────

def compute_factors(context, stocks, current_date_str):
    """9因子综合计算 → DataFrame[stock × factor]"""
    dt = pd.Timestamp(current_date_str)
    start = dt - pd.Timedelta(days=LOOKBACK + 30)

    # 4.1 批量取数据
    panel = get_price(
        stocks, start_date=start, end_date=dt,
        frequency='daily',
        fields=['close', 'open', 'high', 'low', 'volume', 'money'],
        skip_paused=False, fq='pre',
    )
    if panel is None or panel.empty:
        log.warn("面板数据为空, 跳过本次")
        return None

    close  = panel.xs('close',  axis=1, level=1)
    open_  = panel.xs('open',   axis=1, level=1)
    volume = panel.xs('volume', axis=1, level=1)
    amount = panel.xs('money', axis=1, level=1)

    # 4.2 有效性过滤
    valid = [s for s in stocks
             if s in close.columns
             and close[s].notna().sum() > MIN_HISTORY
             and True]
    if len(valid) < g.K * 2:
        log.warn(f"有效股票 {len(valid)} < {g.K*2}, 跳过")
        return None

    close  = close[valid]
    open_  = open_[valid]
    volume = volume[valid]
    amount = amount[valid]
    log.info(f"有效股票: {len(valid)}")

    # 4.3 衍生字段
    returns   = close.pct_change().fillna(0)
    daily_ret = (close / open_ - 1).fillna(0)
    vwap      = (amount / (volume + 1e-8)).fillna(0)
    adv60     = volume.rolling(60, min_periods=10).mean().fillna(method='bfill')

    # 4.4 横截面zscore / rank (每天一组)
    z_close  = _cross_zscore(close)
    z_vol    = _cross_zscore(volume)
    z_ret    = _cross_zscore(daily_ret)
    r_close  = _day_rank(close)
    r_vol    = _day_rank(volume)
    r_vc     = _day_rank(vwap * close)

    # 4.5 行业映射
    ind_map = get_industry_map(valid, current_date_str)
    ind_s = pd.Series(ind_map)

    # 4.6 因子1: 成交额Std  -rank(ts_std(amount,10))
    f1_ts = amount.rolling(10, min_periods=5).std()
    f1 = -_cross_rank(f1_ts.iloc[-1].fillna(method='ffill'))

    # 4.7 因子2: 价量异动Std  -ts_std(-(zscore(close/open-1)+zscore(close)),15)
    neg_zsum = -(z_ret + z_close)
    f2_ts = neg_zsum.rolling(15, min_periods=7).std()
    f2 = _cross_rank(-f2_ts.iloc[-1].fillna(method='ffill'))

    # 4.8 因子3: 成交量均值下降  -rank(adv60 - ts_mean(adv60,20))
    adv20 = volume.rolling(20, min_periods=10).mean().fillna(method='bfill')
    f3 = -_cross_rank((adv60 - adv20).iloc[-1].fillna(method='ffill'))

    # 4.9 因子4: 收盘价排名Std  -rank(ts_std(rank(close),15))
    f4_ts = r_close.rolling(15, min_periods=7).std()
    f4 = -_cross_rank(f4_ts.iloc[-1].fillna(method='ffill'))

    # 4.10 因子5: VWAP价Std  -rank(ts_std(rank(vwap*close),15))
    f5_ts = r_vc.rolling(15, min_periods=7).std()
    f5 = -_cross_rank(f5_ts.iloc[-1].fillna(method='ffill'))

    # 4.11 因子6: 价量负相关10d  rank(-ts_corr(close,volume,10))
    f6_list = {}
    for s in valid:
        c = close[s]; v = volume[s]
        corr = c.rolling(10, min_periods=7).corr(v)
        f6_list[s] = corr.iloc[-1] if len(corr) > 0 else np.nan
    f6 = _cross_rank(-pd.Series(f6_list).fillna(0))

    # 4.12 因子7: 振幅成交额Std  -ts_std(-(zscore(volume)+zscore(close)),13)
    f7_ts = (-(z_vol + z_close)).rolling(13, min_periods=6).std()
    f7 = _cross_rank(-f7_ts.iloc[-1].fillna(method='ffill'))

    # 4.13 因子8: Delta价量负相关  rank(-ts_corr(ts_delta(close,5),ts_delta(volume,5),15))
    dc5 = r_close.diff(5)
    dv5 = r_vol.diff(5)
    f8_list = {}
    for s in valid:
        c = dc5[s].dropna(); v = dv5[s].dropna()
        if len(c) < 15:
            f8_list[s] = np.nan; continue
        corr = c.rolling(15, min_periods=8).corr(v)
        f8_list[s] = corr.iloc[-1] if len(corr) > 0 else np.nan
    f8 = _cross_rank(-pd.Series(f8_list).fillna(0))

    # 4.14 因子9: IndNeut收益额Std  rank(indneutralize(-ts_std(returns*amount,10),industry))
    ret_amt = returns * amount
    f9_raw  = -(ret_amt.rolling(10, min_periods=5).std().iloc[-1].fillna(method='ffill'))
    f9_neut = _ind_neutralize(f9_raw, ind_s)
    f9 = _cross_rank(f9_neut)

    # 4.15 组装
    result = pd.DataFrame({
        'f1_成交额Std':    f1,
        'f2_价量异动':     f2,
        'f3_量均下降':     f3,
        'f4_收盘排名':     f4,
        'f5_VWAP价Std':   f5,
        'f6_价量负相关':   f6,
        'f7_振幅成交额':   f7,
        'f8_Delta负相关':  f8,
        'f9_IndNeut收益': f9,
    }, index=valid)
    result['composite'] = result.mean(axis=1)
    return result


# ── 5. 调仓 ──────────────────────────────────────────────────────────────

def handle_daily(context):
    """每日 14:50 调用"""
    g.trade_count += 1

    if g.trade_count % g.rebalance_days != 1:
        return

    current_dt = context.current_dt
    current_date_str = current_dt.strftime('%Y-%m-%d')
    log.info(f"=== 调仓: {current_date_str} (第{g.trade_count}个交易日) ===")

    # 5.1 获取最新成分股
    stocks = get_index_stocks(INDEX_CODE, date=current_dt)
    stocks = filter_st_stocks(stocks, current_date_str)
    stocks = filter_paused_stocks(stocks, current_date_str)
    stocks = filter_new_stocks(stocks, current_date_str, list_days=60)

    if len(stocks) < g.K:
        log.warn(f"可用股票 {len(stocks)} < K={g.K}, 跳过")
        return

    # 5.2 计算因子
    score_df = compute_factors(context, stocks, current_date_str)
    if score_df is None or score_df.empty:
        log.warn("因子数据为空, 跳过")
        return

    score_df = score_df.dropna(subset=['composite'])
    if len(score_df) < g.K:
        log.warn(f"有效因子分数 {len(score_df)} < K, 跳过")
        return

    # 5.3 选股
    selected = score_df.nlargest(g.K, 'composite').index.tolist()

    # 5.4 日志
    for rank, s in enumerate(selected[:5], 1):
        name = get_security_info(s).display_name
        r = score_df.loc[s, 'composite']
        log.info(f"#{rank} {s} {name} 综合={r:.4f} "
                 f"成交额Std={score_df.loc[s,'f1_成交额Std']:.3f} "
                 f"VWAP={score_df.loc[s,'f5_VWAP价Std']:.3f}")

    # 5.5 下单: 等权调仓
    current_positions = {s for s in context.portfolio.positions
                         if context.portfolio.positions[s].quantity > 0}
    to_sell = current_positions - set(selected)

    for s in to_sell:
        order_target_value(s, 0)

    target_value = context.portfolio.total_value / g.K * (1 - SLIPPAGE - COMMISSION_RATE)
    for s in selected:
        order_target_value(s, target_value)

    g.last_rebal = current_dt
    log.info(f"调仓完成: 买 {len(selected)}, 卖 {len(to_sell)}, 总值 {context.portfolio.total_value:,.0f}")


# ── 6. 重置 ──────────────────────────────────────────────────────────────

def after_code_changed(context):
    """Called after code modification - avoid re-calling initialize (triggers set_subportfolios error)"""
    pass