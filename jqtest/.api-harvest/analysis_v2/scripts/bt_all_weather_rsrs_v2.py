#!/usr/bin/env python3
"""
All-Weather + RSRS Timing — Local Backtest
Comprehensive comparison of 6 strategies + benchmark
"""
import os, sys, json, warnings
import pandas as pd
import numpy as np
from scipy import stats as scipy_stats
warnings.filterwarnings('ignore')

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_CACHE = os.path.join(BASE, '..', 'data_cache')
RESULT_DIR = os.path.join(BASE, '..', 'results')
os.makedirs(RESULT_DIR, exist_ok=True)

ALL_WEATHER_ETF = {
    '511260_10y_bond':   {'name': '国债ETF(10年)', 'class': 'bond',   'target_w': 0.40},
    '518880_gold':       {'name': '黄金ETF',       'class': 'gold',   'target_w': 0.075},
    '512660_mil':        {'name': '军工ETF',       'class': 'equity', 'target_w': 0.30},
    '159865_meat':       {'name': '肉类ETF',       'class': 'comm',   'target_w': 0.075},
}

def load_etf(symbol_key):
    fpath = os.path.join(DATA_CACHE, f'{symbol_key}.parquet')
    if not os.path.exists(fpath): return None
    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]
    m = {'日期':'date','开盘':'open','收盘':'close','最高':'high','最低':'low','成交量':'volume','成交额':'amount'}
    df.rename(columns={k:v for k,v in m.items() if k in df.columns}, inplace=True)
    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True)
    df.set_index('date', inplace=True)
    return df[['open','high','low','close','volume']]

def load_data():
    print("="*60)
    print("Loading data...")
    etf_data = {}
    for k,meta in ALL_WEATHER_ETF.items():
        d = load_etf(k)
        if d is not None: etf_data[k]=d; print(f"  ✅ {k} ({meta['name']}): {d.index[0].date()}~{d.index[-1].date()} {len(d)}d")
    bm = pd.read_parquet(os.path.join(DATA_CACHE, 'csi500.parquet'))
    bm['date']=pd.to_datetime(bm['date']); bm.set_index('date',inplace=True)
    bm=bm[['close']].sort_index(); bm.columns=['close']
    print(f"  ✅ CSI500: {bm.index[0].date()}~{bm.index[-1].date()} {len(bm)}d")
    return etf_data, bm

def common_dates(etf_data, bm):
    s = max(d.index.min() for d in etf_data.values())
    e = min(d.index.max() for d in etf_data.values())
    s = max(s, bm.index.min()); e = min(e, bm.index.max())
    ds = set(bm.index[(bm.index>=s)&(bm.index<=e)].strftime('%Y-%m-%d'))
    for d in etf_data.values():
        sub = d[(d.index>=s)&(d.index<=e)]; ds &= set(sub.index.strftime('%Y-%m-%d'))
    ds = sorted(ds)
    print(f"\n  Common: {len(ds)} days, {ds[0]}~{ds[-1]}")
    return ds

# RSRS
def ols_beta_r2(high, low):
    slope, _, r_val, _, _ = scipy_stats.linregress(low, high)
    return slope, r_val**2

def wls_beta_r2(high, low, weights):
    X = np.column_stack([np.ones_like(low), low]); W = np.diag(weights)
    XtW = X.T @ W; beta = np.linalg.inv(XtW @ X) @ XtW @ high
    y_pred = X @ beta; residuals = high - y_pred
    ss_res = np.sum(W@(residuals**2)); ss_tot = np.sum(W@((high-np.average(high,weights=weights))**2))
    r2 = 1-ss_res/ss_tot if ss_tot>0 else 0
    return beta[1], r2

def rsrs_series(high, low, volume, variant='wls_right', N=18, M=200):
    T=len(high); sigs=np.full(T,np.nan); bh,rh,vh=[],[],[]
    for i in range(N-1,T):
        h=high[i-N+1:i+1]; l=low[i-N+1:i+1]; v=volume[i-N+1:i+1]
        if variant in ['wls_right','wls_right_dull','wls','wls_dull']:
            weights=v/v.sum(); beta,r2=wls_beta_r2(h,l,weights)
        else: beta,r2=ols_beta_r2(h,l)
        zs=(beta-np.mean(bh[-M:]))/(np.std(bh[-M:])+1e-10) if len(bh)>=M else 0.0
        df=1.0
        if variant in ['wls_right_dull','wls_dull','right_dull','dull'] and len(vh)>=M:
            ret=np.diff(h)/(h[:-1]+1e-10); cs=np.std(ret) if len(ret)>0 else 0
            sp=scipy_stats.percentileofscore(vh[-M:],cs)/100.0; df=r2**(2*sp)
        sm={'wls_right':zs*beta*r2,'wls_right_dull':zs*beta*df,'wls':zs*r2,'wls_dull':zs*df,'right':zs*beta*r2,'right_dull':zs*beta*df,'dull':zs*df}
        sigs[i]=sm.get(variant,zs*r2); bh.append(beta); rh.append(r2); vh.append(np.std(np.diff(h)/(h[:-1]+1e-10)) if len(h)>1 else 0)
    return sigs

def perf(nav, bm_nav, label):
    dr=np.diff(nav)/(nav[:-1]+1e-10)
    tr=nav[-1]/nav[0]-1; btr=bm_nav[-1]/bm_nav[0]-1
    y=len(nav)/245; ar=(1+tr)**(1/y)-1 if y>0 else 0
    av=np.std(dr)*np.sqrt(245); sh=(ar-0.02)/av if av>0 else 0
    cm=np.maximum.accumulate(nav); dd=np.max((cm-nav)/cm)*100
    wr=np.sum(dr>0)/len(dr)*100; ex=tr-btr
    return {'Label':label,'AnnRet%':round(ar*100,2),'Sharpe':round(sh,3),'MaxDD%':round(dd,2),
            'WinRate%':round(wr,1),'Excess%':round(ex*100,2)}


