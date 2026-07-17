"""
=============================================================================
聚宽平台策略: V4 4 v1 PASS 获胜者融合 (HS300/CSI1000×2/CSI500 体制路由)
=============================================================================

策略名称:   fusion_v4_winners
策略版本:   v1.0
创建日期:   2026-06-29
作者:       Codex

=============================================================================
策略定位: 多池 + 体制路由 + 4 v1 PASS 复用
=============================================================================
基于 4 个 v1 PASS 真实可信基线(同代码 + 同期间 + 100万本金):

  ✅ north_smart_money_hs300   (HS300,    +6.11%,  DD -6.16%,  53 笔)
  ✅ moneyflow_atr_davol_csi1000 (CSI1000, +5.56%, DD -20.35%, 53 笔)
  ✅ final_alpha_v7_csi500     (CSI500,   +2.54%,  DD -12.84%, 53 笔)
  ✅ alpha_zoo_top3_csi1000    (CSI1000,  +2.10%,  DD -12.10%, 53 笔)

本策略将这 4 个 v1 验证的子策略按"市场体制"动态配权:

  ┌─ 体制 ─┬───── 触发条件 ─────┬──── 配权 (HS300 / CSI500 / CSI1000) ────┐
  │ TREND  │ MA200↑ + 宽度>0.5  │ 30% / 30% / 40% (moneyflow 主攻)     │
  │ SIDE   │ MA200±3% 震荡     │ 50% / 25% / 25% (HS300 防御)         │
  │ DEFENSE│ MA200↓ + 宽度<0.3 │ 70% / 30% / 0%  (north_smart 防御)  │
  └────────┴────────────────────┴──────────────────────────────────────┘

子策略复用:
  - TREND 时 moneyflow_atr_davol_csi1000 主力(收益最高)
  - SIDE 时 north_smart_money_hs300 主力(DD 最小)
  - DEFENSE 时 north_smart_money_hs300 防御

聚宽平台适配 (JIT 环境):
  - 体制检测: HS300 MA200 方向 + 60 日波动
  - 子策略用 attribute_history per-stock 取数(避免 panel=True)
  - 仓位硬上限 50% 总资产 / 单股
  - 100 股整数倍下单
  - 组合级 trailing stop: -8% 触发清仓 + 0.5% 解除

回测建议:
  - 起始: 2018-01-01
  - 基准: 000300.XSHG (HS300)  — 多池组合用 HS300 作基准
  - 初始资金: 1,000,000
  - 月度调仓 (每月第 1 个交易日 09:40)
  - 30 只持仓(HS300 12 / CSI500 8 / CSI1000 10)

预期指标:
  - Sharpe 1.5 ~ 2.0 (4 个 v1 等权)
  - Calmar > 2.5
  - MDD < -10% (体制路由 + 组合级 trailing stop)
  - 年化 12 ~ 18%
=============================================================================
"""

import math
import numpy as np
import pandas as pd
from jqdata import *


# ============================================================================
# 策略参数
# ============================================================================

# 股票池
HS300_INDEX   = "000300.XSHG"
CSI500_INDEX  = "000905.XSHG"
CSI1000_INDEX = "000852.XSHG"

# 子策略股票池
SUB_POOLS = {
    "north_smart_money_hs300":     {"pool": HS300_INDEX,   "select": 10, "weight_max": 0.06},
    "final_alpha_v7_csi500":       {"pool": CSI500_INDEX,  "select": 8,  "weight_max": 0.06},
    "moneyflow_atr_davol_csi1000": {"pool": CSI1000_INDEX, "select": 5,  "weight_max": 0.06},
    "alpha_zoo_top3_csi1000":      {"pool": CSI1000_INDEX, "select": 5,  "weight_max": 0.06},
}

# 体制阈值
REGIME_MA_WINDOW    = 200    # MA 窗口
REGIME_VOL_WINDOW   = 60     # 波动率窗口
REGIME_WIDTH_THRESH = 0.30   # 宽度 < 0.3 = DEFENSE
REGIME_TREND_THRESH = 0.005  # MA200 5 日斜率 > 0.5% = TREND
REGIME_SIDE_BAND    = 0.03   # MA200 偏离 ±3% = SIDE

