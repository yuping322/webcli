def initialize(context):
    set_benchmark("000300.XSHG")
    g.stocks = ["000001.XSHE"]

def handle_data(context, data):
    for stock in g.stocks:
        if stock not in context.portfolio.positions:
            order_target_percent(stock, 1.0)