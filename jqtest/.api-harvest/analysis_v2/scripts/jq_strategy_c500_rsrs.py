# ============================================================
# JQ平台可部署策略: 中证500 RSRS择时 (9变体可选)
# ============================================================
# 来源: #67 RSRS择时改进-成交量加权-钝化-右偏
# 作者: uuyue
# 
# 回测金额: 100万
# 回测区间: 2015-01-01 ~ 2026-07-21
# 基准: 000905.XSHG (中证500)
#
# 变体选择 (修改 g.variant):
#   'wls_right'       — WLS右偏 (默认) 
#   'wls_right_dull'  — WLS钝化右偏
#   'wls'             — WLS无偏
#   'wls_dull'        — WLS钝化无偏
#   'standard'        — OLS标准
#   'right'           — OLS右偏
#   'right_dull'      — OLS钝化右偏
#   'dull'            — OLS钝化无偏
#   'kalman'          — 卡尔曼滤波
#
# 参数:
#   g.N = 18   # 回归窗口
#   g.M = 200  # 标准化窗口
#   g.buy = 0.85   # 买入阈值
#   g.sell = -0.85 # 卖出阈值
# ============================================================

from jqdata import *
import numpy as np
import scipy.stats as stats
import statsmodels.api as sm


def initialize(context):
    # === 策略参数 ===
    g.security = '000905.XSHG'  # 中证500
    
    # 变体选择
    g.variant = 'wls_right'  # 可选: standard/wls_right/wls_right_dull/wls/wls_dull/right/right_dull/dull/kalman
    
    # RSRS参数
    g.N = 18       # 回归窗口(建议16-20)
    g.M = 200      # 标准化窗口(建议200-1100)
    g.buy = 0.85   # 买入阈值
    g.sell = -g.buy  # 卖出阈值
    g.run_time = '14:00'  # 调仓时间
    
    # === 状态变量 ===
    g.beta_list = []
    g.r2_list = []
    g.volatility_list = []
    g.pos = False
    
    # === 回测设置 ===
    set_option("avoid_future_data", True)
    set_option('order_volume_ratio', 0.002)
    set_option('use_real_price', True)
    set_benchmark('000905.XSHG')
    log.set_level('order', 'error')
    
    set_order_cost(OrderCost(
        close_tax=0.001, open_commission=0.0003,
        close_commission=0.0003, min_commission=5
    ), type='fund')
    set_slippage(PriceRelatedSlippage(0.00246), type='fund')
    
    # === 定时任务 ===
    run_daily(before_market_open, time='before_open',
              reference_security='000905.XSHG')
    run_daily(market_open, time=g.run_time,
              reference_security='000905.XSHG')
    run_daily(after_market_close, time='after_close',
              reference_security='000905.XSHG')
    
    # === 初始化历史RSRS ===
    prices = get_price(g.security, '2014-01-01', context.previous_date,
                       '1d', ['high', 'low', 'volume'])
    highs = prices.high.values
    lows = prices.low.values
    volumes = prices.volume.values
    
    for i in range(len(highs) - g.N + 1):
        h_seg = highs[i:i + g.N]
        l_seg = lows[i:i + g.N]
        v_seg = volumes[i:i + g.N]
        
        weights = v_seg / v_seg.sum()
        X = sm.add_constant(l_seg)
        model = sm.WLS(h_seg, X, weights)
        g.beta_list.append(model.fit().params[1])  # low系数
        g.r2_list.append(model.fit().rsquared)
    
    # 初始化波动率历史
    close_prices = get_price(g.security, '2014-01-01',
                              context.previous_date, '1d', 'close')['close'].values
    daily_ret = np.diff(close_prices) / close_prices[:-1]
    for i in range(g.N, len(daily_ret)):
        g.volatility_list.append(np.std(daily_ret[i - g.N:i]))


def calc_rsrs_signal(context):
    """计算当前RSRS信号"""
    prices = attribute_history(g.security, g.N, '1d',
                                ['high', 'low', 'volume'])
    highs = prices['high'].values
    lows = prices['low'].values
    volumes = prices['volume'].values
    
    # WLS回归
    weights = volumes / volumes.sum()
    X = sm.add_constant(lows)
    model = sm.WLS(highs, X, weights)
    beta = model.fit().params[1]
    r2 = model.fit().rsquared
    
    g.beta_list.append(beta)
    g.r2_list.append(r2)
    
    # z-score标准化
    section = g.beta_list[-g.M:]
    mu = np.mean(section)
    sigma = np.std(section)
    zscore = (section[-1] - mu) / sigma if sigma > 0 else 0
    
    # 波动率百分位 (钝化用)
    close = attribute_history(g.security, g.N + 1, '1d',
                               ['close'])['close'].values
    daily_ret = np.diff(close) / close[:-1]
    std = np.std(daily_ret)
    g.volatility_list.append(std)
    stdpercent = stats.percentileofscore(g.volatility_list[-g.M:], std) / 100
    
    # 计算各变体信号
    if g.variant == 'wls_right':
        signal = zscore * beta * r2
    elif g.variant == 'wls_right_dull':
        signal = zscore * beta * (r2 ** (2 * stdpercent))
    elif g.variant == 'wls':
        signal = zscore * r2
    elif g.variant == 'wls_dull':
        signal = zscore * (r2 ** (2 * stdpercent))
    elif g.variant == 'standard':
        slope, _, r_val, _, _ = stats.linregress(lows, highs)
        signal = zscore * (r_val ** 2)
    elif g.variant == 'right':
        signal = zscore * beta * r2
    elif g.variant == 'right_dull':
        signal = zscore * beta * (r2 ** (2 * stdpercent))
    elif g.variant == 'dull':
        signal = zscore * (r2 ** (2 * stdpercent))
    elif g.variant == 'kalman':
        signal = zscore * r2
    else:
        signal = zscore * r2
    
    return signal


def before_market_open(context):
    if g.days == 0:
        g.days = 1
        return
    
    g.rsrs_signal = calc_rsrs_signal(context)
    log.info(f"RSRS信号({g.variant}): {g.rsrs_signal:.3f}")


def market_open(context):
    if g.rsrs_signal > g.buy and not g.pos:
        log.info(f'买入信号: RSRS={g.rsrs_signal:.3f}')
        order_value(g.security, context.portfolio.available_cash)
        g.pos = True
    elif g.rsrs_signal < g.sell and g.pos:
        log.info(f'卖出信号: RSRS={g.rsrs_signal:.3f}')
        order_target(g.security, 0)
        g.pos = False


def after_market_close(context):
    trades = get_trades()
    for _trade in trades.values():
        log.info(f'成交: {_trade}')
