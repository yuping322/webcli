# -*- coding: utf-8 -*-
"""
风险平价 (Risk Parity) 可复用模块

来源: #07 股债波动平衡 (聚宽社区)
算法: weight = (1/vol²) / sum(1/vol²), 3σ截尾

依赖: numpy (JQ内置)
"""

import numpy as np
import math


def calc_volatility(returns: np.ndarray, window: int = 40, winsorize: float = 3.0) -> float:
    """计算波动率(年化%)
    
    参数:
        returns: 日收益率序列
        window: 滚动窗口, 用于截断
        winsorize: 截断倍数(σ)
    
    返回:
        年化波动率(%)
    """
    if len(returns) < 2:
        return float('nan')
    
    # 3σ截尾
    mean = np.mean(returns)
    std = np.std(returns)
    clipped = np.clip(returns, mean - winsorize * std, mean + winsorize * std)
    
    volatility = np.std(clipped) * math.sqrt(250) * 100
    return volatility


def calc_downside_volatility(returns: np.ndarray, window: int = 40, winsorize: float = 3.0) -> float:
    """计算下行波动率(仅负收益率)
    
    参数:
        returns: 日收益率序列
        window: 滚动窗口
        winsorize: 截断倍数(σ)
    
    返回:
        年化下行波动率(%)
    """
    neg_rets = returns[returns < 0]
    if len(neg_rets) < 2:
        return calc_volatility(returns, window, winsorize)
    
    mean = np.mean(neg_rets)
    std = np.std(neg_rets)
    clipped = np.clip(neg_rets, mean - winsorize * std, mean + winsorize * std)
    
    return np.std(clipped) * math.sqrt(250) * 100


def risk_parity_weights(
    prices: dict,
    method: str = "vol",
    vol_window: int = 40,
    winsorize: float = 3.0,
    min_weight: float = 0.0,
    max_weight: float = 1.0,
) -> dict:
    """计算风险平价权重 (JQ版, 输入为price dict)
    
    参数:
        prices: {code: np.array(close_prices)}
        method: "vol" | "downside_vol"
        vol_window: 波动率计算窗口
        winsorize: 截断倍数
        min_weight: 单资产最小权重
        max_weight: 单资产最大权重
    
    返回:
        {code: weight}
    """
    weights = {}
    total_inv_vol = 0.0
    
    for code, price_arr in prices.items():
        if len(price_arr) < 2:
            weights[code] = 0
            continue
        
        returns = np.diff(price_arr) / price_arr[:-1]
        
        if method == "downside_vol":
            vol = calc_downside_volatility(returns, vol_window, winsorize)
        else:
            vol = calc_volatility(returns, vol_window, winsorize)
        
        if vol <= 0 or math.isnan(vol):
            weights[code] = 0
        else:
            inv_vol = 1.0 / (vol * vol)  # weight ∝ 1/vol²
            weights[code] = inv_vol
            total_inv_vol += inv_vol
    
    if total_inv_vol <= 0:
        n = len(prices)
        return {code: 1.0/n for code in prices}
    
    # 归一化
    raw = {code: w/total_inv_vol for code, w in weights.items()}
    
    # 约束
    constrained = {}
    remaining = 1.0
    for code in sorted(raw.keys()):
        w = max(min_weight, min(max_weight, raw[code]))
        if remaining > 0 and raw[code] > 0:
            constrained[code] = w
            remaining -= w
    
    # 将剩余权重分配给未受限资产
    if remaining > 0:
        unconstrained = [c for c in raw if constrained.get(c, 0) < max_weight and raw[c] > 0]
        if unconstrained:
            total_remaining_raw = sum(raw[c] for c in unconstrained)
            if total_remaining_raw > 0:
                for c in unconstrained:
                    constrained[c] += remaining * (raw[c] / total_remaining_raw)
    
    return constrained


def risk_parity_from_df(
    df_dict: dict,
    method: str = "vol",
    vol_window: int = 40,
    winsorize: float = 3.0,
) -> dict:
    """从DataFrame dict计算风险平价权重 (analysis_v2版)
    
    参数:
        df_dict: {code: pd.DataFrame(close列)}
        method, vol_window, winsorize: 同risk_parity_weights
    
    返回:
        {code: weight}
    """
    prices = {}
    for code, df in df_dict.items():
        if 'close' in df.columns:
            prices[code] = df['close'].values
    return risk_parity_weights(prices, method, vol_window, winsorize)