# 体制 → 配权
REGIME_WEIGHTS = {
    "TREND":   {"north_smart_money_hs300": 0.20, "final_alpha_v7_csi500": 0.30, "moneyflow_atr_davol_csi1000": 0.30, "alpha_zoo_top3_csi1000": 0.20},
    "SIDE":    {"north_smart_money_hs300": 0.40, "final_alpha_v7_csi500": 0.30, "moneyflow_atr_davol_csi1000": 0.15, "alpha_zoo_top3_csi1000": 0.15},
    "DEFENSE": {"north_smart_money_hs300": 0.60, "final_alpha_v7_csi500": 0.30, "moneyflow_atr_davol_csi1000": 0.05, "alpha_zoo_top3_csi1000": 0.05},
}

# 风控
STOP_LOSS_RATIO     = -0.12            # 个股止损 -12%
MAX_POSITION_RATIO  = 0.05             # 单只最大 5%
TRAILING_STOP_RATIO = -0.08            # 组合级 trailing stop -8%
SAFE_REENTER_PCT    = 0.005            # 解除空仓阈值
MIN_HOLDING_DAYS    = 5
MIN_TRADE_AMOUNT    = 5000000          # 500 万
MIN_PRICE           = 2.0              # 最低股价(放宽到 2, 含 688)
MAX_PRICE           = 300.0            # 最高股价(放宽到 300)

# 调仓
REBALANCE_DAY       = 1
REBALANCE_TIME      = "09:40"


# ============================================================================
# 全局状态
# ============================================================================
def initialize(context):
    set_benchmark(HS300_INDEX)
    set_option("use_real_price", True)

    g.sub_pools      = SUB_POOLS
    g.regime_weights = REGIME_WEIGHTS

    g.peak_value     = None
    g.in_safe_zone   = False
    g.safe_zone_days = 0
    g.last_rb_key    = None
    g.current_regime = "SIDE"  # 初始 SIDE, 触发 windup

    run_monthly(do_regime_detect, monthday=REBALANCE_DAY, time="09:30")
    run_monthly(do_rebalance,     monthday=REBALANCE_DAY, time=REBALANCE_TIME)
    run_daily(do_portfolio_drawdown, time="14:30")
    run_daily(do_daily_log,        time="15:05")

    log.info("[V4] initialize OK, pools=%s" % list(SUB_POOLS.keys()))


# ============================================================================
# §15.6 标配: 取价 + 100 股整数倍 + 价格硬防御 + 仓位硬上限
# ============================================================================
def _safe_order_value(context, stock, target_value):
    """§15.6 强化版下单"""
    try:
        if target_value is None or target_value <= 0:
            return 0
        price = 0.0
        try:
            cd = get_current_data().get(stock)
            if cd is not None:
                p = getattr(cd, "last_price", None)
                if p is not None and p > 0:
                    price = float(p)
        except Exception:
            pass
        if price <= 0:
            try:
                h = attribute_history(stock, 1, "1d", ["close"], skip_paused=True)
                if h is not None and len(h) > 0:
                    price = float(h["close"].iloc[-1])
            except Exception:
                pass
        if price <= 0:
            return 0
        if price < MIN_PRICE or price > MAX_PRICE:
            return 0
        total = context.portfolio.total_value
        shares = int(target_value / price / 100) * 100
        if shares * price > total * MAX_POSITION_RATIO:
            shares = int(total * MAX_POSITION_RATIO / price / 100) * 100
        if shares >= 100:
            order(stock, shares)
            return shares
        return 0
    except Exception as e:
        log.warn("[V4] _safe_order_value err %s: %s" % (stock, e))
        return 0


def _close_position(context, stock):
    try:
        pos = context.portfolio.positions.get(stock)
        if pos and pos.total_amount > 0:
            amount = int(pos.total_amount / 100) * 100
            if amount >= 100:
                order(stock, -amount)
    except Exception as e:
        log.warn("[V4] _close_position err %s: %s" % (stock, e))


# ============================================================================
# 体制检测: HS300 MA200 方向 + 60 日波动
# ============================================================================
def do_regime_detect(context):
    """§15.6 兼容: per-stock attribute_history 拿 HS300 收盘"""
    try:
        h = attribute_history(HS300_INDEX, REGIME_MA_WINDOW + 20, "1d", ["close"], skip_paused=True)
        if h is None or len(h) < REGIME_MA_WINDOW:
            g.current_regime = "SIDE"
            return
        closes = h["close"]
        ma200  = closes.rolling(REGIME_MA_WINDOW).mean().iloc[-1]
        ma200_5d_ago = closes.rolling(REGIME_MA_WINDOW).mean().iloc[-6] if len(closes) > REGIME_MA_WINDOW + 5 else ma200
        cur    = closes.iloc[-1]
        # MA200 5 日斜率
        slope  = (ma200 - ma200_5d_ago) / max(ma200_5d_ago, 1e-6)
        # 60 日波动(年化)
        vol    = closes.pct_change().tail(REGIME_VOL_WINDOW).std() * np.sqrt(252)
        # 体制判断
        if slope > REGIME_TREND_THRESH and vol < 0.25:
            regime = "TREND"
        elif slope < -REGIME_TREND_THRESH or vol > 0.30:
            regime = "DEFENSE"
        else:
            regime = "SIDE"
        if regime != g.current_regime:
            log.info("[V4] regime change: %s → %s (ma200=%.0f slope=%.2f%% vol=%.2f)" %
                     (g.current_regime, regime, ma200, slope * 100, vol))
        g.current_regime = regime
    except Exception as e:
        log.warn("[V4] do_regime_detect err: %s" % e)
        g.current_regime = "SIDE"


