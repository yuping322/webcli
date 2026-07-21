#!/usr/bin/env python3
"""
Backtrader: 桥水全天候 + RSRS择时 (简化版)
============================================
基于 #65 桥水全天候策略 + RSRS择时模块的实际ETF数据回测

核心实现:
  1. 桥水全天候简化版: 风险平价 (Risk Parity) — 等波动率贡献
  2. RSRS择时: 对权益仓位做RSRS信号择时 (9种变体可选)
  3. 对比: 仅风险平价 vs 风险平价+RSRS择时 vs 买入持有

数据源: analysis_v2/data_cache/ 下的parquet文件 (akshare下载)
基准: 中证500 (000905.XSHG)

用法:
    python bt_all_weather_rsrs.py

输出:
    - results/bt_all_weather_rsrs_results.json
    - logs/bt_all_weather_rsrs_*.csv
"""

import os, sys, json, warnings
import pandas as pd
import numpy as np
from datetime import datetime

warnings.filterwarnings('ignore')

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

DATA_CACHE = os.path.join(os.path.dirname(__file__), '..', 'data_cache')
RESULT_DIR = os.path.join(os.path.dirname(__file__), '..', 'results')
LOG_DIR    = os.path.join(os.path.dirname(__file__), '..', 'logs')
os.makedirs(RESULT_DIR, exist_ok=True)
os.makedirs(LOG_DIR, exist_ok=True)

ALL_WEATHER_ETF = {
    '511260_10y_bond':   {'name': '国债ETF(10年)', 'class': 'bond',   'target_w': 0.40},
    '518880_gold':       {'name': '黄金ETF',       'class': 'gold',   'target_w': 0.075},
    '512660_mil':        {'name': '军工ETF',       'class': 'equity', 'target_w': 0.30},
    '159865_meat':       {'name': '肉类ETF',       'class': 'comm',   'target_w': 0.075},
}


def load_etf_data(symbol_key):
    """加载单个ETF数据, 返回标准化的DataFrame"""
    fpath = os.path.join(DATA_CACHE, f'{symbol_key}.parquet')
    if not os.path.exists(fpath):
        print(f"  ⚠️  File not found: {fpath}")
        return None

    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]

    col_map = {
        '日期': 'date', '开盘': 'open', '收盘': 'close',
        '最高': 'high', '最低': 'low', '成交量': 'volume', '成交额': 'amount'
    }
    df.rename(columns={k: v for k, v in col_map.items() if k in df.columns}, inplace=True)

    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True)
    df.set_index('date', inplace=True)

    for c in ['open', 'high', 'low', 'close', 'volume']:
        if c not in df.columns:
            print(f"  ⚠️  {symbol_key} missing col: {c}")
            return None

    return df[['open', 'high', 'low', 'close', 'volume']]


def load_all_data():
    """Load all ETF and benchmark data"""
    print("=" * 60)
    print("Loading data...")
    print("=" * 60)

    etf_data = {}
    for key, meta in ALL_WEATHER_ETF.items():
        df = load_etf_data(key)
        if df is not None:
            etf_data[key] = df
            print(f"  ✅ {key} ({meta['name']}): {df.index[0].date()} ~ {df.index[-1].date()}, {len(df)} rows")

    bm_path = os.path.join(DATA_CACHE, 'csi500.parquet')
    bm = pd.read_parquet(bm_path)
    bm['date'] = pd.to_datetime(bm['date'])
    bm.set_index('date', inplace=True)
    bm = bm[['close']].sort_index()
    bm.columns = ['close']
    print(f"  ✅ CSI500 bench: {bm.index[0].date()} ~ {bm.index[-1].date()}, {len(bm)} rows")

    return etf_data, bm


def calc_common_dates(etf_data, bm):
    """Compute common date range for all ETFs and benchmark"""
    min_start = max(df.index.min() for df in etf_data.values())
    max_end   = min(df.index.max() for df in etf_data.values())
    min_start = max(min_start, bm.index.min())
    max_end   = min(max_end, bm.index.max())

    dates = set(bm.index[(bm.index >= min_start) & (bm.index <= max_end)].strftime('%Y-%m-%d'))
    for df in etf_data.values():
        sub = df[(df.index >= min_start) & (df.index <= max_end)]
        dates &= set(sub.index.strftime('%Y-%m-%d'))

    dates = sorted(dates)
    print(f"\n  Common dates: {len(dates)} trading days, {dates[0]} ~ {dates[-1]}")
    return dates


# ──────────────────────────────────────────────
# RSRS inline module
# ──────────────────────────────────────────────
from scipy import stats as scipy_stats


def ols_beta_r2(high, low):
    slope, _, r_val, _, _ = scipy_stats.linregress(low, high)
    return slope, r_val ** 2


