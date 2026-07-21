#!/usr/bin/env python3
"""
ETF情绪指标适配器 — 基于 parquet 数据的市场情绪合成
===================================================
从 market_sentiment_indicators.py (690行, 8维度) 适配至本地11只ETF

实现的ETF层级情绪指标:
  1. RSRS_Breadth — RSRS做多信号 ETF占比 (替代市场宽度)
  2. Momentum_Dispersion — 动量离散度 (替代拥挤率)
  3. ETF_HighRatio — 接近新高ETF占比 (替代创新高比例)
  4. Volatility_Regime — 波动率百分位 (替代C-VIX)
  5. CGO_Dispersion — CGO因子离散度 (替代GSISI)
  6. Composite — 上述5个等权合成

依赖: data_cache/ 下的11个parquet文件, rsrs_timing.py, local_cgo_backtest.py
"""

import os, sys, json, warnings
import pandas as pd
import numpy as np
warnings.filterwarnings('ignore')

DATA_CACHE = os.path.join(os.path.dirname(__file__), '..', 'data_cache')
RESULT_DIR = os.path.join(os.path.dirname(__file__), '..', 'results')
sys.path.insert(0, os.path.dirname(__file__))
os.makedirs(RESULT_DIR, exist_ok=True)

from rsrs_timing import get_rsrs_signal

ALL_ETFS = {
    '511260_10y_bond': '国债ETF', '518880_gold': '黄金ETF',
    '512660_mil': '军工ETF', '159865_meat': '肉类ETF',
    '159928_consumption': '消费ETF', '588000_kcb50': '科创50',
    '510300_hs300': '沪深300', '513100_nasdaq': '纳指ETF',
    '511880_money': '货币ETF', '510050_sse50': '上证50',
    '159915_chipnext': '创业板',
}

def load(symbol_key):
    fpath = os.path.join(DATA_CACHE, f'{symbol_key}.parquet')
    if not os.path.exists(fpath): return None
    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]
    m = {'日期':'date','开盘':'open','收盘':'close','最高':'high','最低':'low',
         '成交量':'volume','成交额':'amount','换手率':'turnover'}
    df.rename(columns={k:v for k,v in m.items() if k in df.columns}, inplace=True)
    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True); df.set_index('date', inplace=True)
    return df

def common_dates(all_data):
    """找到所有ETF的共同日期范围"""
    start = max(d.index.min() for d in all_data.values() if d is not None)
    end = min(d.index.max() for d in all_data.values() if d is not None)
    return start, end

