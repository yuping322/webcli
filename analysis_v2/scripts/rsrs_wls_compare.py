#!/usr/bin/env python3
"""
RSRS WLS变体对比工具 — 填充 rsrs_wls_comparison.json

目标: 对比#67的4种WLS变体 vs 标准RSRS, 验证K67实现是否正确
方法: 对沪深300/中证500指数计算每种RSRS变体的时序IC

输出: ../results/rsrs_wls_comparison.json
"""
import os,sys,warnings,json
import pandas as pd
import numpy as np
from pathlib import Path
from scipy.stats import spearmanr
warnings.filterwarnings('ignore')

sys.path.insert(0, str(Path(__file__).parent))
from rsrs_timing import RSRS, get_signal, compare_rsrs_variants

OUTPUT_DIR = Path(__file__).parent.parent / "results"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def download_index(symbol="000300"):
    """下载指数OHLCV数据(与rsrs_market_timing_ic.py同步)"""
    try:
        import akshare as ak
        df = ak.stock_zh_index_daily(symbol=f"sh{symbol}")
        df['date'] = pd.to_datetime(df['date'])
        df = df.sort_values('date').reset_index(drop=True)
        df.columns = [c.lower() for c in df.columns]
        return df
    except:
        try:
            df = ak.index_zh_a_hist(symbol=symbol, period="daily")
            df = df.rename(columns={
                "日期":"date","开盘":"open","收盘":"close",
                "最高":"high","最低":"low","成交量":"volume"
            })
            df['date'] = pd.to_datetime(df['date'])
            df = df.sort_values('date').reset_index(drop=True)
            return df
        except:
            return None

def compute_variant_ic(df, rsrs, name, fwd_days=20):
    """计算单个RSRS变体在指数上的时序IC"""
    series = rsrs.compute_series(df)
    n = len(df)
    close = df['close'].values
    
    fwd_ret = np.full(n, np.nan)
    for i in range(n - fwd_days):
        fwd_ret[i] = close[i+fwd_days] / close[i] - 1
    
    start = max(rsrs.N, rsrs.M) + 1
    end = n - fwd_days
    if end <= start:
        return None
    
    z = series['zscore'].values[start:end]
    s = series['rsrs_score'].values[start:end]
    r = fwd_ret[start:end]
    
    valid = ~(np.isnan(z) | np.isnan(r))
    n_obs = valid.sum()
    if n_obs < 30:
        return None
    
    ic_z, p_z = spearmanr(z[valid], r[valid])
    ic_s, p_s = spearmanr(s[valid], r[valid])
    t_z = ic_z * np.sqrt(n_obs - 2) / np.sqrt(1 - ic_z*ic_z) if abs(ic_z) < 0.999 else 0
    t_s = ic_s * np.sqrt(n_obs - 2) / np.sqrt(1 - ic_s*ic_s) if abs(ic_s) < 0.999 else 0
    
    # 二元信号表现
    sig = series['signal'].values[start:end]
    sig_valid = sig[valid]
    ret_valid = r[valid]
    active = sig_valid != 0
    n_sig = active.sum()
    
    sig_perf = {}
    if n_sig > 10:
        active_ret = ret_valid[active] * sig_valid[active]
        sig_perf = {
            "n_signals": int(n_sig),
            "mean_return": round(float(np.mean(active_ret)), 6),
            "win_pct": round(float((active_ret > 0).mean()), 4),
            "sharpe": round(float(np.mean(active_ret) / max(np.std(active_ret), 1e-10)), 4),
        }
    
    return {
        "name": name,
        "N": rsrs.N, "M": rsrs.M,
        "use_wls": rsrs.use_wls,
        "right_skew": rsrs.right_skew,
        "dull": rsrs.dull,
        "zscore_ic": round(float(ic_z), 6),
        "score_ic": round(float(ic_s), 6),
        "zscore_t": round(float(t_z), 4),
        "score_t": round(float(t_s), 4),
        "n_obs": int(n_obs),
        "n_total": int(len(df)),
        "signal_perf": sig_perf,
        "buy_signals": int((sig_valid == 1).sum()),
        "sell_signals": int((sig_valid == -1).sum()),
    }

