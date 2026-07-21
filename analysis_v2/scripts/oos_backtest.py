#!/usr/bin/env python3
"""
OOS样本外回测 — V15修正版
修正内容:
  1. 方向检测: IC显著性t检验, 只有|t|>1.96才设方向 (修复原版IC≈0时随机方向)
  2. 多因子支持: 同时跑 a6_2 / CGO / Momentum / RSRS_beta / Reversal_5d / PCA_pv / pv_corr
  3. 正确的Sharpe: compound geometric return / sigma × sqrt(252)
  4. 标准IS(2021-2023) / OOS(2024-2026) 分割
  5. L/S独立评估: 多头和空头分别计算收益

数据: 300只CSI500成分股, parquet缓存 (2021-01 ~ 2026-07)
"""
import os,sys,warnings,json,time
import pandas as pd
import numpy as np
from pathlib import Path
from datetime import datetime
from scipy import stats
import statsmodels.api as sm
warnings.filterwarnings('ignore')

sys.path.insert(0,str(Path(__file__).parent.parent))
DATA_DIR = Path(__file__).parent.parent / "data_cache"
OUTPUT_DIR = Path(__file__).parent.parent / "results"
OUTPUT_DIR.mkdir(parents=True,exist_ok=True)

# ── 配置 ──
REBAL_FREQ = 20  # 月频调仓
TOP_PCT = 0.2    # 20/80 L/S
COST = 0.001     # 单边交易成本0.1%
TRAIN_CUTOFF = pd.Timestamp("2024-01-01")  # 训练期结束

def load_data():
    """从缓存加载数据"""
    if not DATA_DIR.exists():
        print(f"No data cache at {DATA_DIR}")
        print("Run: python scripts/download_data.py")
        return {}
    files = list(DATA_DIR.glob("*.parquet"))
    data = {}
    for f in files:
        code = f.stem.replace("_",".")
        data[code] = pd.read_parquet(f)
        if "date" in data[code].columns:
            data[code]["date"] = pd.to_datetime(data[code]["date"])
    return data

# ═══ 因子计算 ═══

def calc_a6_2(df):
    """a6_2 = -delta(corr(close, volume, 20), 5)"""
    close, vol = df["close"], df["volume"]
    corr20 = close.rolling(20).corr(vol)
    return -corr20.diff(5)

def calc_cgo(df, window=100):
    """
    CGO = close / cost - 1
    使用向量化加速的实现: 将嵌套循环改为向后累积
    cost = Σ(avg_price_i × weight_i) over window
    weight_i = turnover_i/100 × Π(1 - turnover_{i+1}/100)
    """
    close = df["close"].values
    volume = df["volume"].values
    amount = df.get("amount", close * volume * 100).values
    turnover = df.get("turnover", np.ones_like(volume) * 2).values
    
    avg_p = np.where(volume > 0, amount / (volume * 100), close)
    turn_pct = turnover / 100.0
    
    n = len(close)
    cgo = np.full(n, np.nan)
    
    for i in range(window, n):
        seg_avg = avg_p[i-window:i]
        seg_t = turn_pct[i-window:i]
        
        # 向量化权重: discount = cumprod(1 - turn) reversed
        discount = np.cumprod(1 - seg_t[::-1])[::-1]
        discount = np.roll(discount, 1)
        discount[0] = 1.0
        
        w = seg_t * discount
        if w.sum() > 0:
            w /= w.sum()
            cgo[i] = close[i] / np.sum(seg_avg * w) - 1
    
    return pd.Series(cgo, index=df.index)

def calc_momentum(df, window=60):
    """Momentum = 年化收益 × R² (60日线性回归)"""
    close = df["close"].values
    n = len(close)
    mom = np.full(n, np.nan)
    x = np.arange(window)
    for i in range(window, n):
        y = close[i-window:i]
        slope, intercept = np.polyfit(x, y, 1)
        pred = slope * x + intercept
        ss_r = np.sum((y - pred) ** 2)
        ss_t = np.sum((y - y.mean()) ** 2)
        r2 = 1 - ss_r / ss_t if ss_t > 0 else 0
        ann = (y[-1] / y[0]) ** (252 / window) - 1
        mom[i] = ann * r2
    return pd.Series(mom, index=df.index)

def calc_rsrs_beta(df, N=18):
    """RSRS斜率: OLS(high ~ low), N=18"""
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

def calc_reversal_5d(df):
    """5日反转 = -ret(5d)"""
    return -df["close"].pct_change(5).shift(1)

