#!/usr/bin/env python3
"""
RSRS时序IC分析 — 评估RSRS作为择时信号的价值
RSRS的真正价值在时序信号 (signal_t -> return_{t+1:t+N})
而非截面IC (high RSRS stocks vs low RSRS stocks)
"""
import os, sys, json, warnings
import pandas as pd
import numpy as np
from pathlib import Path
from scipy import stats
warnings.filterwarnings('ignore')

sys.path.insert(0, str(Path(__file__).parent.parent))
DATA_DIR = Path(__file__).parent.parent / "data_cache"
OUTPUT_DIR = Path(__file__).parent.parent / "results"

def load_data():
    files = list(DATA_DIR.glob("*.parquet"))
    data = {}
    for f in files:
        code = f.stem.replace("_", ".")
        data[code] = pd.read_parquet(f)
        if "date" in data[code].columns:
            data[code]["date"] = pd.to_datetime(data[code]["date"])
    return data

def calc_rsrs_beta(df, N=18):
    """RSRS斜率: OLS(high ~ low), N=18"""
    from statsmodels import api as sm
    highs, lows = df["high"].values, df["low"].values
    n = len(highs)
    beta = np.full(n, np.nan)
    for i in range(N, n):
        X = sm.add_constant(lows[i-N:i])
        y = highs[i-N:i]
        if np.any(np.isnan(X)) or np.any(np.isnan(y)):
            continue
        try:
            model = sm.OLS(y, X).fit()
            beta[i] = model.params[1]
        except:
            continue
    return pd.Series(beta, index=df.index)

def rsrs_zscore(beta, M=600):
    """RSRS标准分"""
    z = np.full(len(beta), np.nan)
    for i in range(M, len(beta)):
        seg = beta.iloc[i-M:i].dropna().values
        if len(seg) > 10 and np.std(seg) > 0:
            z[i] = (beta.iloc[i] - np.mean(seg)) / np.std(seg)
    return pd.Series(z, index=beta.index)

def timing_ic(signal, fwd_ret):
    """时序IC: rank correlation of signal[t] vs return[t+N]"""
    valid = signal.notna() & fwd_ret.notna()
    if valid.sum() < 30:
        return np.nan
    return stats.spearmanr(signal[valid].values, fwd_ret[valid].values)[0]

def main():
    print("=" * 60)
    print("RSRS时序IC分析 — signal vs future return")
    print("=" * 60)
    
    data = load_data()
    print(f"Loaded {len(data)} stocks")
    
    # 配置
    RSRS_N = 18
    M_values = [200, 600, 1100]  # 不同标准分窗口
    lookaheads = [5, 10, 20]     # 未来N日收益
    
    # 对每只股票计算RSRS时序IC
    all_results = {f"M={M}": {f"fwd_{la}d": [] for la in lookaheads} for M in M_values}
    all_results_raw = {f"M={M}": {f"fwd_{la}d": {"ics":[],"n":0} for la in lookaheads} for M in M_values}
    
    count = 0
    for code, df in data.items():
        if len(df) < 250:
            continue
        
        beta = calc_rsrs_beta(df, N=RSRS_N)
        
        for M in M_values:
            z = rsrs_zscore(beta, M=M)
            
            for la in lookaheads:
                fwd_ret = df["close"].pct_change(la).shift(-la)
                ic = timing_ic(z, fwd_ret)
                if not np.isnan(ic):
                    all_results_raw[f"M={M}"][f"fwd_{la}d"]["ics"].append(ic)
        
        count += 1
        if count % 50 == 0:
            print(f"  Processed {count}/{len(data)} stocks...")
    
    print(f"\nProcessed {count} stocks total")
    
    # 结果汇总
    print("\n" + "=" * 60)
    print("RSRS时序IC汇总 (所有股票平均)")
    print("=" * 60)
    print(f"{'参数':>10} {'未来N日':>8} {'Mean IC':>8} {'Std IC':>8} {'IR':>6} {'t-stat':>8} {'Win%':>8} {'N_stocks':>10}")
    print("-" * 60)
    
    summary = {}
    for M in M_values:
        for la in lookaheads:
            ics = all_results_raw[f"M={M}"][f"fwd_{la}d"]["ics"]
            if not ics:
                continue
            ic_arr = np.array(ics)
            mean_ic = ic_arr.mean()
            std_ic = ic_arr.std()
            n = len(ic_arr)
            t_stat = mean_ic / std_ic * np.sqrt(n) if std_ic > 0 else 0
            win_pct = (ic_arr > 0).mean() * 100
            
            print(f"{f'M={M}':>10} {f'{la}d':>8} {mean_ic:>8.4f} {std_ic:>8.4f} {mean_ic/std_ic:>6.2f} {t_stat:>8.2f} {win_pct:>7.1f}% {n:>10}")
            
            key = f"RSRS_M{M}_fwd{la}d"
            summary[key] = {
                "params": f"M={M}, fwd={la}d",
                "mean_ic": round(mean_ic, 4),
                "std_ic": round(std_ic, 4),
                "ir": round(mean_ic / std_ic, 2) if std_ic > 0 else 0,
                "t_stat": round(t_stat, 2),
                "win_pct": round(win_pct, 1),
                "n_stocks": n,
            }
    
    # 对比: 截面IC vs 时序IC
    print("\n" + "=" * 60)
    print("截面IC vs 时序IC 对比")
    print("=" * 60)
    print("  截面IC (从factor_ic.py): RSRS_beta mean IC = -0.0156")
    print("  截面IC是问: '因子值高的股票是否比因子值低的股票涨得多?'")
    print("  时序IC (这个脚本): 上述结果")
    print("  时序IC是问: '当RSRS信号为正时, 该股票是否上涨?'")
    
    # 保存
    out_path = OUTPUT_DIR / "rsrs_timing_ic.json"
    json.dump(summary, open(out_path, "w"), indent=2, ensure_ascii=False)
    print(f"\nResults saved to {out_path}")

if __name__ == "__main__":
    main()
