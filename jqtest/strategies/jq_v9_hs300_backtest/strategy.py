# V9 18F hs300 K=10 — 聚宽（JoinQuant）回测程序
# =====================================================
# 策略: V9 18因子 Risk Parity 中的 15 个 hs300 因子
# 选股: hs300 成分股, 每5天调仓, 选 Top 10, 等权
# 回测: 2023-06-01 ~ 2026-06-10
#
# 运行方式: 复制到聚宽研究环境或回测模块运行

import numpy as np
import pandas as pd
from datetime import timedelta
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


def initialize(context):
    """初始化策略"""
    # 设定基准 (hs300)
    set_benchmark('000300.XSHG')
    # 设置印花税、滑点、手续费
    set_option('use_real_price', True)
    set_subportfolios([SubPortfolioConfig(context.portfolio.starting_cash, 'stock')])
    
    # 沪深300 成分股
    g.stock_pool = get_index_stocks('000300.XSHG')
    
    # 调仓参数
    g.K = 10                     # 选股数量
    g.rebalance_days = 5         # 每5个交易日调仓
    g.trade_count = 0            # 交易日计数
    g.last_rebalance_date = None # 上次调仓日期
    
    # 因子参数 (15个hs300因子)
    # 各因子所用的计算参数
    g.params = {
        'amount_flow_h60':      {'fields': ['close', 'amount'], 'window': 60},
        'autocorr_h60':         {'fields': ['close'], 'window': 60},
        'autocorr_h20':         {'fields': ['close'], 'window': 20},
        'bollinger_h5':         {'fields': ['close'], 'window': 5},
        'cross_asset_h20':      {'fields': ['close'], 'window': 20},
        'growth_value_h20':     {'fields': ['close'], 'window': 20},
        'growth_value_h60':     {'fields': ['close'], 'window': 60},
        'momentum_h20':         {'fields': ['close'], 'window': 20},
        'price_structure_h20':  {'fields': ['close'], 'window': 20},
        'quality_defense_h5':   {'fields': ['close'], 'window': 5},
        'skew_kurt_h20':        {'fields': ['close'], 'window': 20},
        'turnover_quality_h20': {'fields': [], 'window': 20},
        'volprice_h5':           {'fields': ['volume'], 'window': 5},
        'volume_dynamics_h60':  {'fields': ['volume'], 'window': 60},
        'vwap_signals_h60':     {'fields': ['close'], 'window': 60},
    }
    
    g.num_factors = len(g.params)
    
    # 记录日志
    log.info(f"V9 18F hs300 K={g.K}")
    log.info(f"初始资金: {context.portfolio.starting_cash:.2f}")
    log.info(f"hs300 成分股数量: {len(g.stock_pool)}")
    
    # 定时运行
    run_daily(handle_daily, time='14:30')  # §15.6: 14:50 受限,改 14:30 留 15min 给尾盘风控


def handle_daily(context):
    """每日运行"""
    g.trade_count += 1
    
    # 判断是否需要调仓: 每 rebalance_days 天调仓一次
    if g.trade_count % g.rebalance_days != 1:
        return
    
    current_date = context.current_dt.strftime('%Y-%m-%d')
    log.info(f"=== 调仓日: {current_date} (第{g.trade_count}个交易日) ===")
    
    # 获取当前 hs300 成分股 (聚宽会自动过滤停牌/ST)
    stocks = get_index_stocks('000300.XSHG', date=context.current_dt)
    
    # 过滤 ST、停牌、次新股
    stocks = filter_st_stocks(stocks, current_date)
    stocks = filter_paused_stocks(stocks, current_date)
    stocks = filter_new_stocks(stocks, current_date, list_days=60)
    
    if len(stocks) < g.K:
        log.warn(f"可选股票 {len(stocks)} < K={g.K}, 跳过调仓")
        return
    
    # 计算因子分数
    factor_scores = compute_all_factors(stocks, current_date)
    
    if factor_scores is None or len(factor_scores) == 0:
        log.warn("因子计算失败, 跳过")
        return
    
    # 计算综合评分 (等权融合)
    composite = factor_scores.mean(axis=1)
    
    # 选 Top K
    selected = composite.nlargest(g.K).index.tolist()
    
    log.info(f"选股: {selected}")
    log.info(f"综合评分范围: {composite[selected].min():.4f} ~ {composite[selected].max():.4f}")
    log.info(f"各因子可用数量: {(~factor_scores.isna()).sum().to_dict()}")
    
    # 调仓: 等权分配
    target_value = context.portfolio.total_value / g.K
    for stock in g.stock_pool:
        if stock in selected:
            order_target_value(stock, target_value)
        else:
            order_target_value(stock, 0)
    
    g.last_rebalance_date = current_date