def main():
    print("\n"+"="*60)
    print("  All-Weather + RSRS — Local Backtest")
    print("="*60)
    ed,bm=load_data()
    if len(ed)<3: print("❌ Not enough ETFs"); return
    dates=common_dates(ed,bm)
    if len(dates)<100: return

    keys=list(ALL_WEATHER_ETF.keys()); n=len(keys)
    cp={k:ed[k].loc[dates,'close'].values for k in keys}
    hp={k:ed[k].loc[dates,'high'].values for k in keys}
    lp={k:ed[k].loc[dates,'low'].values for k in keys}
    vp={k:ed[k].loc[dates,'volume'].values for k in keys}
    bmv=bm.loc[dates,'close'].values; bmn=bmv/bmv[0]

    results=[]

    # 1) Buy & Hold
    shares={k:1.0/n/cp[k][0] for k in keys}
    nav=np.array([sum(shares[k]*cp[k][t] for k in keys) for t in range(len(dates))]); nav=nav/nav[0]
    results.append(perf(nav,bmn,'1.买入持有'))

    # 2) Risk Parity
    rp_nav=np.ones(len(dates)); w=np.ones(n)/n
    for t in range(len(dates)):
        if t>0 and t%20==0 and t>=60:
            rows=np.array([cp[k][t-60:t] for k in keys]); rets=np.diff(rows)/(rows[:,:-1]+1e-10)
            vols=np.std(rets,axis=1)+1e-10; w=(1.0/vols)/(1.0/vols).sum()
            rv=rp_nav[t-1]
            for i,k in enumerate(keys): shares[k]=w[i]*rv/cp[k][t]
        if t==0:
            for i,k in enumerate(keys): shares[k]=w[i]/cp[k][t]
        rp_nav[t]=sum(shares[k]*cp[k][t] for k in keys)
    rp_nav=rp_nav/rp_nav[0]
    results.append(perf(rp_nav,bmn,'2.风险平价(等Vol)'))

    # 3) All-Weather (fixed weights)
    tw=np.array([ALL_WEATHER_ETF[k]['target_w'] for k in keys])
    aw_nav=np.ones(len(dates))
    for t in range(len(dates)):
        if t==0:
            for i,k in enumerate(keys): shares[k]=tw[i]/cp[k][t]
        aw_nav[t]=sum(shares[k]*cp[k][t] for k in keys)
    aw_nav=aw_nav/aw_nav[0]
    results.append(perf(aw_nav,bmn,'3.全天候(固定权重)'))

    # 4-6) All-Weather + RSRS
    for variant,bth,sth in [('wls_right',0.85,-0.85),('dull',0.7,-0.7),('wls_right_dull',0.75,-0.75)]:
        # Pre-compute RSRS for equity ETFs
        eq_sigs={}
        for k in keys:
            if ALL_WEATHER_ETF[k]['class']=='equity':
                eq_sigs[k]=rsrs_series(hp[k],lp[k],vp[k],variant=variant,N=18,M=200)
        awr_nav=np.ones(len(dates)); eq_exp=1.0
        for t in range(len(dates)):
            if t==0 or (t>0 and t%20==0):
                eq_exp=1.0
                if eq_sigs:
                    sigs=[]
                    for k in keys:
                        if ALL_WEATHER_ETF[k]['class']=='equity' and k in eq_sigs:
                            s=eq_sigs[k]
                            if t<len(s) and not np.isnan(s[t]): sigs.append(s[t])
                    if sigs:
                        avg_s=np.mean(sigs)
                        if avg_s<sth: eq_exp=0.3
                        elif avg_s<0: eq_exp=0.6
                w2={}
                for k in keys:
                    w2[k]=ALL_WEATHER_ETF[k]['target_w']
                    if ALL_WEATHER_ETF[k]['class']=='equity': w2[k]*=eq_exp
                tw2=sum(w2.values())
                for k in w2: w2[k]/=tw2
                for i,k in enumerate(keys): shares[k]=w2[k]/cp[k][t]
            awr_nav[t]=sum(shares[k]*cp[k][t] for k in keys)
        awr_nav=awr_nav/awr_nav[0]
        results.append(perf(awr_nav,bmn,f'4.AW+RSRS({variant})'))

    # Summary
    print("\n"+"="*60)
    print("  Performance Summary")
    print("="*60)
    print(f"{'Strategy':30s} {'AnnRet%':>8s} {'Sharpe':>8s} {'MaxDD%':>8s} {'WinRate%':>9s} {'Excess%':>8s}")
    print("-"*71)
    for r in results:
        print(f"{r['Label']:30s} {r['AnnRet%']:>8.2f} {r['Sharpe']:>8.3f} {r['MaxDD%']:>8.2f} {r['WinRate%']:>9.1f} {r['Excess%']:>8.2f}")
    print(f"{'Benchmark(CSI500)':30s} {((bmn[-1]/bmn[0]-1))**(1/(len(dates)/245))-1:.2%}")

    # Save
    result_path=os.path.join(RESULT_DIR,'bt_all_weather_rsrs_results.json')
    with open(result_path,'w') as f:
        json.dump({r['Label']:{k:v for k,v in r.items() if k!='Label'} for r in results}, f, ensure_ascii=False, indent=2)
    print(f"\n✅ Saved: {result_path}")

if __name__=='__main__':
    main()
