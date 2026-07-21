# -*- coding: utf-8 -*-
"""
趋势筛选+相关性最小ETF轮动策略 (JQ版)

来源: #97 趋势筛选后相关性最小etf轮动-加速10倍版
作者: 蚂蚁量化 (社区), 略作适配

策略逻辑:
  1. 趋势筛选: 从30只ETF池中筛选出维持多头趋势的品种(3500日均线突破)
  2. 最小相关: 从趋势品种中选4只相关系数最小的
  3. 动量评分: 25d线性回归斜率(年化收益×r²), 取score在[-0.5, 4.5]区间的
  4. 持有最优1-2只, 每周一调仓

样本外回测: 建议从 2024-01-01 开始
"""
import numpy as np
import pandas as pd
import math

from jqdata import *


def initialize(context):
    # ETF候选池 (30只宽基/行业/商品/跨境)
    g.etf_pool = [
        '512660.XSHG', '510880.XSHG', '159915.XSHE', '513050.XSHG', '510050.XSHG',
        '588100.XSHG', '512100.XSHG', '518800.XSHG', '513060.XSHG', '511010.XSHG',
        '512980.XSHG', '512010.XSHG', '513100.XSHG', '512720.XSHG', '512070.XSHG',
        '515880.XSHG', '159920.XSHE', '159922.XSHE', '513520.XSHG', '515000.XSHG',
        '515790.XSHG', '515700.XSHG', '159825.XSHE', '512400.XSHG', '512200.XSHG',
        '513360.XSHG', '512480.XSHG', '510230.XSHG', '159647.XSHE', '159928.XSHE',
    ]
    g.m_days = 25          # 动量评分窗口
    g.target_num = 2       # 持有数量
    g.min_corr_count = 4   # 最小相关ETF选择数量
    g.trend_limit = 3      # 趋势天数阈值(筛选)
    
    set_slippage(FixedSlippage(0.002), type='fund')
    set_order_cost(OrderCost(
        open_tax=0.0, close_tax=0.0,
        open_commission=0.0003, close_commission=0.0003,
        min_commission=5
    ), type='fund')
    set_benchmark('000300.XSHG')
    set_option('use_real_price', True)
    set_option("avoid_future_data", True)
    log.set_level('system', 'error')
    
    # 每周一调仓
    run_weekly(trade, weekday=1, time='10:00')
    # 月度更新趋势池
    run_monthly(update_trend_pool, 1, time='9:00')


def min_corr(stocks):
    """从stocks中选4只历史相关系数最小的"""
    nday = 243  # 约1年
    p = history(nday, '1d', 'close', stocks).dropna(axis=1)
    r = np.log(p).diff()[1:]
    m_corr = r.corr()
    corr_mean = {s: m_corr[s].abs().mean() for s in m_corr.columns}
    return sorted(corr_mean, key=corr_mean.get)[:g.min_corr_count]


def get_rank(etf_pool):
    """动量评分: 25d线性回归 slope × 年化
    只取 score 在[-0.5, 4.5]区间的ETF
    """
    scores = []
    for etf in etf_pool:
        df = attribute_history(etf, g.m_days, '1d', ['close'])
        y = np.log(df['close'].values)
        x = np.arange(len(y))
        slope, intercept = np.polyfit(x, y, 1)
        ann_ret = math.pow(math.exp(slope), 250) - 1
        r_squared = 1 - (sum((y - (slope * x + intercept))**2) / 
                        ((len(y) - 1) * np.var(y, ddof=1))) if np.var(y, ddof=1) > 0 else 0
        score = ann_ret * r_squared
        scores.append((etf, score))
    
    df_scores = pd.DataFrame(scores, columns=['etf', 'score'])
    df_scores = df_scores[(df_scores['score'] > -0.5) & (df_scores['score'] < 4.5)]
    df_scores = df_scores.sort_values('score', ascending=False)
    return df_scores['etf'].tolist()


def calculate_ma(data, window):
    return data.rolling(window=window).mean()


def count_days_above(data, short_window=10, long_window=30):
    """计算短期均线在长期均线上方的累计天数/总天数"""
    short_ma = calculate_ma(data, short_window)
    long_ma = calculate_ma(data, long_window)
    
    total_count = 0
    above_days = 0
    
    for i in range(long_window, len(data)):
        if short_ma.iloc[i] > long_ma.iloc[i]:
            above_days += 1
            total_count += above_days
        else:
            above_days = 0
    
    if len(data) - long_window == 0:
        return 0
    return total_count / (len(data) - long_window)


def get_trend_pool(limit=3):
    """从g.etf_pool中筛选趋势强度 > limit的品种"""
    df_history = history(3500, unit='1d', field='close', 
                         security_list=g.etf_pool, 
                         df=True, skip_paused=True, fq='pre')
    
    results = {}
    for etf in g.etf_pool:
        if etf not in df_history.columns:
            continue
        data = df_history[etf].dropna()
        if len(data) < 100:
            continue
        days_score = count_days_above(data)
        if days_score > limit:
            results[etf] = days_score
    
    return list(results.keys())


def update_trend_pool(context):
    """月度更新趋势池(缓存)"""
    g.trend_pool = get_trend_pool(g.trend_limit)
    log.info(f'趋势池: {len(g.trend_pool) if hasattr(g, "trend_pool") else 0} 只ETF')


def trade(context):
    """每周一执行"""
    if not hasattr(g, 'trend_pool') or not g.trend_pool:
        g.trend_pool = get_trend_pool(g.trend_limit)
    
    if not g.trend_pool:
        log.info('趋势池为空, 清仓等待')
        for etf in list(context.portfolio.positions.keys()):
            order_target_value(etf, 0)
        return
    
    # Step 1: 从趋势池选4只最小相关
    corr_pool = min_corr(g.trend_pool)
    
    # Step 2: 动量评分
    ranked = get_rank(corr_pool)
    targets = ranked[:g.target_num]
    
    if not targets:
        log.info('动量评分为空, 清仓等待')
        for etf in list(context.portfolio.positions.keys()):
            order_target_value(etf, 0)
        return
    
    # Step 3: 调仓
    current_holdings = list(context.portfolio.positions.keys())
    
    for etf in current_holdings:
        if etf not in targets:
            order_target_value(etf, 0)
    
    cash = context.portfolio.available_cash
    if cash > 0 and targets:
        value_per = cash / len(targets)
        for etf in targets:
            if context.portfolio.positions[etf].total_amount == 0:
                order_target_value(etf, value_per)
    
    hold_info = [(etf, context.portfolio.positions[etf].total_amount) 
                 for etf in targets if etf in context.portfolio.positions]
    log.info(f'持仓: {hold_info}')