def main():
    print("=" * 70)
    print("RSRS WLS变体对比 — 填充 rsrs_wls_comparison.json")
    print("=" * 70)
    
    # 下载指数数据
    indices = {
        "HS300": "000300",
        "C500": "000905",
        "KC50": "000688",
    }
    
    all_results = {}
    for name, code in indices.items():
        print(f"\n[{name}] 下载 {code}...")
        df = download_index(code)
        if df is None or len(df) < 500:
            print(f"  ❌ {name} 数据不足")
            all_results[name] = {}
            continue
        
        print(f"  ✅ {len(df)} rows, {df.date.min().date()} ~ {df.date.max().date()}")
        
        # 定义所有对比变体
        variants = [
            ("1_standard", RSRS(N=18, M=600)),
            ("2_wls", RSRS(N=18, M=600, use_wls=True)),
            ("3_right_skew", RSRS(N=18, M=200, right_skew=True)),
            ("4_dull_right", RSRS(N=18, M=200, right_skew=True, dull=True)),
            ("5_dull_unbiased", RSRS(N=16, M=1100, dull=True)),
            ("6_vol_rsrs_right", RSRS(N=18, M=200, use_wls=True, right_skew=True)),
            ("7_vol_rsrs", RSRS(N=17, M=1300, use_wls=True)),
            ("8_vol_rsrs_right_dun", RSRS(N=18, M=200, use_wls=True, right_skew=True, dull=True)),
            ("9_vol_rsrs_dun", RSRS(N=16, M=1100, use_wls=True, dull=True)),
        ]
        
        idx_results = {}
        print(f"  {'名称':>20} {'IC(zscore)':>10} {'IC(score)':>10} {'t(zscore)':>8} {'t(score)':>8} {'信号数':>8}")
        print(f"  {'-'*64}")
        for v_name, v_rsrs in variants:
            res = compute_variant_ic(df, v_rsrs, v_name, fwd_days=20)
            if res:
                idx_results[v_name] = res
                sig_info = f"({res['signal_perf']['n_signals']})" if res['signal_perf'] else "-"
                print(f"  {v_name:>20} {res['zscore_ic']:>+10.6f} {res['score_ic']:>+10.6f} {res['zscore_t']:>8.2f} {res['score_t']:>8.2f} {sig_info:>8}")
        
        # 各fwd_days的IC
        for fwd in [5, 10, 20, 60]:
            for v_name, v_rsrs in variants[:3]:  # 只对比main variants
                res = compute_variant_ic(df, v_rsrs, v_name, fwd_days=fwd)
                if res:
                    key = f"{v_name}_fwd{fwd}"
                    idx_results[key] = res
        
        all_results[name] = idx_results
        
        # compare_rsrs_variants (简化信号统计)
        print(f"\n  [信号统计对比]")
        perf_df = compare_rsrs_variants(df)
        print(perf_df.round(4).to_string())
    
    # 输出
    def convert(obj):
        if isinstance(obj, (np.integer,)): return int(obj)
        if isinstance(obj, (np.floating,)):
            return None if np.isnan(obj) else float(obj)
        if isinstance(obj, np.ndarray): return obj.tolist()
        if isinstance(obj, dict): return {k: convert(v) for k, v in obj.items()}
        if isinstance(obj, (list, tuple)): return [convert(v) for v in obj]
        return obj
    
    cleaned = convert(all_results)
    out_path = OUTPUT_DIR / "rsrs_wls_comparison.json"
    json.dump(cleaned, open(out_path, "w"), indent=2, ensure_ascii=False)
    print(f"\n✅ 结果已保存: {out_path}")
    
    # 关键发现
    print("\n" + "=" * 70)
    print("关键发现")
    print("=" * 70)
    for idx in ["HS300", "C500"]:
        if idx not in all_results or not all_results[idx]:
            continue
        print(f"\n{idx}:")
        fwd_keys = [k for k in all_results[idx] if 'fwd' in k]
        for k in sorted(fwd_keys, key=lambda x: all_results[idx][x]['zscore_ic'], reverse=True)[:3]:
            r = all_results[idx][k]
            print(f"  {k}: IC(z)={r['zscore_ic']:+.4f}, IC(s)={r['score_ic']:+.4f}")
        
        # WLS vs OLS
        std_ic = all_results[idx].get('1_standard', {}).get('zscore_ic', 0)
        wls_ic = all_results[idx].get('2_wls', {}).get('zscore_ic', 0)
        print(f"  WLS vs OLS delta: IC(WLS)={wls_ic:+.4f} vs IC(OLS)={std_ic:+.4f} (Δ={wls_ic-std_ic:+.4f})")
        
        vol_r = all_results[idx].get('6_vol_rsrs_right', {}).get('score_ic', 0)
        std_s = all_results[idx].get('1_standard', {}).get('score_ic', 0)
        print(f"  #67 vol_rsrs_right vs Standard: IC={vol_r:+.4f} vs {std_s:+.4f}")

if __name__ == "__main__":
    main()