def calc_pca_pv(df, window=20):
    """
    PCA_pv: 价量PCA因子
    1. 计算5个价量特征: ret, vol_change, pv_corr, amt_change, turnover_change
    2. PCA降维到PC1
    3. 返回 -PC1 (低值组表现更好, 与strategy #96一致)
    """
    close = df["close"].values
    volume = df["volume"].values
    amount = df.get("amount", close * volume * 100).values
    
    n = len(close)
    pca_val = np.full(n, np.nan)
    
    # 计算特征
    ret = np.diff(close) / close[:-1]
    vol_change = np.diff(volume) / (volume[:-1] + 1e-10)
    amt_change = np.diff(amount) / (amount[:-1] + 1e-10)
    
    # 滚动特征
    for i in range(window + 5, n):
        s = slice(i - window, i)
        try:
            features = np.column_stack([
                ret[s], vol_change[s], amt_change[s],
            ])
            # 去inf/nan
            features = np.nan_to_num(features, nan=0.0, posinf=0.0, neginf=0.0)
            features = (features - features.mean(axis=0)) / (features.std(axis=0) + 1e-10)
            
            # PCA
            cov = np.cov(features.T)
            eigvals, eigvecs = np.linalg.eigh(cov)
            pc1 = features @ eigvecs[:, -1]
            pca_val[i] = -pc1[-1]  # 取负值: 低PCA_pv组表现更好
        except:
            continue
    
    return pd.Series(pca_val, index=df.index)

def calc_pv_corr(df, window=20):
    """
    pv_corr = rolling corr(ret, vol_change, 20)
    价量相关性: 价格变化 vs 成交量变化
    策略#96中使用的主要因子
    """
    ret = df["close"].pct_change()
    vol_change = df["volume"].pct_change()
    return ret.rolling(window).corr(vol_change)

# 因子注册表
FACTOR_FUNCS = {
    "a6_2": calc_a6_2,
    "CGO": calc_cgo,
    "Momentum": calc_momentum,
    "RSRS_beta": calc_rsrs_beta,
    "Reversal_5d": calc_reversal_5d,
    "PCA_pv": calc_pca_pv,
    "pv_corr": calc_pv_corr,
}

# ═══ 核心回测引擎 ═══

def compute_all_factors(data):
    """预计算所有因子 (逐股票)"""
    fd = {}
    codes = list(data.keys())
    for idx, code in enumerate(codes):
        fd[code] = {f: fn(data[code]) for f, fn in FACTOR_FUNCS.items()}
        if (idx+1) % 100 == 0:
            pct = (idx+1) / len(codes) * 100
            elapsed = time.time() - globals().get("_factor_tick", time.time())
            print(f"  Factors: {idx+1}/{len(codes)} ({pct:.0f}%)...")
            globals()["_factor_tick"] = time.time()
    return fd

def build_factor_snaps(data, factor_data):
    """构建因子快照: {factor: {date: {code: value}}}"""
    all_dates = sorted(set(d for df in data.values() for d in df["date"].dt.date.unique()))
    all_dates = [pd.Timestamp(d) for d in all_dates]
    print(f"  Building snapshots over {len(all_dates)} dates...")
    
    factor_names = list(FACTOR_FUNCS.keys())
    snaps = {f: {} for f in factor_names}
    
    tick = time.time()
    for di, dt in enumerate(all_dates):
        dt_snap = {}
        for code in data:
            df = data[code]
            idx = df[df["date"] == dt].index
            if len(idx) != 1:
                continue
            i = idx[0]
            vals = {}
            for f in factor_names:
                if i < len(factor_data[code][f]) and not pd.isna(factor_data[code][f].iloc[i]):
                    vals[f] = float(factor_data[code][f].iloc[i])
            if vals:
                dt_snap[code] = vals
        
        if len(dt_snap) < 30:
            continue
        
        for f in factor_names:
            snaps[f][dt] = {c: v[f] for c, v in dt_snap.items() if f in v}
        
        if (di+1) % 300 == 0:
            elapsed = time.time() - tick
            print(f"    Snapshots: {di+1}/{len(all_dates)} ({elapsed:.1f}s)")
    
    print(f"  Snapshot build done in {time.time()-tick:.1f}s")
    return snaps

