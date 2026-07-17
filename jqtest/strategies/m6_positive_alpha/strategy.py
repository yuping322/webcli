from datetime import timedelta
"""
M6_积极Alpha — JoinQuant直接部署版
===================================

回测配置:
  - 基准: CSI500 (000905.XSHG)
  - 初始资金: 1,000,000
  - 调仓频率: 每5个交易日
  - 选股: Top 10% (约50只)
  - 费率: 0.15% 单边

⚠️ 真实回测仅Sharpe=0.237 (宣称0.883缩水73%)
   已不推荐单独部署，保留仅作为参考

数据依赖:
  - get_price (close, high)
  - 资金流 (net_amount_l, net_amount_main, net_amount_main)
"""


try:
    from jqdata import get_money_flow
except ImportError:
    pass

def initialize(context):
    g.pool = '000905.XSHG'
    g.top_pct = 0.10
    g.holding_days = 5
    g.n_stocks = 50
    g.weights = {
        'F15': 0.30,
        'F7': 0.30,
        'MF_Composite': 0.20,
        'F10': 0.20,
    }
    g.trade_count = 0
    run_daily(select_stocks, time='open')


def _to_stock_code(c):
    """int -> str code like '000108.XSHE'"""
    try:
        s = str(int(c)).zfill(6)
        if s.startswith(('60', '68', '90')):
            return s + '.XSHG'
        return s + '.XSHE'
    except Exception:
        return c


def _last_day(s):
    """MultiIndex (date, stock) -> last-day cross-section Series, idx=str codes"""
    if isinstance(s.index, pd.MultiIndex):
        last = s.index.get_level_values(0).max()
        s = s.xs(last, level=0)
    if not isinstance(s, pd.Series):
        s = pd.Series(s)
    try:
        s.index = [_to_stock_code(c) for c in s.index]
    except Exception:
        pass
    return s


def select_stocks(context):
    g.trade_count = getattr(g, 'trade_count', 0) + 1
    if g.trade_count % g.holding_days != 0:
        return
    current_dt = context.current_dt
    log.info("M6_积极Alpha — 运行中: %s" % current_dt)

    stocks = get_index_stocks('000905.XSHG')
    if len(stocks) < 100:
        return

    # OHLCV (MultiIndex)
    df = get_price(stocks, end_date=current_dt - timedelta(days=1), frequency='daily',
                   fields=['close', 'high'],
                   skip_paused=False, fq='pre', count=260)

    # 资金流 (MultiIndex)
    mf = get_money_flow(stocks, end_date=current_dt - timedelta(days=1), count=25,
                        fields=['net_amount_l', 'net_amount_main', 'net_amount_xl'])

    # F15: 资金流强度 — 取最后一天截面
    if mf is None or len(mf) == 0:
        mf_latest = pd.Series(0.5, index=stocks)
    else:
        mf_total = mf['net_amount_l'].abs() + mf['net_amount_main'].abs()
        f15_full = (mf['net_amount_l'].abs() / mf_total.clip(1)).fillna(0.5)
        mf_latest = _last_day(f15_full).reindex(stocks).fillna(0.5)

    # F7: 52周新高 — 取最后一天截面
    high_252 = df['high'].rolling(252, min_periods=100).max()
    f7_full = df['close'] / high_252
    f7_latest = _last_day(f7_full).reindex(stocks).fillna(0.5)

    # MF_Composite: 资金流复合信号
    if mf is None or len(mf) == 0:
        mf_comp_latest = pd.Series(0.5, index=stocks)
    else:
        f12 = (mf['net_amount_l'].abs() / (mf['net_amount_l'].abs() + mf['net_amount_main'].abs()).clip(1)).fillna(0.5)
        f13 = (-mf['net_amount_main'].abs() / (mf['net_amount_l'].abs() + mf['net_amount_main'].abs()).clip(1)).fillna(0.5)
        f14 = mf['net_amount_main'].fillna(0).rolling(5).sum()
        mf_comp_full = (f12.rank(pct=True) + f13.rank(pct=True) + f14.rank(pct=True)) / 3.0
        mf_comp_latest = _last_day(mf_comp_full).reindex(stocks).fillna(0.5)

    # F10: AntiBeta — 用 60 日波动率的负值
    pct_chg = df['close'].pct_change()
    vol_60 = pct_chg.rolling(60).std()
    f10_full = -vol_60
    f10_latest = _last_day(f10_full).reindex(stocks).fillna(0.5)

    # 评分
    score = (mf_latest.rank(pct=True) * 0.30 +
             f7_latest.rank(pct=True) * 0.30 +
             mf_comp_latest.rank(pct=True) * 0.20 +
             f10_latest.rank(pct=True) * 0.20)

    signal = score.dropna()
    if len(signal) == 0:
        return
    buy_stocks = signal.sort_values(ascending=False).index[:g.n_stocks]

    # 调仓
    current = {s for s in context.portfolio.positions
               if context.portfolio.positions[s].total_amount > 0}
    for s in current - set(buy_stocks):
        order_target(s, 0)
    to_buy = [s for s in buy_stocks if s not in current]
    if to_buy:
        capital_per_stock = context.portfolio.available_cash / len(to_buy)
        for s in to_buy:
            order_value(s, capital_per_stock)

    log.info("M6买入: %d只" % len(buy_stocks))
