#!/usr/bin/env python3
"""
CGO因子 (Capital Gain Overhang) 本地回测 — 使用parquet数据(含换手率)
====================================================================
基于 #37 CGO因子.ipynb 原文算法, 适配本地parquet数据

CGO逻辑:
  cost = Σ(vwap_i × weight_i) over 100d
  weight_i = turnover_i/100 × Π(1 - turnover_{i+1}/100)
  CGO = close / cost - 1
  
  正CGO = 盈利筹码多 → 卖出压力大 → 预期负收益
  负CGO = 套牢筹码多 → 卖出压力小 → 预期正收益
"""
import os, sys, json, warnings
import pandas as pd
import numpy as np
warnings.filterwarnings('ignore')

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

def load_full(symbol_key):
    """加载parquet数据, 包含换手率"""
    fpath = os.path.join(DATA_CACHE, f'{symbol_key}.parquet')
    if not os.path.exists(fpath): return None
    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]
    m = {'日期':'date','开盘':'open','收盘':'close','最高':'high','最低':'low',
         '成交量':'volume','成交额':'amount','换手率':'turnover'}
    df.rename(columns={k:v for k,v in m.items() if k in df.columns}, inplace=True)
    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True); df.set_index('date', inplace=True)
    cols = [c for c in ['open','high','low','close','volume','amount','turnover'] if c in df.columns]
    return df[cols]

def calc_cgo(close, amount, volume, turnover, window=100):
    """
    计算CGO因子:
    1. vwap = amount / volume (每日成交均价)
    2. weight_i = turnover_i × Π(1 - turnover_{i+1:})
    3. cost = Σ(vwap_i × weight_i)
    4. cgo = close / cost - 1
    """
    T = len(close)
    cgo = np.full(T, np.nan)
    
    for i in range(window, T):
        vwap = amount[i-window:i] / (volume[i-window:i] + 1e-10)
        tvr = turnover[i-window:i] / 100.0  # 换手率转为小数
        
        # 权重计算: w_i = turnover_i × Π(1 - turnover_{i+1:})
        # 从后向前递推
        weights = np.ones(window)
        cum_prod = 1.0
        for j in range(window-1, -1, -1):
            weights[j] = tvr[j] * cum_prod
            cum_prod *= (1 - tvr[j])
        
        weights = weights / (weights.sum() + 1e-10)
        cost = np.sum(vwap * weights)
        cgo[i] = close[i] / cost - 1
    
    return cgo

def bt_cgo(cgo, close, thresh=0.05):
    """CGO因子回测: CGO < -thresh → 做多, CGO > thresh → 做空"""
    T = len(cgo); pos = np.zeros(T)
    for t in range(1, T):
        if not np.isnan(cgo[t]):
            if cgo[t] < -thresh: pos[t] = 1.0     # 套牢盘多 → 买
            elif cgo[t] > thresh: pos[t] = -1.0    # 盈利盘多 → 卖/空
            else: pos[t] = pos[t-1]
        else:
            pos[t] = pos[t-1]
    
    rets = np.diff(close) / close[:-1]
    strat = pos[1:] * rets  # 对齐
    total = np.prod(1 + strat) - 1
    bh = close[-1] / close[0] - 1
    excess = total - bh
    
    # 绩效
    valid_idx = ~np.isnan(strat) & (strat != 0)
    if valid_idx.sum() > 20:
        sharpe = np.mean(strat[valid_idx]) / (np.std(strat[valid_idx]) + 1e-10) * np.sqrt(245)
    else:
        sharpe = 0.0
    
    return total, bh, excess, sharpe, pos

def main():
    print("="*60)
    print("CGO Factor Local Backtest (parquet + 换手率)")
    print("="*60)
    
    results = []
    for k, name in ALL_ETFS.items():
        df = load_full(k)
        if df is None or 'turnover' not in df.columns or len(df) < 300:
            continue
        
        close = df['close'].values
        amount = df['amount'].values
        volume = df['volume'].values
        turnover = df['turnover'].values
        
        cgo = calc_cgo(close, amount, volume, turnover, window=100)
        valid = cgo[~np.isnan(cgo)]
        
        if len(valid) < 50:
            continue
        
        # Test multiple thresholds
        for thresh in [0.02, 0.05, 0.10]:
            ret, bh, excess, sharpe, pos = bt_cgo(cgo, close, thresh)
            n_long = int(np.sum(pos == 1))
            n_short = int(np.sum(pos == -1))
            
            results.append({
                'ETF': k, 'Name': name, 'Thresh': thresh,
                'CGO_Ret': round(ret*100, 2),
                'BH_Ret': round(bh*100, 2),
                'Excess': round(excess*100, 2),
                'Sharpe': round(sharpe, 3),
                'N': len(valid),
                'CGO_Mean': round(float(np.mean(valid)), 4),
                'CGO_Std': round(float(np.std(valid)), 4),
                'LongDays': n_long,
                'ShortDays': n_short,
                'SigPct': round(n_long/len(pos)*100, 1),
            })
    
    df_r = pd.DataFrame(results)
    if len(df_r) == 0:
        print("No results — check parquet data for turnover column")
        return
    
    # Top by excess return
    top = df_r.sort_values('Excess', ascending=False).head(10)
    print(f"\nTop 10 CGO by Excess Return:")
    print(f"{'ETF':15s} {'Thresh':>7s} {'CGO%':>8s} {'BH%':>8s} {'Excess%':>8s} {'Sharpe':>8s} {'Long':>5s} {'Short':>5s}")
    print("-"*74)
    for _, r in top.iterrows():
        print(f"{r['Name']:15s} {r['Thresh']:>7.2f} {r['CGO_Ret']:>8.2f} {r['BH_Ret']:>8.2f} {r['Excess']:>8.2f} {r['Sharpe']:>8.3f} {r['LongDays']:>5d} {r['ShortDays']:>5d}")
    
    # Summary
    print(f"\n=== CGO Summary ===")
    for etf in df_r['ETF'].unique():
        subset = df_r[df_r['ETF'] == etf]
        best = subset.sort_values('Excess', ascending=False).iloc[0]
        print(f"  {best['Name']:15s}: best_excess={best['Excess']:>+7.2f}% sh={best['Sharpe']:.3f} thresh={best['Thresh']}")
    
    # Save
    df_r.to_csv(os.path.join(RESULT_DIR, 'cgo_factor_results.csv'), index=False)
    with open(os.path.join(RESULT_DIR, 'cgo_factor_results.json'), 'w') as f:
        json.dump({'cgo_tests': len(df_r), 'results': df_r.to_dict('records')}, 
                  f, ensure_ascii=False, indent=2, default=str)
    print(f"\n✅ CGO results saved to results/cgo_factor_results.csv/json ({len(df_r)} tests)")

if __name__ == '__main__':
    main()