def wls_beta_r2(high, low, weights):
    X = np.column_stack([np.ones_like(low), low])
    W = np.diag(weights)
    XtW = X.T @ W
    beta = np.linalg.inv(XtW @ X) @ XtW @ high
    y_pred = X @ beta
    residuals = high - y_pred
    ss_res = np.sum(W @ (residuals ** 2))
    ss_tot = np.sum(W @ ((high - np.average(high, weights=weights)) ** 2))
    r2 = 1 - ss_res / ss_tot if ss_tot > 0 else 0
    return beta[1], r2


def get_rsrs_signal(high, low, volume=None, variant='wls_right', N=18, M=200,
                    beta_history=None, r2_history=None, volatility_history=None):
    assert len(high) == len(low) == N

    if variant in ['wls_right', 'wls_right_dull', 'wls', 'wls_dull']:
        assert volume is not None
        weights = volume / volume.sum()
        beta, r2 = wls_beta_r2(high, low, weights)
    else:
        beta, r2 = ols_beta_r2(high, low)

    if beta_history is not None and len(beta_history) >= M:
        recent = np.array(beta_history[-M:])
        zscore = (beta - np.mean(recent)) / (np.std(recent) + 1e-10)
    else:
        zscore = 0.0

    dull_factor = 1.0
    if variant in ['wls_right_dull', 'wls_dull', 'right_dull', 'dull']:
        if volatility_history is not None and len(volatility_history) >= M:
            returns = np.diff(high) / (high[:-1] + 1e-10) if len(high) > 1 else np.array([0])
            current_std = np.std(returns) if len(returns) > 0 else 0
            stdpercent = scipy_stats.percentileofscore(volatility_history[-M:], current_std) / 100.0
            dull_factor = r2 ** (2 * stdpercent)
        else:
            dull_factor = r2

    signal_map = {
        'wls_right': zscore * beta * r2,
        'wls_right_dull': zscore * beta * dull_factor,
        'wls': zscore * r2,
        'wls_dull': zscore * dull_factor,
        'right': zscore * beta * r2,
        'right_dull': zscore * beta * dull_factor,
        'dull': zscore * dull_factor,
    }
    signal = signal_map.get(variant, zscore * r2)

    return {'signal': signal, 'beta': beta, 'r2': r2, 'zscore': zscore,
            'variant': variant, 'params': {'N': N, 'M': M}}


def calc_rsrs_series(high, low, volume=None, variant='wls_right', N=18, M=200):
    T = len(high)
    signals = np.full(T, np.nan)
    beta_hist, r2_hist, vol_hist = [], [], []

    for i in range(N - 1, T):
        h_seg = high[i - N + 1: i + 1]
        l_seg = low[i - N + 1: i + 1]
        v_seg = volume[i - N + 1: i + 1] if volume is not None else None

        vol = None
        if variant in ['wls_right_dull', 'wls_dull', 'right_dull', 'dull']:
            ret = np.diff(h_seg) / (h_seg[:-1] + 1e-10) if len(h_seg) > 1 else np.array([0])
            vol = np.std(ret) if len(ret) > 0 else 0

        result = get_rsrs_signal(h_seg, l_seg, v_seg, variant, N, M,
                                 np.array(beta_hist) if beta_hist else None,
                                 np.array(r2_hist) if r2_hist else None,
                                 np.array(vol_hist) if vol_hist else None)
        signals[i] = result['signal']
        beta_hist.append(result['beta'])
        r2_hist.append(result['r2'])
        if vol is not None:
            vol_hist.append(vol)

    return signals


# ──────────────────────────────────────────────
# Strategy 1: Buy & Hold (equal weight)
# ──────────────────────────────────────────────
def backtest_buy_hold(etf_data, bm, dates):
    prices = {k: df.loc[dates, 'close'].values for k, df in etf_data.items()}
    n = len(etf_data)

    shares = {k: 1.0 / p[0] / n for k, p in prices.items()}

    nav = np.zeros(len(dates))
    for t in range(len(dates)):
        nav[t] = sum(shares[k] * prices[k][t] for k in etf_data)
    nav = nav / nav[0]

    bm_close = bm.loc[dates, 'close'].values
    bm_nav = bm_close / bm_close[0]
    return nav, bm_nav


