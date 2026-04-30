# 简单回测策略 - RiceQuant回测引擎兼容
# 这是一个简单的买持策略，确保能成功执行回测

def init(context):
    # 设置基准
    context.benchmark = "000300.XSHG"
    # 设置回测频率
    context.frequency = "day"
    # 设置股票池（买入并持有）
    context.stock = "000001.XSHE"

def handle_bar(context, bar_dict):
    # 检查是否已持仓
    position = context.portfolio.positions[context.stock]
    if position.quantity == 0:
        # 如果没有持仓，满仓买入
        order_value(context.stock, context.portfolio.available_cash * 0.95)