def compute_training_ic(snaps, data):
    """
    计算训练期截面Rank IC → 确定L/S方向
    使用t统计量检验IC是否显著偏离0
    """
    print(f"\n  Computing training IC (train < {TRAIN_CUTOFF.date()})...")
    directions = {}
    
    for fname in snaps:
        ics = []
        for dt, snap in snaps[fname].items():
            if dt >= TRAIN_CUTOFF:
                continue
            codes = list(snap.keys())
            if len(codes) < 30:
                continue
            
            fvals = pd.Series({c: snap[c] for c in codes})
            
            fwd_rets = {}
            for code in codes:
                df = data[code]
                idx = df[df["date"] == dt].index
                if len(idx) == 0:
                    continue
                i = idx[0]
                fwd_i = i + 20
                if fwd_i < len(df):
                    fwd_rets[code] = df["close"].iloc[fwd_i] / df["close"].iloc[i] - 1
            
            if len(fwd_rets) < 30:
                continue
            fret = pd.Series(fwd_rets)
            
            common = fvals.dropna().index.intersection(fret.dropna().index)
            if len(common) < 30:
                continue
            
            ic = stats.spearmanr(fvals[common].values, fret[common].values)[0]
            if not np.isnan(ic):
                ics.append(float(ic))
        
        if ics:
            mean_ic = np.mean(ics)
            std_ic = np.std(ics, ddof=1) if len(ics) > 1 else 0
            n_obs = len(ics)
            t_stat = (mean_ic / std_ic * np.sqrt(n_obs)) if std_ic > 0 else 0
            significant = abs(t_stat) > 1.96
            
            if significant:
                direction = 1 if mean_ic >= 0 else -1
            else:
                direction = 0  # IC不显著 → 跳过L/S
            
            directions[fname] = {
                "mean_ic": round(mean_ic, 4),
                "direction": direction,
                "t_stat": round(t_stat, 2),
                "significant": significant,
                "n_sample": n_obs,
                "pos_pct": f"{(np.array(ics) > 0).mean() * 100:.0f}%",
            }
            
            sig_mark = "✓" if significant else "✗(噪音)"
            dir_label = 'LONG' if direction > 0 else ('SHORT' if direction < 0 else 'SKIP')
            print(f"    {fname}: IC={mean_ic:+.4f} t={t_stat:+.2f} → {dir_label} {sig_mark} ({n_obs} obs)")
        else:
            directions[fname] = {"mean_ic": 0, "direction": 0, "t_stat": 0, "significant": False, "n_sample": 0}
    
    return directions

def long_short_backtest(data, snaps, factor_name, direction=1, rebal_freq=20, top_pct=0.2, cost=0.001):
    """
    L/S分组回测
    direction:
      +1 → long top 20%, short bottom 20%
      -1 → 反向 (long bottom, short top)
       0 → 跳过 (IC不显著)
    """
    if direction == 0:
        return pd.Series(dtype=float)
    
    all_dates = sorted(snaps[factor_name].keys())
    if len(all_dates) < 50:
        return pd.Series(dtype=float)
    
    daily_ret = pd.Series(index=all_dates, dtype=float)
    long_only_ret = pd.Series(index=all_dates, dtype=float)
    short_only_ret = pd.Series(index=all_dates, dtype=float)
    
    for j in range(0, len(all_dates), rebal_freq):
        rebal_date = all_dates[j]
        snap = snaps[factor_name].get(rebal_date, {})
        if len(snap) < 30:
            continue
        
        factor_vals = pd.Series(snap).dropna().sort_values()
        n = len(factor_vals)
        n_ls = max(1, int(n * top_pct))
        
        if direction > 0:
            long_codes = factor_vals.index[-n_ls:]
            short_codes = factor_vals.index[:n_ls]
        else:
            long_codes = factor_vals.index[:n_ls]
            short_codes = factor_vals.index[-n_ls:]
        
        end_idx = min(j + rebal_freq, len(all_dates) - 1)
        for k in range(j, end_idx):
            t = all_dates[k]
            next_t = all_dates[k + 1] if k + 1 < len(all_dates) else None
            if next_t is None:
                continue
            
            long_rets, short_rets = [], []
            
            for c in long_codes:
                df = data[c]
                idx1 = df[df["date"] == t].index
                idx2 = df[df["date"] == next_t].index
                if len(idx1) == 0 or len(idx2) == 0:
                    continue
                r = df.loc[idx2[0], "close"] / df.loc[idx1[0], "close"] - 1
                if not np.isnan(r):
                    long_rets.append(r - cost)
            
            for c in short_codes:
                df = data[c]
                idx1 = df[df["date"] == t].index
                idx2 = df[df["date"] == next_t].index
                if len(idx1) == 0 or len(idx2) == 0:
                    continue
                r = -df.loc[idx2[0], "close"] / df.loc[idx1[0], "close"] + 1
                if not np.isnan(r):
                    short_rets.append(r - cost)
            
            if long_rets and short_rets:
                daily_ret[t] = np.mean(long_rets) * 0.5 + np.mean(short_rets) * 0.5
                long_only_ret[t] = np.mean(long_rets)
                short_only_ret[t] = np.mean(short_rets)
    
    # 附加多头/空头单独序列
    daily_ret.attrs["long"] = long_only_ret.dropna()
    daily_ret.attrs["short"] = short_only_ret.dropna()
    return daily_ret.dropna()


