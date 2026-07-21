# -*- coding: utf-8 -*-
"""
桥水全天候+ES 策略 (JQ版)

来源: #72 桥水 全天候策略 增加一致性度量ES 风险控制
作者: aiyquant (聚宽社区), 略作适配

核心逻辑:
  1. 5类资产配置: 权益30% / 黄金7.5% / 债券40% / 原油7.5% / 现金7.5%
  2. 月频再平衡 (每月第1个交易日)
  3. ES 2.58σ 风控 (99%置信度, 120d回报率历史序列)
  4. 权重 = (1/ES) / sum(1/ES) 风险平价再平衡

标的:
  - 权益: 510310.XSHG (沪深300ETF), 513100.XSHG (纳指ETF), 513500.XSHG (标普ETF)
  - 中期债券: 511010.XSHG (国债ETF)
  - 长期债券: 511260.XSHG (国债10年ETF)
  - 黄金: 518880.XSHG (黄金ETF)
  - 商品/原油: 510170.XSHG (商品ETF)

样本外回测: 建议从 2024-01-01 开始, 初始资金100万
"""

from jqdata import *
import numpy as np
import datetime
import math


def initialize(context):
    set_benchmark('000300.XSHG')
    set_option('use_real_price', True)
    set_option("avoid_future_data", True)
    
    # 费率: 基金万分之三
    set_order_cost(OrderCost(open_commission=0.0003, close_commission=0.0003, min_commission=5), type='fund')
    set_order_cost(OrderCost(close_tax=0.001, open_commission=0.0003, close_commission=0.0003, min_commission=5), type='stock')
    
    # ES置信度 2.58σ = 99%
    g.confidencelevel = 2.58
    g.rebalanced_asset_values = {}
    g.raise_rate = -1  # 不启用涨幅触发再平衡
    g.period = 12  # 约12个月, 月频用run_monthly实际是30d自然月
    g.run_count = 0
    
    # 5类资产配置
    g.pool = {
        'stock': {'rate': 0.30, 'codes': [
            {
                '510310.XSHG': datetime.datetime(2013, 3, 25),   # 沪深300ETF
                '513100.XSHG': datetime.datetime(2013, 5, 15),   # 纳指ETF
                '513500.XSHG': datetime.datetime(2014, 1, 15),   # 标普ETF
            },
        ]},
        'mid_bond': {'rate': 0.15, 'codes': [
            {'511010.XSHG': datetime.datetime(2013, 3, 25)},     # 国债ETF
        ]},
        'long_bond': {'rate': 0.40, 'codes': [
            {'511260.XSHG': datetime.datetime(2017, 8, 24)},     # 10年国债ETF
        ]},
        'gold': {'rate': 0.075, 'codes': [
            {'518880.XSHG': datetime.datetime(2013, 7, 29)},     # 黄金ETF
        ]},
        'goods': {'rate': 0.075, 'codes': [
            {'510170.XSHG': datetime.datetime(2011, 1, 25)},     # 商品ETF
        ]},
    }
    
    g.stock_map_asset = _init_stock_map_asset(g.pool)
    
    # 月频再平衡: 每月第1个交易日开盘
    run_monthly(market_open, monthday=1, time='open', reference_security='000001.XSHG')


def _init_stock_map_asset(pool):
    stock_map_asset = {}
    for asset in pool:
        for stocks in pool[asset]['codes']:
            for code in stocks:
                stock_map_asset[code] = asset
    return stock_map_asset


def _get_trade_target(context):
    """获取当前可交易的ETF列表 (按上市日期过滤)"""
    dt = context.current_dt
    ret = []
    for asset in g.pool:
        stock_pool = g.pool[asset]['codes']
        for stocks in stock_pool:
            cur_stocks_is_ok = False
            for start_dt in stocks.values():
                if dt >= start_dt:
                    cur_stocks_is_ok = True
                    break
            if cur_stocks_is_ok:
                ret.extend(k for k in stocks.keys())
                break
    return ret


def _calc_asset_max_raise(context):
    """计算相对最近一次再平衡的最大涨幅"""
    asset_values = {}
    for code in context.portfolio.positions:
        asset = g.stock_map_asset.get(code)
        if asset is None:
            continue
        pos = context.portfolio.positions[code]
        if asset not in asset_values:
            asset_values[asset] = pos.value
        else:
            asset_values[asset] += pos.value
    
    max_raise_ratio = 0
    for asset in g.rebalanced_asset_values:
        if asset in asset_values and g.rebalanced_asset_values[asset] > 0:
            ratio = asset_values[asset] / g.rebalanced_asset_values[asset]
            if ratio > max_raise_ratio:
                max_raise_ratio = ratio
    return max_raise_ratio


def _get_daily_return(stock, freq, lag):
    """获取股票日收益率序列"""
    h = history(lag, freq, 'close', stock, df=True)
    daily_returns = h.resample('D').last().pct_change().fillna(0).values
    return daily_returns


def _get_stock_ES(stock, freq, lag, confidencelevel):
    """计算股票的ES (Expected Shortfall)
    
    方法: 取日收益率序列的尾部均值
          confidencelevel=2.58 → α=0.01 (99%)
    """
    if confidencelevel == 2.58:
        a = 1 - 0.99
    elif confidencelevel == 1.96:
        a = 1 - 0.95
    elif confidencelevel == 2.34:
        a = 1 - 0.98
    else:
        a = 1 - 0.95
    
    daily_returns = _get_daily_return(stock, freq, lag)
    daily_returns_sort = sorted(daily_returns)
    
    tail_count = int(lag * a)
    if tail_count <= 0:
        return 0
    
    sum_value = sum(daily_returns_sort[i] for i in range(min(tail_count, len(daily_returns_sort))))
    return -sum_value / tail_count


def _calc_stocks_ratio(context, asset_alloc):
    """用ES风险平价计算权重: weight ∝ 1/ES"""
    es_values = {}
    for stock in asset_alloc:
        es = _get_stock_ES(stock, '1d', 120, g.confidencelevel)
        if es <= 0 or math.isnan(es):
            es_values[stock] = 0
        else:
            es_values[stock] = 1.0 / es
    
    total = sum(es_values.values())
    if total <= 0:
        return {s: 1.0/len(asset_alloc) for s in asset_alloc}
    
    return {s: es_values[s]/total for s in asset_alloc}


def market_open(context):
    """每月第1个交易日: 再平衡"""
    asset_alloc = _get_trade_target(context)
    if not asset_alloc:
        log.warn('无可用ETF标的')
        return
    
    rebalance(context, asset_alloc)


def rebalance(context, asset_alloc):
    """用ES风险平价权重进行调整"""
    # 计算ES风险平价权重
    new_asset_ratio = _calc_stocks_ratio(context, asset_alloc)
    
    # 计算目标价值
    new_asset_values = {}
    for stock in asset_alloc:
        new_asset_values[stock] = context.portfolio.total_value * new_asset_ratio[stock]
    
    # 先卖再买, 避免资金不足
    sells = []
    for stock in list(context.portfolio.positions.keys()):
        if stock not in new_asset_values:
            order_target_value(stock, 0)
            sells.append(stock)
        elif stock in new_asset_values and new_asset_values[stock] < context.portfolio.positions[stock].value:
            order_target_value(stock, new_asset_values[stock])
            sells.append(stock)
    
    for stock in new_asset_values:
        if stock not in sells:
            order_target_value(stock, new_asset_values[stock])
    
    g.rebalanced_asset_values = new_asset_values