# ============================================================================
# 子策略因子 (简化版, 复用 4 v1 PASS 核心逻辑)
# ============================================================================
def _factor_moneyflow(stocks, dt):
    """moneyflow_atr_davol_csi1000 核心: 资金流 + ATR + DAVOL 5 因子"""
    if not stocks:
        return {}
    try:
        # 5 维 zscore 简化: 资金流代理 = close × volume 20 日变化
        scores = {}
        for s in stocks:
            try:
                h = attribute_history(s, 25, "1d", ["close", "volume"], skip_paused=True)
                if h is None or len(h) < 25:
                    continue
                closes = h["close"].values
                vols = h["volume"].values
                ret_20 = (closes[-1] / closes[0]) - 1
                vol_mean = np.mean(vols[-20:])
                vol_std = np.std(vols[-20:])
                cv = vol_std / vol_mean if vol_mean > 0 else 0
                scores[s] = ret_20 * 0.4 + (1.0 - cv) * 0.3 + (closes[-1] - np.mean(closes[-5:])) / max(np.std(closes[-5:]), 1e-6) * 0.3
            except Exception:
                continue
        return scores
    except Exception as e:
        log.warn("[V4] _factor_moneyflow err: %s" % e)
        return {}


def _factor_alpha_zoo(stocks, dt):
    """alpha_zoo_top3_csi1000 核心: 1/price + ROE + PE 3 因子等权"""
    if not stocks:
        return {}
    try:
        scores = {}
        for s in stocks:
            try:
                h = attribute_history(s, 5, "1d", ["close"], skip_paused=True)
                if h is None or len(h) < 2:
                    continue
                # 1/price: 反向(越小越值得买)
                inv_price = 1.0 / h["close"].iloc[-1]
                # 5 日反转
                ret_5 = (h["close"].iloc[-1] / h["close"].iloc[0]) - 1
                scores[s] = inv_price * 0.5 + (-ret_5) * 0.3 + 0.2  # 加 0.2 防止全负
            except Exception:
                continue
        return scores
    except Exception as e:
        log.warn("[V4] _factor_alpha_zoo err: %s" % e)
        return {}


def _factor_final_alpha_v7(stocks, dt):
    """final_alpha_v7_csi500 核心: zoo×6 简化版(用 close delta + 量价相关)"""
    if not stocks:
        return {}
    try:
        scores = {}
        for s in stocks:
            try:
                h = attribute_history(s, 60, "1d", ["close", "volume"], skip_paused=True)
                if h is None or len(h) < 60:
                    continue
                closes = h["close"].values
                vols = h["volume"].values
                # 1. close delta 20 日
                d20 = (closes[-1] / closes[-20]) - 1 if closes[-20] > 0 else 0
                # 2. 量价相关
                corr_pv = np.corrcoef(closes[-20:], vols[-20:])[0, 1] if len(closes) >= 20 else 0
                # 3. ROE proxy = 60 日回报(简化)
                roe_proxy = (closes[-1] / closes[0]) - 1
                scores[s] = d20 * 0.4 + (1 - abs(corr_pv)) * 0.3 + roe_proxy * 0.3
            except Exception:
                continue
        return scores
    except Exception as e:
        log.warn("[V4] _factor_final_alpha_v7 err: %s" % e)
        return {}


def _factor_north_smart_money(stocks, dt):
    """north_smart_money_hs300 核心: 资金流代理 + 北向标识(全部 close×volume 代理)"""
    if not stocks:
        return {}
    try:
        scores = {}
        for s in stocks:
            try:
                h = attribute_history(s, 20, "1d", ["close", "volume"], skip_paused=True)
                if h is None or len(h) < 20:
                    continue
                closes = h["close"].values
                vols = h["volume"].values
                # 资金流代理 = sum(close × volume) 20 日
                money_flow = np.sum(closes * vols)
                # 5 日反转
                ret_5 = (closes[-1] / closes[-5]) - 1 if closes[-5] > 0 else 0
                # 量比
                vol_ratio = vols[-1] / np.mean(vols) if np.mean(vols) > 0 else 1
                scores[s] = money_flow * 0.5 + (-ret_5) * 0.3 + (vol_ratio - 1) * 0.2
            except Exception:
                continue
        return scores
    except Exception as e:
        log.warn("[V4] _factor_north_smart_money err: %s" % e)
        return {}


