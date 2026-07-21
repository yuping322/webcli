#!/usr/bin/env python3
"""
OOS验证统一脚本 — 支持RSRS/CGO/ETF动量三种Alpha的80/20训练测试分割
==================================================================
用法:
    python3 scripts/oos_all_verification.py --rsrs --cgo --etf
    python3 scripts/oos_all_verification.py --rsrs --etf 510050  (指定单个ETF)
"""
import sys, os, json, warnings, argparse
import pandas as pd
import numpy as np
from datetime import datetime

warnings.filterwarnings('ignore')
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))

DATA_CACHE = os.path.join(os.path.dirname(__file__), '..', 'data_cache')
RESULT_DIR = os.path.join(os.path.dirname(__file__), '..', 'results')
os.makedirs(RESULT_DIR, exist_ok=True)

ALL_ETFS = {
    '511260_10y_bond':   '国债ETF', '518880_gold': '黄金ETF',
    '512660_mil':        '军工ETF', '159865_meat': '肉类ETF',
    '159928_consumption':'消费ETF', '588000_kcb50': '科创50',
    '510300_hs300':      '沪深300', '513100_nasdaq': '纳指ETF',
    '511880_money':      '货币ETF', '510050_sse50': '上证50',
    '159915_chipnext':   '创业板',
}

def load_etf(key):
    fpath = os.path.join(DATA_CACHE, f'{key}.parquet')
    if not os.path.exists(fpath): return None
    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]
    m = {'日期':'date','开盘':'open','收盘':'close','最高':'high','最低':'low',
         '成交量':'volume','成交额':'amount','换手率':'turnover'}
    df.rename(columns={k:v for k,v in m.items() if k in df.columns}, inplace=True)
    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True); df.set_index('date', inplace=True)
    return df

def bt_stats(close, signal, cost_pct=0.0005):
    daily_ret = np.zeros(len(close))
    pos = 0; trades = 0
    for t in range(1, len(close)):
        if signal[t] != pos:
            trades += 1; cost = abs(signal[t] - pos) * cost_pct
        else: cost = 0
        daily_ret[t] = pos * (close[t]/close[t-1] - 1) - cost
        pos = signal[t]
    if np.std(daily_ret) < 1e-10:
        return {'ann_ret': 0, 'sharpe': 0, 'max_dd': 0, 'n_trades': trades}
    ann = np.mean(daily_ret) * 252
    vol = np.std(daily_ret) * np.sqrt(252)
    sharpe = ann/vol if vol > 0 else 0
    cum = np.cumprod(1 + daily_ret)
    mdd = np.min(cum/np.maximum.accumulate(cum) - 1)
    return {'ann_ret': ann, 'sharpe': sharpe, 'max_dd': mdd, 'n_trades': trades}

def calc_oos_metrics(train_p, test_p):
    decay = test_p['sharpe']/train_p['sharpe'] - 1 if train_p['sharpe'] > 0 else -1
    return {'Decay': round(decay*100, 1), 
            'TrainS': round(train_p['sharpe'], 3), 'TestS': round(test_p['sharpe'], 3),
            'TrainR': round(train_p['ann_ret']*100, 1), 'TestR': round(test_p['ann_ret']*100, 1),
            'TrainMDD': round(train_p['max_dd']*100, 1), 'TestMDD': round(test_p['max_dd']*100, 1),
            'NTrades': train_p['n_trades'] + test_p['n_trades']}

# ============================================================
# RSRS
# ============================================================
def calc_rsrs(high, low, N=18):
    slope_arr = np.full(len(high), np.nan)
    r2_arr = np.full(len(high), np.nan)
    for i in range(N-1, len(high)):
        x = low[i-N+1:i+1]; y = high[i-N+1:i+1]
        if np.std(x) < 1e-10: continue
        slope, intercept = np.polyfit(x, y, 1)
        y_pred = slope * x + intercept
        ss_res = np.sum((y - y_pred)**2); ss_tot = np.sum((y - np.mean(y))**2)
        r2 = 1 - ss_res/ss_tot if ss_tot > 0 else 0
        slope_arr[i] = slope; r2_arr[i] = r2
    return slope_arr, r2_arr

