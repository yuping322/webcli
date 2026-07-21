#!/usr/bin/env python3
"""
Comprehensive Analysis V3
- RSRS on HS300 (original paper target) + all available ETFs
- Enhanced Risk Parity with expanded portfolio
- Cross-comparison of RSRS performance by ETF type
"""
import os, sys, json, warnings
import pandas as pd
import numpy as np
from scipy import stats as scipy_stats
warnings.filterwarnings('ignore')

DATA_CACHE = os.path.join(os.path.dirname(__file__), '..', 'data_cache')
RESULT_DIR = os.path.join(os.path.dirname(__file__), '..', 'results')
os.makedirs(RESULT_DIR, exist_ok=True)

ALL_ETFS = {
    '511260_10y_bond':   '国债ETF(10年)',
    '518880_gold':       '黄金ETF',
    '512660_mil':        '军工ETF',
    '159865_meat':       '肉类ETF',
    '159928_consumption':'消费ETF',
    '588000_kcb50':      '科创50ETF',
    '510300_hs300':      '沪深300ETF',
    '513100_nasdaq':     '纳指ETF',
    '511880_money':      '货币ETF',
    '510050_sse50':      '上证50ETF',
    '159915_chipnext':   '创业板ETF',
}

def load(symbol_key):
    fpath = os.path.join(DATA_CACHE, f'{symbol_key}.parquet')
    if not os.path.exists(fpath): return None
    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]
    m = {'日期':'date','开盘':'open','收盘':'close','最高':'high','最低':'low','成交量':'volume','成交额':'amount'}
    df.rename(columns={k:v for k,v in m.items() if k in df.columns}, inplace=True)
    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True); df.set_index('date', inplace=True)
    return df[['open','high','low','close','volume']]

# ──────────────────────────────
# RSRS engine
# ──────────────────────────────
def calc_rsrs(high, low, volume, variant='wls_right', N=18, M=200):
    T=len(high); sigs=np.full(T,np.nan); bh,rh,vh=[],[],[]
    for i in range(N-1,T):
        h=high[i-N+1:i+1]; l=low[i-N+1:i+1]; v=volume[i-N+1:i+1]
        if variant in ['wls_right','wls_right_dull','wls','wls_dull']:
            X=np.column_stack([np.ones_like(l),l]); W=np.diag(v/v.sum())
            XtW=X.T@W; beta=np.linalg.inv(XtW@X)@XtW@h
            beta_full=beta; beta=beta[1]; yp=X@beta_full; res=h-yp; ss_res=np.sum(W@(res**2)); ss_tot=np.sum(W@((h-np.average(h,weights=v/v.sum()))**2))
            r2=1-ss_res/ss_tot if ss_tot>0 else 0
        else:
            slope,_,r_val,_,_=scipy_stats.linregress(l,h)
            beta=float(slope); r2=float(r_val**2)
        zs=(beta-np.mean(bh[-M:]))/(np.std(bh[-M:])+1e-10) if len(bh)>=M else 0.0
        df_val=1.0
        if variant in ['wls_right_dull','wls_dull','right_dull','dull'] and len(vh)>=M:
            ret=np.diff(h)/(h[:-1]+1e-10); cs=np.std(ret) if len(ret)>0 else 0
            sp=scipy_stats.percentileofscore(vh[-M:],cs)/100.0
            df_val=r2**(2*sp)
        sm={'wls_right':zs*beta*r2,'wls_right_dull':zs*beta*df_val,'wls':zs*r2,'wls_dull':zs*df_val,'right':zs*beta*r2,'right_dull':zs*beta*df_val,'dull':zs*df_val,'standard':zs*r2}
        sigs[i]=sm.get(variant,zs*r2)
        bh.append(beta); rh.append(r2)
        vh.append(np.std(np.diff(h)/(h[:-1]+1e-10)) if len(h)>1 else 0)
    return sigs

