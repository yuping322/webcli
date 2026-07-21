#!/usr/bin/env python3
"""
因子IC计算引擎 — V2版 (添加PCA_pv/pv_corr)
在截面stock上计算每个因子的 Rank IC / IR
因子列表:
  - a6_2: 量价背离 corr(close, volume, 20) 的5日变化
  - CGO: 处置效应 close/cost - 1 (turnover-weighted avg price, 100d)
  - Momentum: 年化收益×R², 60日窗口
  - RSRS_beta: OLS(high ~ low) 斜率, N=18
  - Reversal_5d: 5日反转
  - PCA_pv: 价量PCA (close/volume/amount → PC1)
  - pv_corr: 价量相关性 rolling corr(ret, vol_change, 20)
"""
import os,sys,json,warnings
import pandas as pd
import numpy as np
from pathlib import Path
from datetime import datetime
import statsmodels.api as sm
from scipy import stats
warnings.filterwarnings('ignore')

sys.path.insert(0,str(Path(__file__).parent.parent))
DATA_DIR = Path(__file__).parent.parent / "data_cache"
OUTPUT_DIR = Path(__file__).parent.parent / "results"
OUTPUT_DIR.mkdir(parents=True,exist_ok=True)

def load_cache():
    """加载所有缓存股票数据"""
    if not DATA_DIR.exists():
        print(f"No data cache at {DATA_DIR}")
        print("Run: python scripts/download_data.py")
        return {}
    files = list(DATA_DIR.glob("*.parquet"))
    data = {}
    for f in files:
        if f.name == "meta.json": continue
        code = f.stem.replace("_",".")
        data[code] = pd.read_parquet(f)
        if "date" in data[code].columns:
            data[code]["date"] = pd.to_datetime(data[code]["date"])
    return data

def calc_a6_2(df):
    """
    a6_2 = -1 * corr(close, volume, 5) 的20日变化
    WorldQuant Alpha #6 简化版
    """
    close = df["close"]
    volume = df["volume"]
    corr20 = close.rolling(20).corr(volume)
    delta = corr20.diff(5)
    return -delta

def calc_cgo(df,window=100):
    """
    CGO = close / cost - 1
    cost = Σ(avg_price_i × weight_i) over window
    weight_i = turnover_i/100 × Π(1 - turnover_{i+1}/100)
    """
    close = df["close"].values
    volume = df["volume"].values
    money = df.get("amount", (df["close"] * df["volume"] * 100).values).values if isinstance(df.get("amount"), pd.Series) else df.get("amount", close * volume * 100)
    if isinstance(money, pd.Series):
        money = money.values
    turnover = df.get("turnover", pd.Series(np.ones(len(df)) * 2, index=df.index)).values
    
    avg_price = np.where(volume>0, money/(volume*100), close)
    turnover_pct = turnover / 100.0
    
    cgo_series = np.full(len(close), np.nan)
    for i in range(window, len(close)):
        seg_avg = avg_price[i-window:i]
        seg_turn = turnover_pct[i-window:i]
        seg_close = close[i]
        
        weights = np.array([seg_turn[j] * np.prod(1 - seg_turn[j+1:]) for j in range(window)])
        if weights.sum() > 0:
            weights = weights / weights.sum()
            cost = np.sum(seg_avg * weights)
            cgo_series[i] = seg_close / cost - 1
    
    return pd.Series(cgo_series, index=df.index)

def calc_momentum(df,window=60):
    """年化收益 × R²"""
    close = df["close"]
    mom_values = np.full(len(close), np.nan)
    
    for i in range(window, len(close)):
        y = close.iloc[i-window:i].values
        x = np.arange(window)
        slope,intercept = np.polyfit(x,y,1)
        pred = slope * x + intercept
        ss_res = np.sum((y - pred)**2)
        ss_tot = np.sum((y - y.mean())**2)
        r2 = 1 - ss_res/ss_tot if ss_tot > 0 else 0
        ann_ret = (y[-1]/y[0])**(252/window) - 1
        mom_values[i] = ann_ret * r2
    
    return pd.Series(mom_values, index=df.index)

def calc_rsrs_beta(df,N=18):
    """RSRS斜率: OLS(high ~ low) over N days"""
    beta_series = np.full(len(df), np.nan)
    for i in range(N, len(df)):
        lows = sm.add_constant(df["low"].iloc[i-N:i].values)
        highs = df["high"].iloc[i-N:i].values
        if not np.any(np.isnan(lows)) and not np.any(np.isnan(highs)):
            model = sm.OLS(highs, lows).fit()
            beta_series[i] = model.params[1]
    return pd.Series(beta_series, index=df.index)

def calc_reversal_5d(df):
    """5日反转 (shift 1 避免前视)"""
    return -df["close"].pct_change(5).shift(1)

