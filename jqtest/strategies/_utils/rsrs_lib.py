# -*- coding: utf-8 -*-
"""
JQ平台 RSRS 择时可复用模块
移自 analysis_v2/scripts/rsrs_timing.py (纯numpy版, 无pykalman依赖)

用法:
    from rsrs_lib import get_signal, RSRS

    # 简单用法
    signal, score = get_signal(attribute_history('000300.XSHG', 1200, '1d', ['high','low','volume']))
    
    # 高级用法
    rsrs = RSRS(N=18, M=200, use_wls=True, right_skew=True)
    df_rsrs = rsrs.compute_series(df)
"""
import numpy as np
import pandas as pd


class RSRS:
    """
    RSRS (阻力支撑相对强度) 核心引擎
    
    标准: OLS(high ~ low) 斜率beta
    WLS: 成交量加权最小二乘
    右偏: zscore * beta * r2
    钝化: r2^(2*std_pct)
    """
    def __init__(self, N=18, M=600, use_wls=False, right_skew=False, dull=False):
        self.N = N
        self.M = M
        self.use_wls = use_wls
        self.right_skew = right_skew
        self.dull = dull
    
    def _ols_beta(self, h_seg, l_seg):
        """OLS 回归: high ~ low"""
        X = np.column_stack([np.ones(len(l_seg)), l_seg])
        beta = np.linalg.inv(X.T @ X) @ X.T @ h_seg
        resid = h_seg - X @ beta
        ss_res = np.sum(resid**2)
        ss_tot = np.sum((h_seg - h_seg.mean())**2)
        r2 = 1 - ss_res/ss_tot if ss_tot > 0 else 0
        return beta[1], r2
    
    def _wls_beta(self, h_seg, l_seg, w_seg):
        """WLS 回归: high ~ low, 成交量加权"""
        w_seg = w_seg / w_seg.sum()
        X = np.column_stack([np.ones(len(l_seg)), l_seg])
        W = np.diag(w_seg)
        beta = np.linalg.inv(X.T @ W @ X) @ X.T @ W @ h_seg
        resid = h_seg - X @ beta
        ss_res = np.sum(resid**2)
        ss_tot = np.sum((h_seg - h_seg.mean())**2)
        r2 = 1 - ss_res/ss_tot if ss_tot > 0 else 0
        return beta[1], r2
    
    def compute_series(self, df):
        """计算完整RSRS序列
        
        Args:
            df: DataFrame, 须含high/low列, 可选volume列
        
        Returns:
            DataFrame with columns: beta, r2, zscore, rsrs_score, signal
        """
        highs = df['high'].values
        lows = df['low'].values
        has_vol = 'volume' in df.columns
        volumes = df['volume'].values if has_vol else np.ones(len(df))
        n = len(highs)
        
        beta_arr = np.full(n, np.nan)
        r2_arr = np.full(n, np.nan)
        
        for i in range(self.N, n):
            try:
                if self.use_wls and has_vol:
                    w = volumes[i-self.N:i]
                    beta_arr[i], r2_arr[i] = self._wls_beta(
                        highs[i-self.N:i], lows[i-self.N:i], w)
                else:
                    beta_arr[i], r2_arr[i] = self._ols_beta(
                        highs[i-self.N:i], lows[i-self.N:i])
            except Exception:
                continue
        
        result = pd.DataFrame({'beta': beta_arr, 'r2': r2_arr}, index=df.index)
        
        # 标准分 z-score
        zscore_arr = np.full(n, np.nan)
        for i in range(self.M, n):
            seg = beta_arr[i-self.M:i]
            mu, sigma = np.nanmean(seg), np.nanstd(seg)
            if sigma > 1e-10:
                zscore_arr[i] = (beta_arr[i] - mu) / sigma
        result['zscore'] = zscore_arr
        
        # RSRS评分
        score_arr = np.full(n, np.nan)
        for i in range(n):
            z, b, r = zscore_arr[i], beta_arr[i], r2_arr[i]
            if np.isnan(z):
                continue
            if self.right_skew:
                # 右偏: zscore * beta * r2
                score = z * b * r
                if self.dull:
                    # 钝化: 乘以 (r2 ^ (2*std_pct))
                    seg = beta_arr[max(0,i-self.M):i+1]
                    seg = seg[~np.isnan(seg)]
                    if len(seg) > 1:
                        std_pct = np.std(seg) / max(abs(np.mean(seg)), 1e-10)
                        score = z * b * (max(r, 0.001) ** (2 * min(std_pct, 5)))
            else:
                if self.dull:
                    seg = beta_arr[max(0,i-self.M):i+1]
                    seg = seg[~np.isnan(seg)]
                    if len(seg) > 1:
                        std_pct = np.std(seg) / max(abs(np.mean(seg)), 1e-10)
                        score = z * (max(r, 0.001) ** (2 * min(std_pct, 5)))
                    else:
                        score = z
                else:
                    score = z
            score_arr[i] = score
        
        result['rsrs_score'] = score_arr
        
        # 信号: 简单阈值法
        result['signal'] = np.select(
            [score_arr > 0.7, score_arr < -0.7],
            [1, -1],
            default=0
        )
        return result
    
    def get_signal(self, df):
        """返回 (signal, score)"""
        s = self.compute_series(df)
        if len(s) == 0:
            return 0, 0.0
        return int(s['signal'].iloc[-1]), float(s['rsrs_score'].iloc[-1])


def get_signal(df, variant="standard", N=None, M=None):
    """统一信号接口
    
    Args:
        df: DataFrame (high/low/volume)
        variant: standard | wls | right_skew | dull_right | dull_unbiased
                 vol_rsrs_right | vol_rsrs | vol_rsrs_right_dun | vol_rsrs_dun
        N: 覆盖默认回归窗口
        M: 覆盖默认标准分窗口
    
    Returns:
        (signal, score)  tuple
    """
    configs = {
        "standard":        {"N": 18, "M": 600, "wls": False, "rs": False, "du": False},
        "wls":             {"N": 18, "M": 600, "wls": True,  "rs": False, "du": False},
        "right_skew":      {"N": 18, "M": 200, "wls": False, "rs": True,  "du": False},
        "dull_right":      {"N": 18, "M": 200, "wls": False, "rs": True,  "du": True},
        "dull_unbiased":   {"N": 16, "M": 1100,"wls": False, "rs": False, "du": True},
        "vol_rsrs_right":  {"N": 18, "M": 200, "wls": True,  "rs": True,  "du": False},
        "vol_rsrs":        {"N": 17, "M": 1300,"wls": True,  "rs": False, "du": False},
        "vol_rsrs_right_dun": {"N": 18, "M": 200, "wls": True, "rs": True, "du": True},
        "vol_rsrs_dun":    {"N": 16, "M": 1100,"wls": True,  "rs": False, "du": True},
    }
    cfg = configs.get(variant, configs["standard"])
    if N is not None: cfg["N"] = N
    if M is not None: cfg["M"] = M
    rsrs = RSRS(N=cfg["N"], M=cfg["M"], use_wls=cfg["wls"], 
                right_skew=cfg["rs"], dull=cfg["du"])
    return rsrs.get_signal(df)
