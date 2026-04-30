import jqdata


def initialize(context):
    jqdata.set_option("use_real_price", True)
    jqdata.log.set_level("system", "error")
    g.stocks = ["000001.XSHE", "600000.XSHG"]
    g.index = "000300.XSHG"


def handle_data(context, data):
    for stock in g.stocks:
        if stock not in context.portfolio.positions:
            jqdata.order_target_percent(stock, 0.5)
            jqdata.log.info(f"买入 {stock}")


def after_trading_end(context):
    pass