# 简单测试策略 - 不依赖 index_components API
# 直接使用固定股票池，避免 get_index_stocks 调用失败

from jqdata import *

def initialize(context):
    set_benchmark("000300.XSHG")
    set_option("use_real_price", True)
    set_option("avoid_future_data", True)
    log.set_level("order", "error")
    
    # 使用固定的股票池，不调用 get_index_stocks
    g.stock_pool = [
        "000001.XSHE",  # 平安银行
        "600000.XSHG",  # 浦发银行
        "600016.XSHG",  # 民生银行
        "601318.XSHG",  # 中国平安
        "600036.XSHG",  # 招商银行
    ]
    g.target_percent = 1.0 / len(g.stock_pool)
    
    run_monthly(rebalance, 1, time="9:30")

def rebalance(context):
    # 过滤停牌和ST股票
    current_data = get_current_data()
    valid_stocks = [
        s for s in g.stock_pool 
        if not current_data[s].paused 
        and not current_data[s].is_st
    ]
    
    if not valid_stocks:
        return
    
    target_pct = 1.0 / len(valid_stocks)
    
    # 卖出不在目标池的股票
    for stock in context.portfolio.positions:
        if stock not in valid_stocks:
            order_target_value(stock, 0)
    
    # 买入目标股票
    for stock in valid_stocks:
        order_target_percent(stock, target_pct)
        log.info(f"调整仓位: {stock} -> {target_pct:.2%}")

def handle_data(context, data):
    pass

def after_trading_end(context):
    pass