def compute_sentiment_indicators():
    """计算所有ETF情绪指标"""
    etf_data = {}
    for k in ALL_ETFS:
        d = load(k)
        if d is not None:
            etf_data[k] = d

    start, end = common_dates(etf_data)
    dates = pd.date_range(start, end, freq='B')
    date_set = set(dates.strftime('%Y-%m-%d'))

    rsrs_breadth = {}   # RSRS做多信号占比
    mom_disp = {}       # 动量离散度
    high_ratio = {}     # 新高占比
    vol_regime = {}     # 波动率百分位
    cgo_disp = {}       # CGO离散度

    for dt in dates:
        ds = dt.strftime('%Y-%m-%d')
        rsrs_sigs = []
        rets = []
        highs = []
        vols = []
        cgos = []

        for k, d in etf_data.items():
            try:
                idx = d.index.get_loc(dt)
            except (KeyError, TypeError):
                continue

            # 1. RSRS信号 (需要N=18天数据)
            if idx >= 18:
                h = d['high'].iloc[idx-17:idx+1].values
                l = d['low'].iloc[idx-17:idx+1].values
                v = d['volume'].iloc[idx-17:idx+1].values if 'volume' in d.columns else None
                sig = get_rsrs_signal(h, l, v, variant='wls_right', N=18, M=200)
                rsrs_sigs.append(1 if sig.get('signal', 0) > 0.7 else 0)

            # 2. 动量 (60天)
            if idx >= 60:
                r = d['close'].iloc[idx] / d['close'].iloc[idx-60] - 1
                rets.append(r)

            # 3. 接近新高 (60天窗口)
            if idx >= 60:
                window = d['close'].iloc[idx-59:idx+1]
                ratio = d['close'].iloc[idx] / window.max()
                highs.append(1 if ratio > 0.95 else 0)

            # 4. 波动率 (20天)
            if idx >= 20:
                rets20 = d['close'].iloc[idx-19:idx+1].pct_change().dropna()
                vols.append(rets20.std() * (245**0.5) if len(rets20) > 5 else 0)

            # 5. CGO (需要100天数据+turnover)
            if idx >= 100 and 'turnover' in d.columns and 'amount' in d.columns:
                c = d['close'].iloc[idx-99:idx+1].values
                a = d['amount'].iloc[idx-99:idx+1].values
                v_ = d['volume'].iloc[idx-99:idx+1].values
                t = d['turnover'].iloc[idx-99:idx+1].values
                vwap = a / (v_ + 1e-10)
                t_ = t / 100.0
                w = np.ones(100)
                cp = 1.0
                for j in range(99, -1, -1):
                    w[j] = t_[j] * cp
                    cp *= (1 - t_[j])
                w = w / (w.sum() + 1e-10)
                cost = np.sum(vwap * w)
                cgo = c[-1] / cost - 1
                cgos.append(cgo)

        # Aggregate
        N_rsrs = len(rsrs_sigs)
        if N_rsrs > 0:
            rsrs_breadth[ds] = sum(rsrs_sigs) / N_rsrs

        N_mom = len(rets)
        if N_mom >= 3:
            mom_disp[ds] = np.std(rets)  # 离散度 = 动量标准差

        N_high = len(highs)
        if N_high > 0:
            high_ratio[ds] = sum(highs) / N_high

        N_vol = len(vols)
        if N_vol >= 3:
            vol_regime[ds] = np.mean(vols)

        N_cgo = len(cgos)
        if N_cgo >= 3:
            cgo_disp[ds] = np.std(cgos)

    # Build DataFrame
    df = pd.DataFrame({
        'rsrs_breadth': pd.Series(rsrs_breadth),
        'mom_dispersion': pd.Series(mom_disp),
        'high_ratio': pd.Series(high_ratio),
        'vol_regime': pd.Series(vol_regime),
        'cgo_dispersion': pd.Series(cgo_disp),
    })
    df.index = pd.to_datetime(df.index)
    df.sort_index(inplace=True)

    # Normalize to z-score for composite
    numeric_cols = ['rsrs_breadth', 'mom_dispersion', 'high_ratio', 'vol_regime', 'cgo_dispersion']
    z = (df[numeric_cols] - df[numeric_cols].mean()) / df[numeric_cols].std()
    df['composite'] = z.mean(axis=1)

    # Simple timing signal: composite > +0.5 = bullish, < -0.5 = bearish
    df['signal'] = 0
    df.loc[df['composite'] > 0.5, 'signal'] = 1
    df.loc[df['composite'] < -0.5, 'signal'] = -1

    return df, etf_data