# ──────────────────────────────────────────────
# Strategy 2: Risk Parity (equal vol contribution, 20-day rebalance)
# ──────────────────────────────────────────────
def backtest_risk_parity(etf_data, bm, dates, rebalance_days=20, lookback=60):
    T = len(dates)
    keys = list(etf_data.keys())
    n = len(keys)
    prices = {k: df.loc[dates, 'close'].values for k, df in etf_data.items()}

    nav = np.ones(T)
    shares = np.full(n, 1.0 / n / prices[keys[0]][0])

    for t in range(T):
        if t == 0 or (t > 0 and t % rebalance_days == 0):
            lb = min(t, lookback)
            if t == 0:
                lb = 1
            lookback_prices = np.array([prices[k][t - lb: t] for k in keys])
            rets = np.diff(lookback_prices) / (lookback_prices[:, :-1] + 1e-10)
            vols = np.std(rets, axis=1) + 1e-10
            inv_vol = 1.0 / vols
            w = inv_vol / inv_vol.sum()

            for i, k in enumerate(keys):
                shares[i] = w[i] / prices[k][t]

        nav[t] = sum(shares[i] * prices[keys[i]][t] for i in range(n))

    nav = nav / nav[0]
    bm_close = bm.loc[dates, 'close'].values
    bm_nav = bm_close / bm_close[0]
    return nav, bm_nav


# ──────────────────────────────────────────────
# Strategy 3: All-Weather Simplified + RSRS
# ──────────────────────────────────────────────
def backtest_all_weather(etf_data, bm, dates, variant='wls_right',
                         buy_threshold=0.7, sell_threshold=-0.7,
                         rebalance_days=20, N=18, M=200):
    T = len(dates)
    etf_classes = {k: v['class'] for k, v in ALL_WEATHER_ETF.items()}
    target_w = {k: v['target_w'] for k, v in ALL_WEATHER_ETF.items()}
    keys = list(etf_data.keys())
    n = len(keys)

    close_prices = {k: df.loc[dates, 'close'].values for k, df in etf_data.items()}
    high_prices  = {k: df.loc[dates, 'high'].values  for k, df in etf_data.items()}
    low_prices   = {k: df.loc[dates, 'low'].values   for k, df in etf_data.items()}
    volumes      = {k: df.loc[dates, 'volume'].values for k, df in etf_data.items()}

    # RSRS signals for equity ETFs
    rsrs_signals = {}
    for k in keys:
        if etf_classes[k] == 'equity':
            rsrs_signals[k] = calc_rsrs_series(
                high_prices[k], low_prices[k], volumes[k],
                variant=variant, N=N, M=M)

    nav = np.ones(T)
    bm_close = bm.loc[dates, 'close'].values
    bm_nav = bm_close / bm_close[0]

    shares = np.zeros(n)
    equity_rsrs_log = {}

    for t in range(T):
        if t == 0 or (t > 0 and t % rebalance_days == 0):
            equity_exposure = 1.0
            if len(rsrs_signals) > 0:
                eq_signals = []
                for k in keys:
                    if etf_classes[k] == 'equity' and k in rsrs_signals:
                        s = rsrs_signals[k]
                        if t < len(s) and not np.isnan(s[t]):
                            eq_signals.append(s[t])
                if eq_signals:
                    avg_s = np.mean(eq_signals)
                    equity_rsrs_log[dates[t]] = float(avg_s)
                    if avg_s < sell_threshold:
                        equity_exposure = 0.3
                    elif avg_s < 0:
                        equity_exposure = 0.6
                    elif avg_s > buy_threshold:
                        equity_exposure = 1.0
                    else:
                        equity_exposure = 1.0

            w = {}
            for k in keys:
                w[k] = target_w[k]
                if etf_classes[k] == 'equity':
                    w[k] *= equity_exposure

            tw = sum(w.values())
            for k in w:
                w[k] /= tw

            for i, k in enumerate(keys):
                shares[i] = w[k] / (close_prices[k][t] + 1e-10)

        nav[t] = sum(shares[i] * close_prices[keys[i]][t] for i in range(n))

    nav = nav / nav[0]
    return nav, bm_nav, equity_rsrs_log


# ──────────────────────────────────────────────
# Performance metrics
# ──────────────────────────────────────────────
def calc_performance(nav, bm_nav, name='Strategy'):
    T = len(nav)
    if T < 2:
        return {'error': 'Not enough data'}

    daily_ret = np.diff(nav) / (nav[:-1] + 1e-10)
    bm_ret = np.diff(bm_nav) / (bm_nav[:-1] + 1e-10)

    total_ret = nav[-1] / nav[0] - 1
    years = T / 245
    ann_ret = (1 + total_ret) ** (1 / years) - 1 if years > 0 else 0

    bm_total = bm_nav[-1] / bm_nav[0] - 1
    bm_ann = (1 + bm_total) ** (1 / years) - 1 if years > 0 else 0

    ann_vol = np.std(daily_ret) * np.sqrt(245)
    bm_vol = np.std(bm_ret) * np.sqrt(245)

    rf = 0.02
    sharpe = (ann_ret - rf) / ann_vol if ann_vol > 0 else 0
    bm_sharpe = (bm_ann - rf) / bm_vol if bm_vol > 0 else 0

    cummax = np.maximum.accumulate(nav)
    drawdown = (cummax - nav) / cummax
    max_dd = np.max(drawdown) * 100

    bm_cummax = np.maximum.accumulate(bm_nav)
    bm_dd = (bm_cummax - bm_nav) / bm_cummax
    bm_max_dd = np.max(bm_dd) * 100

    calmar = ann_ret / (max_dd / 100 + 1e-10) if max_dd > 0 else 0
    win_rate = np.sum(daily_ret > 0) / len(daily_ret) * 100
    excess_ret = total_ret - bm_total

    return {
        '年化收益率': round(ann_ret * 100, 2),
        '累计收益': round(total_ret * 100, 2),
        '年化波动率': round(ann_vol * 100, 2),
        'Sharpe': round(sharpe, 3),
        '最大回撤': round(max_dd, 2),
        'Calmar': round(calmar, 3),
        '日胜率': round(win_rate, 2),
        '超额收益': round(excess_ret * 100, 2),
        '基准年化': round(bm_ann * 100, 2),
        '基准Sharpe': round(bm_sharpe, 3),
        '基准最大回撤': round(bm_max_dd, 2),
    }