def rsrs_bt(c, sigs, thresh=0.85):
    """RSRS timing backtest: return excess return over buy-hold"""
    T=len(sigs); pos=np.zeros(T)
    for t in range(T):
        if t==0: pos[t]=0
        else:
            if sigs[t]>thresh: pos[t]=1
            elif sigs[t]<-thresh: pos[t]=0
            else: pos[t]=pos[t-1]
    rets=np.diff(c[-T:])/c[-T:-1]
    strat=pos[1:]*rets
    total=np.prod(1+strat)-1
    bh_r=c[-1]/c[-(T+1)]-1
    return total, bh_r, total-bh_r, np.mean(strat)/np.std(strat)*np.sqrt(245) if np.std(strat)>0 else 0

def common_dates(etf_data, keys):
    s = max(etf_data[k].index.min() for k in keys if k in etf_data)
    e = min(etf_data[k].index.max() for k in keys if k in etf_data)
    ds = sorted(set.intersection(*[set(etf_data[k][(etf_data[k].index>=s)&(etf_data[k].index<=e)].index.strftime('%Y-%m-%d')) for k in keys if k in etf_data]))
    return ds

def perf_from_nav(nav, bm_nav):
    dr=np.diff(nav)/(nav[:-1]+1e-10)
    tr=nav[-1]/nav[0]-1; y=len(nav)/245
    ar=(1+tr)**(1/y)-1 if y>0 else 0
    av=np.std(dr)*np.sqrt(245); sh=(ar-0.02)/av if av>0 else 0
    cm=np.maximum.accumulate(nav); dd=np.max((cm-nav)/cm)*100
    wr=np.sum(dr>0)/len(dr)*100
    return {'AnnRet':round(ar*100,2),'Sharpe':round(sh,3),'MaxDD':round(dd,2),'WinRate':round(wr,1)}