def run_rsrs_oos(name, df):
    N, M = 18, 600
    close = df['close'].values; high = df['high'].values; low = df['low'].values
    T = len(close); split = int(T * 0.8)
    slope, r2 = calc_rsrs(high, low, N)
    results = []
    for thresh in [0.7, 1.0]:
        sig = np.zeros(T)
        for i in range(M+N, T):
            valid = slope[i-M:i]
            if np.std(valid) < 1e-10: continue
            z = (slope[i] - np.mean(valid)) / np.std(valid)
            rsrs = z * r2[i]
            sig[i] = 1 if rsrs > thresh else (-1 if rsrs < -thresh else sig[i-1])
        train_p = bt_stats(close[:split], sig[:split])
        test_p = bt_stats(close[split:], sig[split:])
        m = calc_oos_metrics(train_p, test_p)
        results.append({'ETF': name, 'Variant': 'standard', 'Thresh': thresh} | m)
    return results

# ============================================================
# CGO
# ============================================================
def calc_cgo(close, amount, volume, turnover, window=100):
    cgo = np.full(len(close), np.nan)
    for i in range(window, len(close)):
        vwap = amount[i-window:i] / (volume[i-window:i] + 1e-10)
        tvr = turnover[i-window:i] / 100.0
        w = np.ones(window); cp = 1.0
        for j in range(window-1, -1, -1):
            w[j] = tvr[j] * cp; cp *= (1 - tvr[j])
        w = w / (w.sum() + 1e-10)
        cgo[i] = close[i] / np.sum(vwap * w) - 1
    return cgo

def run_cgo_oos(name, df, windows=[100], thresholds=[0.0, 0.05]):
    close = df['close'].values; vol = df['volume'].values
    money = close * vol
    tr = df['turnover'].values if 'turnover' in df.columns else np.clip(vol/np.mean(vol)*0.02, 0.001, 0.1)
    T = len(close); split = int(T * 0.8)
    results = []
    for win in windows:
        cgo = calc_cgo(close, money, vol, tr, window=win)
        for thresh in thresholds:
            sig = np.where(cgo > thresh, 1, np.where(cgo < -thresh, -1, 0))
            train_p = bt_stats(close[:split], sig[:split])
            test_p = bt_stats(close[split:], sig[split:])
            m = calc_oos_metrics(train_p, test_p)
            results.append({'ETF': name, 'Window': win, 'Thresh': thresh} | m)
    return results

