def initialize(context):
    set_benchmark("000300.XSHG")
    context.stock = "000001.XSHE"

def handle_data(context, data):
    if context.stock not in context.portfolio.positions:
        order_target_percent(context.stock, 1.0)