def main():
    print("="*60)
    print("Comprehensive Analysis V3: RSRS + Risk Parity")
    print("="*60)

    # Load
    etf_data = {}
    for k,v in ALL_ETFS.items():
        d = load(k)
        if d is not None:
            etf_data[k] = d
            print(f"  {k:20s} ({v:12s}): {d.shape[0]:4d}d, {d.index[0].date()}~{d.index[-1].date()}")
    all_keys = list(etf_data.keys())

    # Load benchmark
    bm = pd.read_parquet(os.path.join(DATA_CACHE,'csi500.parquet'))
    bm['date']=pd.to_datetime(bm['date']); bm.set_index('date',inplace=True)
    bm=bm[['close']].sort_index(); bm.columns=['close']

    # ────────────────────────────────────────
    # A. RSRS on ALL ETFs (which ones work?)
    # ────────────────────────────────────────
    print("\n"+"="*60)
    print("A. RSRS Timing on ALL Available ETFs")
    print("="*60)
    all_rsrs = []
    for k in all_keys:
        df = etf_data[k]
        if len(df) < 500: continue
        h=df['high'].values; l=df['low'].values; v=df['volume'].values; c=df['close'].values
        for variant in ['wls_right','dull','standard']:
            sigs = calc_rsrs(h,l,v,variant=variant)
            valid = sigs[~np.isnan(sigs)]
            if len(valid)<50: continue
            for thresh in [0.7,0.85]:
                first=np.argmax(~np.isnan(sigs)); c_=c[first-1:] if first>0 else c; ret,bh_r,excess,sharpe = rsrs_bt(c_, sigs[first:], thresh)
                all_rsrs.append({
                    'ETF':k, 'Name':ALL_ETFS.get(k,k), 'Variant':variant, 'Thresh':thresh,
                    'RSRSRet':round(ret*100,2), 'BHRet':round(bh_r*100,2), 'Excess':round(excess*100,2),
                    'Sharpe':round(sharpe,3), 'N':len(valid),
                    'SigMean':round(float(np.mean(valid)),3),
                    'BuySig':int(np.sum(valid>thresh)),
                    'SellSig':int(np.sum(valid<-thresh)),
                })
    df_rsrs = pd.DataFrame(all_rsrs)
    if len(df_rsrs)>0:
        # Top 10 by excess return
        top = df_rsrs.sort_values('Excess', ascending=False).head(10)
        print(f"\nTop 10 RSRS by Excess Return:")
        print(f"{'ETF':20s} {'Variant':15s} {'Thresh':>7s} {'RSRS%':>8s} {'BH%':>8s} {'Excess%':>8s} {'Sharpe':>8s} {'Buy':>5s} {'Sell':>5s}")
        print("-"*84)
        for _,r in top.iterrows():
            print(f"{r['Name']:20s} {r['Variant']:15s} {r['Thresh']:>7.2f} {r['RSRSRet']:>8.2f} {r['BHRet']:>8.2f} {r['Excess']:>8.2f} {r['Sharpe']:>8.3f} {r['BuySig']:>5d} {r['SellSig']:>5d}")
        # Bottom 10 (worst)
        bot = df_rsrs.sort_values('Excess').head(10)
        print(f"\nBottom 10 RSRS by Excess Return:")
        for _,r in bot.iterrows():
            print(f"  {r['Name']:20s} {r['Variant']:15s} {r['Thresh']:>7.2f} {r['RSRSRet']:>8.2f} {r['BHRet']:>8.2f} {r['Excess']:>8.2f} {r['Sharpe']:>8.3f}")
        # Summary stats by ETF type
        print(f"\nSummary: RSRS success rate by ETF type")
        for typ in ['equity (broad)', 'equity (sector)', 'bond', 'gold', 'other']:
            if typ == 'equity (broad)':
                subset = df_rsrs[df_rsrs['ETF'].isin(['510300_hs300','510050_sse50','159915_chipnext'])]
            elif typ == 'equity (sector)':
                subset = df_rsrs[df_rsrs['ETF'].isin(['512660_mil','159928_consumption','588000_kcb50'])]
            elif typ == 'bond':
                subset = df_rsrs[df_rsrs['ETF'].isin(['511260_10y_bond','511880_money'])]
            elif typ == 'gold':
                subset = df_rsrs[df_rsrs['ETF']=='518880_gold']
            else:
                subset = df_rsrs[df_rsrs['ETF'].isin(['159865_meat','513100_nasdaq'])]
            if len(subset)>0:
                pos = (subset['Excess']>0).sum()
                neg = (subset['Excess']<=0).sum()
                avg_ex = subset['Excess'].mean()
                print(f"  {typ:20s}: {len(subset):3d} tests, {pos:2d} positive, {neg:2d} negative, avg excess={avg_ex:+.2f}%")

    # ────────────────────────────────────────
    # B. RSRS on HS300 - deep dive
    # ────────────────────────────────────────
    print("\n"+"="*60)
    print("B. DEEP DIVE: RSRS on HS300 (510300) - Original Paper Target")
    print("="*60)
    if '510300_hs300' in etf_data:
        df=etf_data['510300_hs300']
        h=df['high'].values; l=df['low'].values; v=df['volume'].values; c=df['close'].values
        print(f"Data: {len(df)}d, {df.index[0].date()}~{df.index[-1].date()}")
        hs300_results=[]
        for variant in ['wls_right','wls_right_dull','wls','wls_dull','standard','right','right_dull','dull']:
            sigs = calc_rsrs(h,l,v,variant=variant)
            valid = sigs[~np.isnan(sigs)]
            if len(valid)<50: continue
            for thresh in [0.65,0.75,0.85,1.0]:
                first=np.argmax(~np.isnan(sigs)); c_=c[first-1:] if first>0 else c; ret,bh_r,excess,sharpe=rsrs_bt(c_,sigs[first:],thresh)
                hs300_results.append({
                    'Variant':variant,'Thresh':thresh,
                    'Ret':round(ret*100,2),'BH':round(bh_r*100,2),
                    'Excess':round(excess*100,2),'Sharpe':round(sharpe,3),'N':len(valid)
                })
        df_hs = pd.DataFrame(hs300_results).sort_values('Excess',ascending=False)
        print(f"\nTop 10 HS300 RSRS:")
        print(f"{'Variant':20s} {'Thresh':>7s} {'Ret%':>8s} {'BH%':>8s} {'Excess%':>8s} {'Sharpe':>8s}")
        print("-"*59)
        for _,r in df_hs.head(10).iterrows():
            print(f"{r['Variant']:20s} {r['Thresh']:>7.2f} {r['Ret']:>8.2f} {r['BH']:>8.2f} {r['Excess']:>8.2f} {r['Sharpe']:>8.3f}")
        df_hs.to_csv(os.path.join(RESULT_DIR,'rsrs_hs300_deep.csv'),index=False)
        print(f"\n✅ HS300 RSRS results saved ({len(df_hs)} tests)")

    # ────────────────────────────────────────
    # C. Risk Parity on expanded portfolios
    # ────────────────────────────────────────
    print("\n"+"="*60)
    print("C. Risk Parity on Expanded Portfolios")
    print("="*60)

    def run_rp(keys):
        avail = [k for k in keys if k in etf_data]
        if len(avail)<3: return None
        ds_str = common_dates(etf_data, avail)
        if len(ds_str)<100: return None
        ds_dt = pd.to_datetime(ds_str)
        ds_dt = ds_dt[ds_dt.isin(bm.index)]
        if len(ds_dt)<100: return None
        cp={k:etf_data[k].loc[ds_dt,'close'].values for k in avail}
        T=len(ds_dt); n=len(avail); nav=np.ones(T); w=np.ones(n)/n
        for t in range(T):
            if t>0 and t%20==0 and t>=60:
                rows=np.array([cp[k][t-60:t] for k in avail])
                rets=np.diff(rows)/(rows[:,:-1]+1e-10)
                vols=np.std(rets,axis=1)+1e-10
                w=(1.0/vols)/(1.0/vols).sum()
                for i,k in enumerate(avail): shares[k]=w[i]*nav[t-1]/cp[k][t]
            if t==0:
                shares={}
                for i,k in enumerate(avail): shares[k]=w[i]/cp[k][t]
            nav[t]=sum(shares[k]*cp[k][t] for k in avail)
        nav=nav/nav[0]
        bmv=bm.loc[ds_dt,'close'].values; bmn=bmv/bmv[0]
        p=perf_from_nav(nav,bmn)
        # buy-hold for comparison
        bh=np.ones(T)
        for t in range(T):
            bh[t]=np.mean([etf_data[k].loc[ds_dt[t],'close']/etf_data[k].loc[ds_dt[0],'close'] for k in avail])
        bp=perf_from_nav(bh,bmn)
        return {'Name':'+'.join(avail),'Days':len(ds_str),'RP':p,'BH':bp}

    portfolios = [
        ['511260_10y_bond','518880_gold','512660_mil'],
        ['511260_10y_bond','518880_gold','512660_mil','159865_meat'],  # V37 original
        ['511260_10y_bond','518880_gold','510300_hs300','159865_meat'], # Core4 with HS300 replaces 军工
        ['511260_10y_bond','518880_gold','510300_hs300','513100_nasdaq'], # Top4 (no meat)
        ['511260_10y_bond','518880_gold','510300_hs300','513100_nasdaq','159865_meat'], # Top5
        ['511260_10y_bond','518880_gold','510300_hs300','513100_nasdaq','159915_chipnext'], # Top5 Growth
        ['511260_10y_bond','518880_gold','510300_hs300','513100_nasdaq','511880_money','159915_chipnext'], # Top6 All
    ]

    rp_results = []
    for keys in portfolios:
        r = run_rp(keys)
        if r:
            rp_results.append(r)
            bp = r['RP']; bh = r['BH']
            print(f"  {r['Name']:60s} ({r['Days']:4d}d)")
            print(f"    RP: AnnRet={bp['AnnRet']:6.2f}% Sharpe={bp['Sharpe']:.3f} MaxDD={bp['MaxDD']:5.2f}%")
            print(f"    BH: AnnRet={bh['AnnRet']:6.2f}% Sharpe={bh['Sharpe']:.3f} MaxDD={bh['MaxDD']:5.2f}%")

    # Save
    out = {'rsrs_all':all_rsrs,'rsrs_hs300_deep':hs300_results,'risk_parity_portfolios':rp_results}
    with open(os.path.join(RESULT_DIR,'comprehensive_v3_results.json'),'w') as f:
        json.dump({k:v for k,v in out.items() if isinstance(v,list)}, f, ensure_ascii=False, indent=2, default=str)
    print(f"\n✅ Results saved to results/comprehensive_v3_results.json")

if __name__=='__main__':
    main()