# ============================================================
# ETF动量轮动
# ============================================================
def run_momentum_oos(name, df, mom_days=[20]):
    close = df['close'].values
    T = len(close); split = int(T * 0.8)
    results = []
    for md in mom_days:
        sig = np.zeros(T)
        for i in range(md, T):
            ret = close[i] / close[i-md] - 1
            sig[i] = 1 if ret > 0 else (-1 if ret < 0 else sig[i-1])
        train_p = bt_stats(close[:split], sig[:split])
        test_p = bt_stats(close[split:], sig[split:])
        m = calc_oos_metrics(train_p, test_p)
        results.append({'ETF': name, 'MomentumDays': md} | m)
    return results

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--rsrs', action='store_true', help='Run RSRS OOS')
    parser.add_argument('--cgo', action='store_true', help='Run CGO OOS')
    parser.add_argument('--momentum', action='store_true', help='Run Momentum OOS')
    parser.add_argument('--etf', type=str, default='', help='Single ETF filter')
    parser.add_argument('--cost', type=float, default=0.0005, help='双向交易成本')
    parser.add_argument('--train-ratio', type=float, default=0.8)
    args = parser.parse_args()

    if not (args.rsrs or args.cgo or args.momentum):
        args.rsrs = args.cgo = args.momentum = True

    etf_keys = list(ALL_ETFS.keys())
    if args.etf:
        etf_keys = [k for k in etf_keys if args.etf in k]
    
    print(f"OOS验证 | 训练={args.train_ratio*100:.0f}% 测试={(1-args.train_ratio)*100:.0f}% | 成本={args.cost*10000:.0f}bp双向")
    print(f"ETFs: {', '.join(ALL_ETFS.get(k,k) for k in etf_keys)}")
    
    all_results = {}
    
    if args.rsrs:
        print(f"\n{'='*60}")
        print("RSRS OOS (standard变体, N=18, M=600)")
        print(f"{'='*60}")
        rsrs_res = []
        for key in etf_keys:
            df = load_etf(key)
            if df is None or len(df) < 2000:
                print(f"  跳过 {ALL_ETFS.get(key,key)}: 数据不足({len(df) if df is not None else 0})")
                continue
            res = run_rsrs_oos(ALL_ETFS[key], df)
            rsrs_res.extend(res)
            for r in res:
                print(f"  {r['ETF']:10s} thresh={r['Thresh']} | train S={r['TrainS']:.3f} test S={r['TestS']:.3f} decay={r['Decay']:+.1f}%")
        with open(os.path.join(RESULT_DIR, 'rsrs_oos_results.json'), 'w') as f:
            json.dump(rsrs_res, f, indent=2, ensure_ascii=False)
        all_results['rsrs'] = rsrs_res
        train_sharpes = [r['TrainS'] for r in rsrs_res]
        test_sharpes = [r['TestS'] for r in rsrs_res]
        decays = [r['Decay'] for r in rsrs_res]
        print(f"  → {len(rsrs_res)}条 | 训练S均值={np.mean(train_sharpes):.3f} 测试S均值={np.mean(test_sharpes):.3f} | 可接受衰减(<30%): {sum(1 for d in decays if d > -30)}/{len(decays)}")
    
    if args.cgo:
        print(f"\n{'='*60}")
        print("CGO OOS (window=100)")
        print(f"{'='*60}")
        cgo_res = []
        for key in etf_keys:
            df = load_etf(key)
            if df is None or len(df) < 500:
                print(f"  跳过 {ALL_ETFS.get(key,key)}: 数据不足")
                continue
            res = run_cgo_oos(ALL_ETFS[key], df, windows=[100], thresholds=[0.0, 0.05])
            cgo_res.extend(res)
            for r in res:
                print(f"  {r['ETF']:10s} thresh={r['Thresh']} | train S={r['TrainS']:.3f} test S={r['TestS']:.3f} decay={r['Decay']:+.1f}%")
        with open(os.path.join(RESULT_DIR, 'cgo_oos_results.json'), 'w') as f:
            json.dump(cgo_res, f, indent=2, ensure_ascii=False)
        all_results['cgo'] = cgo_res
        train_sharpes_c = [r['TrainS'] for r in cgo_res]
        test_sharpes_c = [r['TestS'] for r in cgo_res]
        decays_c = [r['Decay'] for r in cgo_res]
        print(f"  → {len(cgo_res)}条 | 训练S均值={np.mean(train_sharpes_c):.3f} 测试S均值={np.mean(test_sharpes_c):.3f} | 可接受衰减(<30%): {sum(1 for d in decays_c if d > -30)}/{len(decays_c)}")
    
    if args.momentum:
        print(f"\n{'='*60}")
        print("动量轮动 OOS (20日动量)")
        print(f"{'='*60}")
        mom_res = []
        for key in etf_keys:
            df = load_etf(key)
            if df is None or len(df) < 500:
                continue
            res = run_momentum_oos(ALL_ETFS[key], df, mom_days=[20])
            mom_res.extend(res)
            for r in res:
                print(f"  {r['ETF']:10s} | train S={r['TrainS']:.3f} test S={r['TestS']:.3f} decay={r['Decay']:+.1f}%")
        with open(os.path.join(RESULT_DIR, 'momentum_oos_results.json'), 'w') as f:
            json.dump(mom_res, f, indent=2, ensure_ascii=False)
        all_results['momentum'] = mom_res
    
    # Summary
    print(f"\n{'='*60}")
    print("总结")
    print(f"{'='*60}")
    for key in all_results:
        r = all_results[key]
        if not r: continue
        ts = [x['TrainS'] for x in r]
        tes = [x['TestS'] for x in r]
        dc = [x['Decay'] for x in r]
        ok = sum(1 for d in dc if d > -30)
        print(f"  {key:12s} | n={len(r):3d} | 训练S={np.mean(ts):.3f}±{np.std(ts):.3f} | 测试S={np.mean(tes):.3f}±{np.std(tes):.3f} | OK={ok}/{len(r)}")
    
    print(f"\n完成: {datetime.now().strftime('%H:%M:%S')}")