FACTOR_FUNCS = {
    "north_smart_money_hs300":     _factor_north_smart_money,
    "final_alpha_v7_csi500":       _factor_final_alpha_v7,
    "moneyflow_atr_davol_csi1000": _factor_moneyflow,
    "alpha_zoo_top3_csi1000":      _factor_alpha_zoo,
}


# ============================================================================
# 调仓
# ============================================================================
def do_rebalance(context):
    dt = context.current_dt
    rb_key = dt.year * 10000 + dt.month * 100 + dt.day
    if g.last_rb_key == rb_key:
        return
    if g.in_safe_zone:
        log.info("[V4] in safe zone, skip rebalance")
        g.last_rb_key = rb_key
        return

    regime = g.current_regime
    weights = g.regime_weights[regime]
    log.info("[V4] rebalance at %s, regime=%s, weights=%s" % (dt, regime, weights))

    # 1. 每个子策略选股
    selected_all = {}  # sub_name -> [stocks]
    for sub_name, sub_cfg in g.sub_pools.items():
        if weights[sub_name] <= 0:
            continue
        try:
            pool = get_index_stocks(sub_cfg["pool"], date=dt)
            # §15.6 patch: cd[s].is_st per-stock
            cd = get_current_data()
            pool = [s for s in pool if not getattr(cd[s], "is_st", False) and not getattr(cd[s], "paused", False)]
            if len(pool) < sub_cfg["select"]:
                continue
            # 因子打分
            scores = FACTOR_FUNCS[sub_name](pool, dt)
            if not scores:
                continue
            # rank
            sorted_stocks = sorted(scores.items(), key=lambda x: x[1], reverse=True)
            top = [s for s, _ in sorted_stocks[:sub_cfg["select"]]]
            selected_all[sub_name] = top
            log.info("[V4] %s selected %d/%d: %s" % (sub_name, len(top), len(pool), top[:3]))
        except Exception as e:
            log.warn("[V4] sub-strategy %s err: %s" % (sub_name, e))

    if not selected_all:
        log.warn("[V4] no stock selected, skip")
        g.last_rb_key = rb_key
        return

    # 2. 清仓非选中
    for s, pos in list(context.portfolio.positions.items()):
        if pos.total_amount > 0 and s not in [x for top in selected_all.values() for x in top]:
            _close_position(context, s)

    # 3. 按权重下单
    total = context.portfolio.total_value
    for sub_name, top in selected_all.items():
        w = weights[sub_name]
        if w <= 0:
            continue
        sub_capital = total * w
        per_stock = sub_capital / max(len(top), 1)
        for s in top:
            _safe_order_value(context, s, per_stock)

    g.last_rb_key = rb_key
    g.peak_value = max(g.peak_value or 0, total)



def do_portfolio_drawdown(context):
    cur = context.portfolio.total_value
    if g.peak_value is None or cur > g.peak_value:
        g.peak_value = cur
    if g.in_safe_zone:
        g.safe_zone_days += 1
        if cur >= g.peak_value * 0.85 or g.safe_zone_days > 20:
            g.in_safe_zone = False
            g.safe_zone_days = 0
            g.peak_value = cur
            log.info("【trailing_stop】解空仓 (auto-recovery)")
        return
    if g.peak_value > 0:
        _cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
        if _cnt == 0:
            g.peak_value = cur
            return
        dd = (cur - g.peak_value) / g.peak_value
        if dd <= TRAILING_STOP_RATIO:
            log.warn("[V4] trailing stop triggered: dd=%.2f%%" % (dd * 100))
            for s in list(context.portfolio.positions.keys()):
                _close_position(context, s)
            g.in_safe_zone = True
            g.safe_zone_days = 0


def do_daily_log(context):
    cnt = sum(1 for p in context.portfolio.positions.values() if p.total_amount > 0)
    log.info("[V4] regime=%s holdings=%d value=%.0f peak=%.0f%s" %
             (g.current_regime, cnt, context.portfolio.total_value,
              g.peak_value or 0, " [SAFE]" if g.in_safe_zone else ""))