def compute_all_factors(stocks, date_str):
    """计算全部15个hs300因子"""
    date = pd.Timestamp(date_str)
    lookback = 260  # 1年数据用于计算
    
    # 获取历史价格数据
    start_date = (date - pd.Timedelta(days=lookback)).strftime('%Y-%m-%d')
    
    df = get_price(stocks, start_date=start_date, end_date=date_str,
                   fields=['close', 'open', 'high', 'low', 'volume', 'money', 'avg', 'paused'],
                   frequency='daily', skip_paused=False, fq='pre')
    
    if df.empty:
        return None
    
    # df.columns = (field, stock_code), need to restructure
    closes = df['close'].copy()
    opens = df['open'].copy()
    highs = df['high'].copy()
    lows = df['low'].copy()
    volumes = df['volume'].copy()
    money_df = df['money'].copy()
    vwaps = df['avg'].copy()
    turnovers = volumes.copy()  # turnover not available, use volume proxy
    
    # 计算日收益率
    returns = closes.pct_change().fillna(0)
    
    result = pd.DataFrame(index=stocks)
    
    # ---- Factor 1: amount_flow_h60 ----
    # rank(-1*ts_corr(close,amount,60))
    corr_60 = closes.rolling(60).corr(money_df)
    result['amount_flow_h60'] = percentile(-corr_60.iloc[-1].reindex(stocks))
    
    # ---- Factor 2: autocorr_h60 ----
    # rank(-1*autocorr(returns,20))
    autocorr_20 = returns.rolling(61).apply(lambda x: _autocorr(x, 20), raw=False)
    result['autocorr_h60'] = percentile(-autocorr_20.iloc[-1].reindex(stocks))
    
    # ---- Factor 3: autocorr_h20 ----
    # rank(-1*autocorr(returns,10))
    autocorr_10 = returns.rolling(31).apply(lambda x: _autocorr(x, 10), raw=False)
    result['autocorr_h20'] = percentile(-autocorr_10.iloc[-1].reindex(stocks))
    
    # ---- Factor 4: bollinger_h5 ----
    # rank((close-ema(close,20))/(ts_std(close,20)+0.01))
    ema_20 = closes.ewm(span=20).mean()
    std_20 = closes.rolling(20).std()
    boll = (closes.iloc[-1] - ema_20.iloc[-1]) / (std_20.iloc[-1] + 0.01)
    result['bollinger_h5'] = percentile(boll.reindex(stocks))
    
    # ---- Factor 5: cross_asset_h20 ----
    # rank(-1*ts_std(returns,60))
    ret_std_60 = returns.rolling(60).std()
    result['cross_asset_h20'] = percentile(-ret_std_60.iloc[-1].reindex(stocks))
    
    # ---- Factor 6: growth_value_h20 ----
    # rank(ts_sum(returns,20)/(ts_std(returns,20)+0.01))
    ret_sum_20 = returns.rolling(20).sum()
    ret_std_20 = returns.rolling(20).std()
    growth_20 = ret_sum_20.iloc[-1] / (ret_std_20.iloc[-1] + 0.01)
    result['growth_value_h20'] = percentile(growth_20.reindex(stocks))
    
    # ---- Factor 7: growth_value_h60 ----
    # rank(close/ts_mean(close,126))
    ma_126 = closes.rolling(126).mean()
    ratio_126 = closes.iloc[-1] / ma_126.iloc[-1]
    result['growth_value_h60'] = percentile(ratio_126.reindex(stocks))
    
    # ---- Factor 8: momentum_h20 ----
    # rank(close/ts_max(close,252))
    max_252 = closes.rolling(252).max()
    mom = closes.iloc[-1] / max_252.iloc[-1]
    result['momentum_h20'] = percentile(mom.reindex(stocks))
    
    # ---- Factor 9: price_structure_h20 ----
    # rank(-1*skew(returns,20))
    ret_skew_20 = returns.rolling(20).skew()
    result['price_structure_h20'] = percentile(-ret_skew_20.iloc[-1].reindex(stocks))
    
    # ---- Factor 10: quality_defense_h5 ----
    # rank(-1*ts_std(returns,20))*rank(ts_sum(returns,20)/(ts_std(returns,20)+0.01))
    part1 = percentile(-ret_std_20.iloc[-1].reindex(stocks))  # rank(-1*ts_std)
    part2 = percentile(growth_20.reindex(stocks))              # rank(s/r)
    result['quality_defense_h5'] = part1 * part2
    
    # ---- Factor 11: skew_kurt_h20 ----
    # rank(-1*kurt(returns,20))
    ret_kurt_20 = returns.rolling(20).kurt()
    result['skew_kurt_h20'] = percentile(-ret_kurt_20.iloc[-1].reindex(stocks))
    
    # ---- Factor 12: turnover_quality_h20 ----
    # rank(-1*ts_mean(turnover_rate,20))
    to_mean_20 = turnovers.rolling(20).mean()
    result['turnover_quality_h20'] = percentile(-to_mean_20.iloc[-1].reindex(stocks))
    
    # ---- Factor 13: volprice_h5 ----
    # rank(turnover_rate/ts_std(volume,20))
    vol_std_20 = volumes.rolling(20).std()
    vp_ratio = turnovers.iloc[-1] / (vol_std_20.iloc[-1] + 0.01)
    result['volprice_h5'] = percentile(vp_ratio.reindex(stocks))
    
    # ---- Factor 14: volume_dynamics_h60 ----
    # rank(-1*ts_std(log(volume+1),60))
    log_vol = np.log(volumes + 1)
    log_vol_std_60 = log_vol.rolling(60).std()
    result['volume_dynamics_h60'] = percentile(-log_vol_std_60.iloc[-1].reindex(stocks))
    
    # ---- Factor 15: vwap_signals_h60 ----
    # rank(-1*ts_std(close/vwap,60))
    cv_ratio = closes / vwaps
    cv_std_60 = cv_ratio.rolling(60).std()
    result['vwap_signals_h60'] = percentile(-cv_std_60.iloc[-1].reindex(stocks))
    
    return result