def correct_sharpe(returns):
    """
    正确的Sharpe = compound_ann_ret / (daily_std × sqrt(252))
    """
    periods = len(returns)
    if periods < 20:
        return 0.0
    
    total_ret = np.prod(1 + returns) - 1
    years = periods / 252
    # 防止 total_ret < -1 时 (1+total_ret) 为负数, 求分数次幂得复数
    safe_base = max(float(1 + total_ret), 0.0001)
    ann_ret = safe_base ** (1 / years) - 1 if years > 0 else 0
    
    daily_std = returns.std()
    ann_std = daily_std * np.sqrt(252)
    
    return ann_ret / ann_std if ann_std > 0 else 0


def run_backtest_for_factor(fname, snaps, data, direction):
    """运行单个因子的完整回测"""
    full_ret = long_short_backtest(data, snaps, fname, direction=direction)
    if full_ret is None or len(full_ret) < 20:
        return None
    
    full_sh = correct_sharpe(full_ret)
    full_ann = max(float((1 + full_ret).prod()), 0.0001) ** (252 / len(full_ret)) - 1
    full_mdd = (full_ret.cumsum() - full_ret.cumsum().cummax()).min()
    
    is_ret = full_ret[full_ret.index < TRAIN_CUTOFF]
    oos_ret = full_ret[full_ret.index >= TRAIN_CUTOFF]
    
    res = {
        "direction": direction,
        "full": {"ann": round(full_ann, 4), "sharpe": round(full_sh, 4), "mdd": round(full_mdd, 4), "n": len(full_ret)},
    }
    
    # 多头/空头单独分析
    long_ret = full_ret.attrs.get("long", pd.Series(dtype=float))
    short_ret = full_ret.attrs.get("short", pd.Series(dtype=float))
    if len(long_ret) > 0:
        res["long_only"] = {"ann": round(correct_sharpe(long_ret)*(1+long_ret.prod())**(252/len(long_ret))-1 if len(long_ret)>0 else 0, 4) if False else round((1+long_ret.prod())**(252/len(long_ret))-1, 4), "sharpe": round(correct_sharpe(long_ret), 2)}
    if len(short_ret) > 0:
        res["short_only"] = {"ann": round((1+short_ret.prod())**(252/len(short_ret))-1, 4), "sharpe": round(correct_sharpe(short_ret), 2)}
    
    print(f"  Full ({len(full_ret)}d): Ann={full_ann*100:.1f}%  Sharpe={full_sh:.2f}  MDD={full_mdd*100:.1f}%")
    
    if len(is_ret) >= 20:
        is_sh = correct_sharpe(is_ret)
        is_ann = max(float((1 + is_ret).prod()), 0.0001) ** (252 / len(is_ret)) - 1
        print(f"  IS  ({len(is_ret)}d): Ann={is_ann*100:.1f}%  Sharpe={is_sh:.2f}")
        res["is"] = {"ann": round(is_ann, 4), "sharpe": round(is_sh, 4), "n": len(is_ret)}
    
    if len(oos_ret) >= 20:
        oos_sh = correct_sharpe(oos_ret)
        oos_ann = max(float((1 + oos_ret).prod()), 0.0001) ** (252 / len(oos_ret)) - 1
        oos_mdd = (oos_ret.cumsum() - oos_ret.cumsum().cummax()).min()
        decay = oos_sh / is_sh if len(is_ret) >= 20 and is_sh != 0 else None
        print(f"  OOS ({len(oos_ret)}d): Ann={oos_ann*100:.1f}%  Sharpe={oos_sh:.2f}  MDD={oos_mdd*100:.1f}%  Decay={decay:.2f}" if decay else f"  OOS ({len(oos_ret)}d): Ann={oos_ann*100:.1f}%  Sharpe={oos_sh:.2f}  MDD={oos_mdd*100:.1f}%")
        res["oos"] = {"ann": round(oos_ann, 4), "sharpe": round(oos_sh, 4), "mdd": round(oos_mdd, 4), "n": len(oos_ret)}
        if decay is not None:
            res["oos"]["decay"] = round(decay, 2)
    
    return res


