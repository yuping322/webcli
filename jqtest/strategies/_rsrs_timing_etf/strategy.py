# -*- coding: utf-8 -*-
"""
RSRS择时ETF策略 (JQ版)

来源: #67 RSRS择时改进-【成交量加权-钝化-右偏】
作者: uuyue (社区), 略作适配

策略逻辑:
  1. 计算HS300指数的RSRS指标 (WLS右偏变体, N=18, M=200)
  2. RSRS > buy_threshold → 全仓买入510300.XSHG
  3. RSRS < sell_threshold → 空仓
  4. 14:00执行, 每日判断

样本外回测: 建议从 2024-01-01 开始
"""
import numpy as np
import pandas as pd

from jqdata import *
from jqlib.optimizer import *

# 导入RSRS模块 (同一目录下的_utils/rsrs_lib.py)
# 部署时请确保 strategy.py 和 rsrs_lib.py 在同一目录, 或者将rsrs_lib.py的内容直接嵌入
from rsrs_lib import get_signal


def initialize(context):
    g.security = '000300.XSHG'         # HS300指数 (用于计算RSRS)
    g.etf = '510300.XSHG'              # HS300 ETF (可交易标的)
    
    # RSRS参数 (WLS右偏变体)
    g.rsrs_variant = 'vol_rsrs_right'  # WLS+成交量加权+右偏
    g.N = 18                            # 回归窗口
    g.M = 200                           # 标准分窗口
    g.buy_threshold = 0.85              # 买入阈值
    g.sell_threshold = -0.85            # 卖出阈值
    g.run_time = '14:00'               # 执行时间
    
    # 缓存
    g.rsrs_cache = []                   # beta序列缓存
    g.r2_cache = []                     # r2序列缓存
    g.init = False
    
    set_option("avoid_future_data", True)
    set_option('use_real_price', True)
    set_benchmark('000300.XSHG')
    set_option('order_volume_ratio', 0.002)
    
    # ETF费率 (基金手续费低于股票)
    set_order_cost(OrderCost(
        close_tax=0.001, 
        open_commission=0.0003, 
        close_commission=0.0003, 
        min_commission=5
    ), type='fund')
    set_slippage(PriceRelatedSlippage(0.00246), type='fund')
    
    run_daily(market_open, time=g.run_time, reference_security=g.security)
    
    # 预热: 计算历史RSRS序列
    log.info('预热RSRS缓存...')
    _precompute_rsrs(context)


def _precompute_ctx(context):
    """计算RSRS缓存的辅助函数"""
    prices = get_price(
        g.security, 
        '2005-05-01', 
        context.previous_date, 
        '1d', 
        ['high', 'low', 'volume']
    )
    
    beta_list, r2_list = [], []
    
    for i in range(g.N, len(prices)):
        seg = prices.iloc[i-g.N:i]
        highs, lows, volumes = seg['high'].values, seg['low'].values, seg['volume'].values
        
        # WLS: 成交量加权
        weights = volumes / (volumes.sum() + 1e-10)
        X = np.column_stack([np.ones(g.N), lows])
        W = np.diag(weights)
        
        try:
            beta = np.linalg.inv(X.T @ W @ X) @ X.T @ W @ highs
            resid = highs - X @ beta
            ss_res = np.sum(resid**2)
            ss_tot = np.sum((highs - highs.mean())**2)
            r2 = 1 - ss_res/ss_tot if ss_tot > 0 else 0
            beta_list.append(beta[1])
            r2_list.append(r2)
        except:
            beta_list.append(np.nan)
            r2_list.append(0)
    
    g.rsrs_cache = beta_list
    g.r2_cache = r2_list
    log.info(f'RSRS缓存就绪: {len(beta_list)} 个数据点')


def _precompute_rsrs(context):
    """预热RSRS的简化实现: 直接用get_signal获取当天信号, 不维护完整缓存"""
    pass
    # 实际使用时, JQ策略的一次性预热在initialize中完成
    # 更简单的方式: 每天实时计算, 不过度优化


def _compute_rsrs_signal(context):
    """计算当天RSRS信号
    
    使用attribute_history获取最新N日数据, 用get_signal计算
    
    Returns:
        (signal, score): signal=1买入, -1卖出, 0持仓
    """
    df = attribute_history(
        g.security, 
        g.M + g.N + 20,   # 取足够长的窗口
        '1d', 
        ['high', 'low', 'volume']
    )
    
    signal, score = get_signal(
        df, 
        variant=g.rsrs_variant,
        N=g.N, 
        M=g.M
    )
    
    return signal, score


def market_open(context):
    """每日执行"""
    signal, score = _compute_rsrs_signal(context)
    
    current_value = context.portfolio.positions[g.etf].total_amount
    current_cash = context.portfolio.available_cash
    
    log.info(f'RSRS score={score:.3f}, signal={signal:+d}, 持仓={current_value:.0f}, 现金={current_cash:.0f}')
    
    if signal == 1 and current_value == 0:
        # 买入信号且空仓 → 全仓买入
        order_value(g.etf, context.portfolio.total_value)
        log.info(f'RSRS买入信号 → 全仓买入 {g.etf}')
        
    elif signal == -1 and current_value > 0:
        # 卖出信号且有持仓 → 清仓
        order_target_value(g.etf, 0)
        log.info(f'RSRS卖出信号 → 清仓 {g.etf}')
    
    # 其他情况: 维持当前仓位


def after_market_close(context):
    """收盘后记录"""
    trades = get_trades()
    if trades:
        for _trade in trades.values():
            log.info(f'成交: {_trade}')
