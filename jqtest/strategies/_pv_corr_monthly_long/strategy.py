# PCA_pv 月频纯多头策略
# 
# 基于V26分层回测验证: PCA_pv Top10% OOS年化+47.0%(Sharpe=1.50)
# Spread OOS年化+27.7%(Sharpe=1.97) — 558中最强截面因子
#
# 改进 vs 原版(#96):
# 1. 月频调仓(原版日频→滑点致命)
# 2. 纯多头30只(原版200只L/S→太高换手)
# 3. 10bps滑点(月频安全)
# 4. 因子计算不再依赖外部cpv.csv, 使用attribute_history实时计算
#
# 参考: analysis_v2/scripts/oos_backtest.py calc_pca_pv()
# 验证: merged_master_table.md V26分层回测

from jqdata import *
import numpy as np
import pandas as pd
import datetime


def initialize(context):
    # 基准
    set_benchmark('000905.XSHG')  # 中证500
    # 真实价格
    set_option('use_real_price', True)
    set_option('avoid_future_data', True)
    # 滑点: 月频10bps
    set_slippage(FixedSlippage(0.001))
    # 手续费: 万三
    set_order_cost(OrderCost(
        close_tax=0.001,
        open_commission=0.0003,
        close_commission=0.0003,
        min_commission=5
    ), type='stock')
    log.set_level('order', 'error')

    # 参数
    g.stock_num = 30        # 持仓数(~10% of CSI500)
    g.lookback = 40         # 因子计算回看窗口(天)
    g.pca_window = 20       # PCA滚动窗口
    
    # 月度调仓: 每月第一个交易日
    run_monthly(rebalance, monthday=1, time='9:31',
                reference_security='000905.XSHG')


def rebalance(context):
    """月度调仓: 计算PCA_pv因子, 选前30只"""
    
    yesterday = context.previous_date
    
    # 股票池: CSI500
    stocks = get_index_stocks('000905.XSHG', yesterday)
    stocks = filter_st_stock(stocks)
    stocks = filter_paused(stocks)
    
    if len(stocks) < g.stock_num:
        return
    
    # 计算每只股票的PCA_pv因子值
    factor_vals = {}
    for stock in stocks:
        try:
            val = calc_pca_pv(stock, yesterday)
            if not np.isnan(val):
                factor_vals[stock] = val
        except:
            continue
    
    if len(factor_vals) < g.stock_num:
        return
    
    # 按PCA_pv升序(低值组表现更好, 取-pc1)
    # 选因子值最小的g.stock_num只
    ranked = sorted(factor_vals.items(), key=lambda x: x[1])
    selected = [s for s, v in ranked[:g.stock_num]]
    
    # 调仓
    current = list(context.portfolio.positions.keys())
    
    # 卖出不在选中列表的持仓
    for stock in current:
        if stock not in selected:
            order_target_value(stock, 0)
    
    # 买入: 等权
    cash_per_stock = context.portfolio.available_cash / len(selected)
    for stock in selected:
        if stock not in current:
            order_target_value(stock, cash_per_stock)


def calc_pca_pv(stock, end_date):
    """计算PCA_pv因子值
    
    参考analysis_v2 calc_pca_pv():
    1. 取5个价量特征: ret, vol_change, amt_change
    2. PCA降维到PC1
    3. 返回 -PC1[-1] (低值组表现更好)
    """
    df = attribute_history(
        stock, g.lookback, '1d',
        ['close', 'volume', 'amount'],
        skip_paused=True, df=True, fq='pre'
    )
    
    if df is None or len(df) < g.pca_window + 5:
        return np.nan
    
    close = df['close'].values
    volume = df['volume'].values
    amount = df['amount'].values
    
    n = len(close)
    # 计算日收益/量/额变化
    ret = np.diff(close) / (close[:-1] + 1e-10)
    vol_change = np.diff(volume) / (volume[:-1] + 1e-10)
    amt_change = np.diff(amount) / (amount[:-1] + 1e-10)
    
    # 取最近g.pca_window期做滚动PCA
    w = g.pca_window
    s = slice(n - w, n)
    
    features = np.column_stack([
        ret[s], vol_change[s], amt_change[s],
    ])
    
    # 去inf/nan
    features = np.nan_to_num(features, nan=0.0, posinf=0.0, neginf=0.0)
    # 标准化
    features = (features - features.mean(axis=0)) / (features.std(axis=0) + 1e-10)
    
    # PCA: 手动eigh分解 (不依赖sklearn)
    cov = np.cov(features.T)
    eigvals, eigvecs = np.linalg.eigh(cov)
    pc1 = features @ eigvecs[:, -1]  # 最大特征值对应的特征向量
    
    # 返回 -PC1[-1] (低值组表现更好)
    return -pc1[-1]


def filter_st_stock(stock_list):
    """过滤ST"""
    curr_data = get_current_data()
    return [s for s in stock_list
            if not curr_data[s].is_st
            and 'ST' not in curr_data[s].name
            and '*' not in curr_data[s].name
            and '退' not in curr_data[s].name]


def filter_paused(stock_list):
    """过滤停牌"""
    curr_data = get_current_data()
    return [s for s in stock_list if not curr_data[s].paused]


