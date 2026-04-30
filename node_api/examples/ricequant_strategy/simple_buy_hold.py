# 简单买入持有策略 - 适配 RiceQuant 平台
def init(context):
    # 设置基准
    context.benchmark = "000300.XSHG"
    # 设置股票
    context.security = "000001.XSHE"
    context.bought = False

def handle_bar(context, bar_dict):
    # 如果没有持仓，买入
    if not context.bought:
        order_value(context.security, context.portfolio.available_cash * 0.95)
        context.bought = True
        logger.info(f"买入 {context.security}")