def percentile(series):
    """将 Series 转为百分位排名 [0,1]"""
    if not isinstance(series, pd.Series):
        series = pd.Series(series)
    return series.rank(pct=True, na_option='keep')


def _autocorr(x, lag=1):
    """计算序列的自相关系数"""
    try:
        if len(x) <= lag:
            return np.nan
        return pd.Series(x).autocorr(lag=lag)
    except:
        return np.nan


def filter_st_stocks(stocks, date_str):
    """过滤 ST 股票 — 用 get_current_data 替代 is_st_stock (JQ 无此内置函数)"""
    cd = get_current_data()
    return [s for s in stocks if not getattr(cd[s], 'is_st', False)]


def filter_paused_stocks(stocks, date_str):
    """过滤停牌股票 — 用 get_current_data 替代 is_suspended"""
    cd = get_current_data()
    return [s for s in stocks if not getattr(cd[s], 'paused', False)]


def filter_new_stocks(stocks, date_str, list_days=60):
    """过滤上市不足 list_days 天的股票"""
    result = []
    for s in stocks:
        info = get_security_info(s)
        if info and info.start_date:
            days = (pd.Timestamp(date_str) - pd.Timestamp(info.start_date)).days
            if days >= list_days:
                result.append(s)
    return result


# ── 辅助函数 ──

def get_benchmark_returns(context):
    """获取 benchmark 收益率（日志用）"""
    df = get_price('000300.XSHG', start_date=context.current_dt,
                   end_date=context.current_dt - timedelta(days=1), fields=['close'], frequency='daily')
    return df


# ── 可选: 绩效输出 ──

def after_code_changed(context):
    """Called after code modification - avoid re-calling initialize which re-triggers set_subportfolios"""
    pass

def after_code_changed_ORIGINAL(context):
    """代码修改后重新初始化"""
    initialize(context)