def calc_pca_pv(df, window=20):
    """
    PCA_pv: 价量PCA因子
    对 ret/vol_change/amt_change 做PCA取PC1, 返回 -PC1
    """
    close = df["close"].values
    volume = df["volume"].values
    amount = df.get("amount", close * volume * 100)
    if isinstance(amount, pd.Series):
        amount = amount.values
    
    n = len(close)
    pca_val = np.full(n, np.nan)
    
    ret = np.diff(close) / close[:-1]
    vol_change = np.diff(volume) / (volume[:-1] + 1e-10)
    amt_change = np.diff(amount) / (amount[:-1] + 1e-10)
    
    for i in range(window + 5, n):
        s = slice(i - window, i)
        try:
            features = np.column_stack([ret[s], vol_change[s], amt_change[s]])
            features = np.nan_to_num(features, nan=0.0, posinf=0.0, neginf=0.0)
            features = (features - features.mean(axis=0)) / (features.std(axis=0) + 1e-10)
            
            cov = np.cov(features.T)
            eigvals, eigvecs = np.linalg.eigh(cov)
            pc1 = features @ eigvecs[:, -1]
            pca_val[i] = -pc1[-1]
        except:
            continue
    
    return pd.Series(pca_val, index=df.index)

def calc_pv_corr(df, window=20):
    """
    pv_corr = rolling corr(close.pct_change(), volume.pct_change(), 20)
    价量相关性因子
    """
    ret = df["close"].pct_change()
    vol_change = df["volume"].pct_change()
    return ret.rolling(window).corr(vol_change)

def calc_factors(df):
    """计算所有因子值"""
    return {
        "a6_2": calc_a6_2(df),
        "CGO": calc_cgo(df),
        "Momentum": calc_momentum(df),
        "RSRS_beta": calc_rsrs_beta(df),
        "Reversal_5d": calc_reversal_5d(df),
        "PCA_pv": calc_pca_pv(df),
        "pv_corr": calc_pv_corr(df),
    }

def rank_ic(factor_vals,forward_ret):
    """计算截面Rank IC"""
    valid = factor_vals.notna() & forward_ret.notna()
    if valid.sum() < 30:
        return np.nan
    return stats.spearmanr(factor_vals[valid], forward_ret[valid])[0]

def main():
    print("Loading data cache...")
    data = load_cache()
    if not data:
        return
    
    print(f"Loaded {len(data)} stocks")
    
    all_dates = sorted(set(
        d for df in data.values() 
        for d in df["date"].dt.date.unique()
    ))
    print(f"Date range: {all_dates[0]} ~ {all_dates[-1]} ({len(all_dates)} days)")
    
    print("Computing factors (this will take a while)...")
    factor_dict = {}
    for code,df in data.items():
        factor_dict[code] = calc_factors(df)
    
    ic_results = {f:[] for f in factor_dict[list(factor_dict.keys())[0]]}
    ic_dates = []
    
    for dt in all_dates[250:]:
        dt = pd.Timestamp(dt)
        factor_snap = {}
        for code in data:
            idx = data[code][data[code]["date"]==dt].index
            if len(idx)==0: continue
            factor_snap[code] = {
                f: factor_dict[code][f].loc[idx[0]]
                if idx[0] in factor_dict[code][f].index else np.nan
                for f in factor_dict[code]
            }
        
        if len(factor_snap) < 30: continue
        
        for fwd,label in [(1,"1d"),(5,"5d"),(20,"20d")]:
            fwd_returns = {}
            for code in data:
                idx = data[code][data[code]["date"]==dt].index
                if len(idx)==0: continue
                i = idx[0]
                fwd_i = i + fwd
                if fwd_i >= len(data[code]): continue
                fwd_returns[code] = data[code]["close"].iloc[fwd_i] / data[code]["close"].iloc[i] - 1
            
            for fname in factor_snap[list(factor_snap.keys())[0]]:
                fvals = pd.Series({c:factor_snap[c][fname] for c in factor_snap})
                fret = pd.Series(fwd_returns)
                ic = rank_ic(fvals, fret)
                if not np.isnan(ic):
                    ic_results[fname].append(ic)
        
        if len(ic_dates) % 100 == 0:
            print(f"  Processed {len(ic_dates)}/{len(all_dates)} dates...")
        ic_dates.append(dt)
    
    print("\n=== Factor IC Results ===")
    factor_order = ["a6_2","CGO","Momentum","RSRS_beta","Reversal_5d","PCA_pv","pv_corr"]
    rows = []
    for fname in factor_order:
        ics = ic_results.get(fname, [])
        if not ics: continue
        ic_arr = np.array(ics)
        t_stat = (ic_arr.mean()/ic_arr.std()*np.sqrt(len(ic_arr))) if ic_arr.std()>0 else 0
        significant = abs(t_stat) > 1.96
        row = {
            "Factor": fname,
            "Mean IC": f"{ic_arr.mean():.4f}",
            "Std IC": f"{ic_arr.std():.4f}",
            "IR": f"{(ic_arr.mean()/ic_arr.std()):.2f}" if ic_arr.std()>0 else "N/A",
            "t-stat": f"{t_stat:.2f}",
            "Sig?": "✓" if significant else "✗",
            "Win%": f"{(ic_arr>0).mean()*100:.1f}%",
            "N": len(ic_arr),
        }
        rows.append(row)
    
    df_results = pd.DataFrame(rows)
    print(df_results.to_string(index=False))
    
    out_path = OUTPUT_DIR / "ic_results_v2.json"
    json.dump({
        "results": rows,
        "n_stocks": len(data),
        "n_dates": len(ic_dates),
        "date_range": [str(all_dates[0]),str(all_dates[-1])],
    }, open(out_path,"w"), ensure_ascii=False, indent=2)
    print(f"\nResults saved to {out_path}")

if __name__ == "__main__":
    main()
