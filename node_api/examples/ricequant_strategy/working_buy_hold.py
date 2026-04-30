# 简单买入持有策略 - RiceQuant 正确格式
def init(context):
    # 设置基准
    context.benchmark = "000300.XSHG"
    # 设置股票
    context.security = "000001.XSHE"
    context.bought = False

def handle_bar(context, bar_dict):
    # 如果没有持仓，买入
    if not context.bought:
        # RiceQuant 使用 context.portfolio.cash 而不是 available_cash
        order_value(context.security, context.portfolio.cash * 0.95)
        context.bought = True
        logger.info(f"买入 {context.security}")