def backtest_hs300(sentiment_df, etf_data, start_date=None):
    """用HS300做简单择时回测"""
    hs300 = etf_data.get('510300_hs300')
    if hs300 is None:
        print("  ❌ No HS300 data for backtest")
        return None

    # Align dates
    df = sentiment_df.join(hs300['close'], how='inner')
    if start_date:
        df = df[df.index >= start_date]

    ret = df['close'].pct_change()
    df['ret'] = ret
    df['strat_ret'] = df['signal'].shift(1) * ret

    valid = df.dropna(subset=['strat_ret', 'ret'])
    if len(valid) < 30:
        return None

    nav = (1 + valid['strat_ret']).cumprod()
    bh_nav = (1 + valid['ret']).cumprod()

    def perf(s):
        tr = float((1 + s).prod() - 1)
        y = len(s) / 245
        ar = float((1 + tr) ** (1 / y) - 1) if y > 0 else 0
        sd = float(s.std() * (245 ** 0.5))
        sh = float((ar - 0.02) / sd) if sd > 0 else 0
        cum = (1 + s).cumprod()
        mdd = float(((cum.cummax() - cum) / cum.cummax()).max() * 100)
        wr = float((s > 0).mean() * 100)
        return {'AnnRet%': round(ar * 100, 2), 'Sharpe': round(sh, 3),
                'MaxDD%': round(mdd, 2), 'WinRate%': round(wr, 1)}

    return {
        'strategy': perf(valid['strat_ret']),
        'buy_hold': perf(valid['ret']),
        'excess_pct': round(float((nav.iloc[-1] / bh_nav.iloc[-1] - 1) * 100), 2),
        'signal_mean': round(float(df['signal'].mean()), 3),
        'long_pct': round(float((df['signal'] > 0).mean() * 100), 1),
        'flat_pct': round(float((df['signal'] == 0).mean() * 100), 1),
        'short_pct': round(float((df['signal'] < 0).mean() * 100), 1),
        'n_days': len(valid),
    }


def main():
    print("=" * 60)
    print("ETF Sentiment Adapter — 基于11只ETF的情绪合成")
    print("=" * 60)

    # 1. Compute sentiment
    print("  Computing sentiment indicators...")
    sentiment_df, etf_data = compute_sentiment_indicators()
    print(f"  Sentiment data: {len(sentiment_df)}d, {sentiment_df.index[0].date()}~{sentiment_df.index[-1].date()}")
    print(f"  Signal distribution: long {sentiment_df['signal'].value_counts().get(1,0)}d, "
          f"flat {sentiment_df['signal'].value_counts().get(0,0)}d, "
          f"short {sentiment_df['signal'].value_counts().get(-1,0)}d")

    # 2. Backtest on HS300
    print("\n  Backtesting on HS300...")
    bt_result = backtest_hs300(sentiment_df, etf_data)
    if bt_result:
        print(f"  === HS300择时回测 ===")
        print(f"  买入持有:    年化 {bt_result['buy_hold']['AnnRet%']}% | "
              f"Sharpe {bt_result['buy_hold']['Sharpe']} | MaxDD {bt_result['buy_hold']['MaxDD%']}%")
        print(f"  情绪择时:    年化 {bt_result['strategy']['AnnRet%']}% | "
              f"Sharpe {bt_result['strategy']['Sharpe']} | MaxDD {bt_result['strategy']['MaxDD%']}%")
        print(f"  超额收益:     {bt_result['excess_pct']}%")
        print(f"  Signal分布:  {bt_result['long_pct']}%做多 | {bt_result['flat_pct']}%空仓 | {bt_result['short_pct']}%做空")

    # 3. Save
    result = {
        'method': 'etf_sentiment_adapter_v1',
        'period': f"{sentiment_df.index[0].date()}~{sentiment_df.index[-1].date()}",
        'n_etfs': len([k for k in ALL_ETFS if load(k) is not None]),
        'mean_rsrs_breadth': round(float(sentiment_df['rsrs_breadth'].mean()), 3),
        'mean_mom_dispersion': round(float(sentiment_df['mom_dispersion'].mean()), 4),
        'mean_high_ratio': round(float(sentiment_df['high_ratio'].mean()), 3),
        'mean_vol_regime': round(float(sentiment_df['vol_regime'].mean()), 2),
        'mean_cgo_dispersion': round(float(sentiment_df['cgo_dispersion'].mean()), 3),
        'composite_mean': round(float(sentiment_df['composite'].mean()), 3),
        'hs300_backtest': bt_result,
    }

    with open(os.path.join(RESULT_DIR, 'etf_sentiment_results.json'), 'w') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(f"\n✅ Results saved to results/etf_sentiment_results.json")

    # Save daily signal CSV
    csv_path = os.path.join(RESULT_DIR, 'etf_sentiment_signals.csv')
    sentiment_df.to_csv(csv_path)
    print(f"✅ Signals saved to results/etf_sentiment_signals.csv")


if __name__ == '__main__':
    main()