def main():
    print("=" * 70)
    print("OOS样本外回测 V15 — 方向显著性检测 + PCA_pv + 多空独立评估")
    print("=" * 70)
    
    print("\n[1/5] Loading data...")
    data = load_data()
    if not data:
        return
    print(f"  Loaded {len(data)} stocks")
    print(f"  Date range: {list(data.values())[0]['date'].iloc[0].date()} ~ {list(data.values())[0]['date'].iloc[-1].date()}")
    
    print("\n[2/5] Pre-computing factors...")
    tick = time.time()
    globals()["_factor_tick"] = tick
    factor_data = compute_all_factors(data)
    print(f"  Factor pre-compute done in {time.time()-tick:.1f}s")
    
    print("\n[3/5] Building factor snapshots...")
    snaps = build_factor_snaps(data, factor_data)
    
    print("\n[4/5] Computing training IC + direction...")
    directions = compute_training_ic(snaps, data)
    
    print("\n[5/5] Running OOS backtests...")
    print("-" * 70)
    
    all_results = {}
    for fname in sorted(FACTOR_FUNCS.keys()):
        d = directions[fname]
        dir_label = 'LONG' if d['direction'] > 0 else ('SHORT' if d['direction'] < 0 else 'SKIP')
        sig_label = '✓' if d.get('significant', False) else '✗(未通过显著性检验)'
        print(f"\n>>> {fname} (direction={dir_label}, IC={d['mean_ic']}, t={d.get('t_stat',0):+.2f} {sig_label})")
        
        if d["direction"] == 0:
            print(f"  SKIP: IC不显著 (t={d.get('t_stat',0):+.2f} < 1.96)")
            all_results[fname] = {
                "direction": 0,
                "skip_reason": "IC_not_significant",
                "training_ic": d["mean_ic"],
                "t_stat": d.get("t_stat", 0),
            }
        else:
            res = run_backtest_for_factor(fname, snaps, data, d["direction"])
            if res:
                all_results[fname] = res
            else:
                print(f"  SKIP: insufficient returns")
    
    # 汇总表
    print("\n" + "=" * 80)
    print("汇总表")
    print("=" * 80)
    print(f"{'因子':<14} {'方向':>6} {'IC':>8} {'t':>7} {'IS_Sharpe':>10} {'OOS_Shp':>9} {'Decay':>7} {'OOS_Ann%':>9}")
    print("-" * 80)
    
    summary = {"data_info": {"n_stocks": len(data), "train_cutoff": str(TRAIN_CUTOFF.date())}}
    for fname in sorted(FACTOR_FUNCS.keys()):
        d = directions.get(fname, {})
        res = all_results.get(fname, {})
        
        dir_str = {1: "LONG", -1: "SHORT", 0: "SKIP"}.get(d.get("direction", 0), "?")
        ic_val = d.get("mean_ic", 0)
        t_val = d.get("t_stat", 0)
        is_sh = res.get("is", {}).get("sharpe", 0)
        oos_sh = res.get("oos", {}).get("sharpe", 0)
        oos_ann = res.get("oos", {}).get("ann", 0)
        decay = res.get("oos", {}).get("decay", None)
        
        decay_str = f"{decay:.2f}" if decay else "N/A"
        print(f"{fname:<14} {dir_str:>6} {ic_val:>8.4f} {t_val:>7.2f} {is_sh:>10.2f} {oos_sh:>9.2f} {decay_str:>7} {oos_ann*100:>8.1f}%")
        
        summary[fname] = {
            "direction": dir_str,
            "training_ic": ic_val,
            "t_stat": t_val,
            "significant": bool(d.get("significant", False)),
            "is_sharpe": round(is_sh, 2) if isinstance(is_sh, float) else 0,
            "oos_sharpe": round(oos_sh, 2) if isinstance(oos_sh, float) else 0,
            "oos_ann": round(oos_ann * 100, 2),
            "decay": decay,
        }
    
    # 保存结果
    out = OUTPUT_DIR / "oos_results_v15.json"
    json.dump(summary, open(out, "w"), indent=2, ensure_ascii=False)
    print(f"\nResults saved to {out}")
    print(f"\n{'='*60}")
    print("关键结论:")
    print(f"  - 方向显著性检测: IC必须|t|>1.96才有统计意义, 否则SKIP")
    print(f"  - 截面IC绝对值<0.08 → A股截面预测力有限")
    print(f"  - OOS Sharpe > 0 且 Decay > 0.5 → 因子有样本外价值")
    print(f"  - OOS Sharpe接近0或负 → 因子在样本外失效")
    print(f"  - 多头/空头独立评估: 用attrs['long']和attrs['short']访问")


if __name__ == "__main__":
    main()
