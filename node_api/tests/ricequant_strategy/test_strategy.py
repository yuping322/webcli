"""
RiceQuant 简单双均线策略 - 测试用
"""


def init(context):
    print("策略启动")
    context.s1 = "000001.XSHE"
    context.s2 = "600000.XSHG"


def handle_bar(context, bar_dict):
    price1 = bar_dict[context.s1].close
    price2 = bar_dict[context.s2].close

    if context.s1 not in context.portfolio.positions:
        order_target_percent(context.s1, 0.95)
        print(f"买入 {context.s1} at {price1}")