# ──────────────────────────────────────────────
# Main
# ──────────────────────────────────────────────
def main():
    print("\n" + "=" * 60)
    print("  All-Weather + RSRS Timing — Backtrader Local Backtest")
    print("=" * 60)

    etf_data, bm = load_all_data()
    if len(etf_data) < 3:
        print("❌ Not enough ETFs, need at least 3")
        return

    dates = calc_common_dates(etf_data, bm)
    if len(dates) < 100:
        print("❌ Common trading days < 100")
        return

    results = {}

    print("\n" + "-" * 60)
    print("Strategy 1: Buy & Hold (equal weight)")
    print("-" * 60)
    bh_nav, bm_nav = backtest_buy_hold(etf_data, bm, dates)
    bh_perf = calc_performance(bh_nav, bm_nav, 'BuyHold')
    for k, v in bh_perf.items():
        print(f"  {k}: {v}")
    results['买入持有'] = bh_perf
    pd.DataFrame({'date': dates, 'nav': bh_nav, 'bm_nav': bm_nav}).to_csv(
        os.path.join(LOG_DIR, 'bt_buy_hold_nav.csv'), index=False)

    print("\n" + "-" * 60)
    print("Strategy 2: Risk Parity (equal vol, 20d rebalance)")
    print("-" * 60)
    rp_nav, rp_bm = backtest_risk_parity(etf_data, bm, dates)
    rp_perf = calc_performance(rp_nav, rp_bm, 'RiskParity')
    for k, v in rp_perf.items():
        print(f"  {k}: {v}")
    results['风险平价'] = rp_perf
    pd.DataFrame({'date': dates, 'nav': rp_nav, 'bm_nav': rp_bm}).to_csv(
        os.path.join(LOG_DIR, 'bt_risk_parity_nav.csv'), index=False)

    print("\n" + "-" * 60)
    print("Strategy 3: All-Weather + RSRS timing")
    print("-" * 60)
    for variant in ['wls_right', 'dull', 'wls_right_dull', 'standard']:
        aw_nav, aw_bm, aw_sig = backtest_all_weather(
            etf_data, bm, dates, variant=variant,
            buy_threshold=0.85, sell_threshold=-0.85)
        aw_perf = calc_performance(aw_nav, aw_bm, f'AW_{variant}')
        for k, v in aw_perf.items():
            print(f"  {variant} - {k}: {v}")
        results[f'全天候_{variant}'] = aw_perf

        label = f'bt_all_weather_{variant}_nav.csv'
        df_out = pd.DataFrame({'date': dates, 'nav': aw_nav, 'bm_nav': aw_bm})
        if aw_sig:
            sig_df = pd.DataFrame(list(aw_sig.items()), columns=['date', 'rsrs_signal'])
            sig_df['date'] = pd.to_datetime(sig_df['date'])
            df_out = df_out.merge(sig_df, on='date', how='left')
        df_out.to_csv(os.path.join(LOG_DIR, label), index=False)

    result_path = os.path.join(RESULT_DIR, 'bt_all_weather_rsrs_results.json')
    with open(result_path, 'w', encoding='utf-8') as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(f"\n✅ Results saved to: {result_path}")

    print("\n" + "=" * 60)
    print("  Performance Comparison Summary")
    print("=" * 60)
    rows = []
    for name, perf in results.items():
        rows.append({
            'Strategy': name,
            'AnnRet%': perf.get('年化收益率', ''),
            'Sharpe':  perf.get('Sharpe', ''),
            'MaxDD%':  perf.get('最大回撤', ''),
            'Excess%': perf.get('超额收益', ''),
            'WinRate%':perf.get('日胜率', ''),
            'Calmar':  perf.get('Calmar', ''),
        })
    df_summary = pd.DataFrame(rows)
    print(df_summary.to_string(index=False))

    return results


if __name__ == '__main__':
    main()
