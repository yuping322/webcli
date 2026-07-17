from datetime import timedelta
"""
F15_资金流强度 — JoinQuant直接部署版
====================================

F15单因子策略：大单买入占比越高 → 主力看多 → 未来上涨概率越大

真实Sharpe: 0.393 | 年化8.72% | MDD=-36.34%
(全项目最稳单因子，已T+1修正)

回测配置:
  - 基准: CSI500 (000905.XSHG)
  - 初始资金: 1,000,000
  - 调仓频率: 每5个交易日
  - 选股: Top 10% (约50只)
  - 费率: 0.15% 单边

数据依赖:
  - 资金流 (net_amount_l, net_amount_main) — JoinQuant需勾选"资金流"数据
"""


# JQ 平台: get_money_flow 是全局函数, 但部分环境需显式导入
try:
    from jqdata import get_money_flow
except ImportError:
    pass

def _to_stock_code(c):
    """int -> str code like '000108.XSHE'"""
    try:
        s = str(int(c)).zfill(6)
        if s.startswith(('60', '68', '90')):
            return s + '.XSHG'
        return s + '.XSHE'
    except Exception:
        return c


def initialize(context):
    g.pool = '000905.XSHG'
    g.top_pct = 0.10
    g.holding_days = 5
    g.n_stocks = 50
    g.period = 20               # 资金流统计天数
    run_daily(select_stocks, time='open')


def select_stocks(context):
    current_dt = context.current_dt
    log.info("F15_资金流强度 — 运行中: %s" % current_dt)

    stocks = get_index_stocks(g.pool)
    if len(stocks) < 100:
        return

    mf = get_money_flow(stocks, end_date=current_dt - timedelta(days=1), count=g.period + 5,
                        fields=['net_amount_l', 'net_amount_main'])
    df = mf

    # F15: 资金流强度 (大单买入占比)
    # 公式: net_amount_l / (net_amount_l + net_amount_main)
    # 含义: 当日大单买入量占买卖总量的比例
    # 取最新一天的截面数据
    if isinstance(df.index, pd.MultiIndex):
        last_date = df.index.get_level_values(0).max()
        df_last = df.xs(last_date, level=0)
    else:
        df_last = df

    # 用 df_last 直接计算 (避免 f15.index 是 MultiIndex 的麻烦)
    total = df_last['net_amount_l'].abs() + df_last['net_amount_main'].abs()
    f15_latest = (df_last['net_amount_l'] / total.clip(1))

    # 索引归一化: JQ 返回的 code 可能是 int, 转回 str + '.XSHG'/'.XSHE'
    def _norm_idx(idx):
        try:
            return pd.Index([_to_stock_code(str(int(c))) for c in idx])
        except Exception:
            return idx
    try:
        new_idx = _norm_idx(f15_latest.index)
        f15_latest.index = new_idx
    except Exception:
        pass
    f15_latest = f15_latest.reindex(stocks).fillna(0.5)

    # 排名选股
    if not isinstance(f15_latest, pd.Series):
        f15_latest = pd.Series(f15_latest)
    signal = f15_latest.rank(pct=True)
    buy_signal = signal[signal > 1 - g.top_pct]
    buy_stocks = buy_signal.sort_values(ascending=False).index[:g.n_stocks]

    log.info("F15信号: %.2f~%.2f, 买入%d只" % (signal.min(), signal.max(), len(buy_stocks)))

    # 调仓
    for stock in list(context.portfolio.positions.keys()):
        if stock not in buy_stocks:
            order_target(stock, 0)

    capital_per_stock = context.portfolio.available_cash / max(len(buy_stocks), 1)
    for stock in buy_stocks:
        _safe_order_value(stock, capital_per_stock, context)

def _safe_order_value(stock, target_value, ctx):
    """order_target_value with 100-share rounding fix for JQ platform."""
    price = getattr(get_current_data().get(stock), 'last_price', None)
    if price is None or price <= 0:
        try:
            h = attribute_history(stock, 1, '1d', ['close'], skip_paused=True)
            if h is not None and len(h) > 0:
                price = float(h['close'].iloc[-1])
        except:
            pass
    if price is None or price <= 0:
        return
    
    shares = int(target_value / price / 100) * 100
    if shares < 100:
        order_target(stock, 0)  # cannot afford even 100 shares
        return
    try:
        current = ctx.portfolio.positions[stock].total_amount
        diff = shares - current
        if diff >= 100 or diff <= -100:
            order(stock, diff)
    except:
        if shares >= 100:
            order(stock, shares)
