def initialize(context):
    set_benchmark("000852.XSHG")
    run_daily(do_nothing, time='every_bar')

def do_nothing(context):
    pass
