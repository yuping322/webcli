#!/usr/bin/env python3
"""
因子IC分析框架 — 截面Rank IC计算
=================================
基于实际代码阅读确认的因子定义:
  1. a6_2        — 价量背离因子 (20日价量相关性, diff=5)
  2. CGO         — 处置效应因子 (持仓成本偏离)
  3. Momentum    — 60日动量
  4. RSRS_beta   — RSRS回归斜率(截面)
  5. Reversal_5d — 5日反转
  6. PCA_pv      — PCA价量因子
  7. pv_corr     — 价量相关性

用法:
    from factor_ic import FactorIC, compute_all_factors_ic
    ic = FactorIC(price_df)
    results = ic.compute_ic_for_factor(factor_name='momentum', window=60)
"""

import numpy as np
import pandas as pd
from scipy import stats
from scipy.stats import spearmanr
from typing import Optional, Dict, List, Tuple


def calc_momentum(close: pd.Series, window: int = 60) -> pd.Series:
    """计算动量因子: 过去window日的累积收益"""
    return close.pct_change(window)


def calc_reversal(close: pd.Series, window: int = 5) -> pd.Series:
    """计算反转因子: 过去window日的负收益(反转=做多跌得多的)"""
    return -close.pct_change(window)


def calc_a6_2(close: pd.Series, volume: pd.Series,
              window: int = 20, diff: int = 5) -> pd.Series:
    """
    计算a6_2价量背离因子
    逻辑: 价量相关性 > 0 且 close > MA -> 买入
    """
    # 20日价量相关性
    corr = close.rolling(window).corr(volume)
    # 价格位置
    ma = close.rolling(window).mean()
    price_pos = close / ma - 1
    return corr * price_pos


def calc_cgo(close: pd.Series, volume: pd.Series,
             turnover: pd.Series, window: int = 100) -> pd.Series:
    """
    计算CGO处置效应因子 (简化版)
    逻辑: 加权持仓成本后, close / cost - 1
    
    完整算法见 #37 notebook:
      cost = Σ(avg_price_i × weight_i) over 100d
      weight_i = turnover_i/100 × Π(1 - turnover_{i+1}/100)
    """
    # 持仓成本: 加权均价
    avg_price = (close * volume).rolling(window).sum() / volume.rolling(window).sum()
    # 距离权重衰减
    turnover_norm = turnover / turnover.rolling(window).sum()
    weights = turnover_norm.rolling(window).apply(
        lambda x: x.iloc[-1] * np.prod(1 - x.iloc[:0:-1]) if len(x) > 1 else x.iloc[-1]
    )
    cost = (avg_price * weights).rolling(window).mean()
    return close / cost - 1


def calc_rsrs_beta(high: pd.Series, low: pd.Series,
                   window: int = 18) -> pd.Series:
    """计算RSRS回归斜率 (截面用)"""
    def _beta(h, l):
        if len(h) < window:
            return np.nan
        slope, _, _, _, _ = stats.linregress(l, h)
        return slope
    # 滚动回归
    betas = pd.Series(index=high.index, dtype=float)
    for i in range(window, len(high)+1):
        h_seg = high.iloc[i-window:i]
        l_seg = low.iloc[i-window:i]
        betas.iloc[i-1] = _beta(h_seg.values, l_seg.values)
    return betas


def calc_pca_pv(high: pd.Series, low: pd.Series,
                close: pd.Series, volume: pd.Series,
                amount: pd.Series, window: int = 20) -> pd.Series:
    """
    计算PCA价量因子 (简化版, 用滚动PCA替代)
    完整版见 #96: PCA(n_components=1).fit_transform([high,low,close,volume,amount])
    """
    def _pca_first(x):
        """对5维价量做PCA, 取第一主成分"""
        if len(x) < window:
            return np.nan
        try:
            from sklearn.decomposition import PCA
            pca = PCA(n_components=1)
            pc1 = pca.fit_transform(x.T)[:, 0]
            return pc1[-1]  # 取最新值
        except ImportError:
            return np.nan
    
    # 构造价量矩阵
    df = pd.DataFrame({
        'high': high, 'low': low,
        'close': close, 'volume': volume,
        'amount': amount
    })
    
    # 滚动PCA
    result = pd.Series(index=df.index, dtype=float)
    for i in range(window, len(df)+1):
        seg = df.iloc[i-window:i]
        try:
            from sklearn.decomposition import PCA
            pca = PCA(n_components=1)
            vals = pca.fit_transform(seg.values)[:, 0]
            result.iloc[i-1] = vals[-1]
        except Exception:
            result.iloc[i-1] = np.nan
    return -result  # 取负(PC1负值组收益最好)


def calc_pv_corr(close: pd.Series, volume: pd.Series,
                 window: int = 20) -> pd.Series:
    """计算价量相关性"""
    return close.rolling(window).corr(volume)


class FactorIC:
    """因子IC计算器"""
    
    FACTORS = {
        'momentum': calc_momentum,
        'reversal_5d': calc_reversal,
        'a6_2': calc_a6_2,
        'cgo': calc_cgo,
        'rsrs_beta': calc_rsrs_beta,
        'pca_pv': calc_pca_pv,
        'pv_corr': calc_pv_corr,
    }
    
    def __init__(self, price_df: Optional[pd.DataFrame] = None):
        """
        Parameters
        ----------
        price_df : pd.DataFrame, optional
            MultiIndex (date, stock) 的日线数据
            columns: open, close, high, low, volume, money
        """
        self.df = price_df
        self.ic_results = {}
    
    def set_data(self, df: pd.DataFrame):
        self.df = df
    
    @staticmethod
    def rank_ic(factor_values: pd.Series,
                forward_returns: pd.Series) -> float:
        """计算截面Rank IC"""
        valid = factor_values.dropna().index.intersection(
            forward_returns.dropna().index)
        if len(valid) < 30:  # 至少30个样本
            return np.nan
        f = factor_values.loc[valid]
        r = forward_returns.loc[valid]
        return spearmanr(f, r)[0]
    
    def compute_ic_for_factor(self, factor_name: str,
                              **factor_kwargs) -> Dict:
        """
        计算指定因子的截面IC序列
        
        Returns
        -------
        dict: {mean_ic, std_ic, ir, t_stat, win_rate, n_periods}
        """
        if factor_name not in self.FACTORS:
            raise ValueError(f"未知因子: {factor_name}. 可用: {list(self.FACTORS.keys())}")
        
        if self.df is None:
            return {'error': 'No data available'}
        
        ic_series = []
        
        # 按日期分组计算截面IC
        for date, cross_section in self.df.groupby(level='date'):
            # 计算因子值
            factor_fn = self.FACTORS[factor_name]
            try:
                if factor_name in ['momentum', 'reversal_5d']:
                    factor_val = factor_fn(cross_section['close'], **factor_kwargs)
                elif factor_name == 'a6_2':
                    factor_val = calc_a6_2(
                        cross_section['close'], cross_section['volume'],
                        **factor_kwargs)
                elif factor_name == 'cgo':
                    factor_val = calc_cgo(
                        cross_section['close'], cross_section['volume'],
                        cross_section.get('turnover', cross_section['volume']),
                        **factor_kwargs)
                elif factor_name == 'rsrs_beta':
                    factor_val = calc_rsrs_beta(
                        cross_section['high'], cross_section['low'],
                        **factor_kwargs)
                elif factor_name == 'pca_pv':
                    factor_val = calc_pca_pv(
                        cross_section['high'], cross_section['low'],
                        cross_section['close'], cross_section['volume'],
                        cross_section['money'],
                        **factor_kwargs)
                elif factor_name == 'pv_corr':
                    factor_val = calc_pv_corr(
                        cross_section['close'], cross_section['volume'],
                        **factor_kwargs)
                else:
                    factor_val = factor_fn(cross_section['close'], **factor_kwargs)
                
                # 未来收益
                fwd_ret = cross_section['close'].pct_change(1).shift(-1)
                
                # 计算Rank IC
                ic = self.rank_ic(factor_val, fwd_ret)
                if not np.isnan(ic):
                    ic_series.append(ic)
                    
            except Exception as e:
                continue
        
        if not ic_series:
            return {'error': 'No valid IC computed'}
        
        ic_arr = np.array(ic_series)
        n = len(ic_arr)
        mean_ic = np.mean(ic_arr)
        std_ic = np.std(ic_arr)
        ir = mean_ic / std_ic if std_ic > 0 else 0
        t_stat = mean_ic / std_ic * np.sqrt(n) if std_ic > 0 else 0
        win_rate = np.sum(ic_arr > 0) / n
        
        result = {
            'factor': factor_name,
            'mean_ic': float(mean_ic),
            'std_ic': float(std_ic),
            'ir': float(ir),
            't_stat': float(t_stat),
            'win_rate': float(win_rate),
            'n_periods': n,
            'significant': abs(t_stat) > 1.96,
        }
        
        self.ic_results[factor_name] = result
        return result
    
    def compute_all_factors(self) -> pd.DataFrame:
        """计算所有因子的IC"""
        results = []
        for fname in self.FACTORS:
            result = self.compute_ic_for_factor(fname)
            if 'error' in result:
                print(f"  {fname:12s}: ERROR - {result['error']}")
            else:
                results.append(result)
                print(f"  {fname:12s}: mean_ic={result['mean_ic']:>8.4f}  "
                      f"t={result['t_stat']:>6.2f}  "
                      f"n={result['n_periods']:>4d}  "
                      f"win={result['win_rate']:.2%}  "
                      f"sig={result['significant']}")
        return pd.DataFrame(results)


def compute_all_factors_ic(price_df: pd.DataFrame) -> pd.DataFrame:
    """便捷接口: 计算所有因子IC"""
    ic = FactorIC(price_df)
    return ic.compute_all_factors()


def demo():
    """生成模拟数据演示"""
    np.random.seed(42)
    dates = pd.date_range('2024-01-01', '2024-06-30', freq='B')
    stocks = [f'stock_{i:04d}' for i in range(100)]
    
    idx = pd.MultiIndex.from_product([dates, stocks], names=['date', 'stock'])
    n = len(idx)
    
    df = pd.DataFrame({
        'open': 100 + np.random.randn(n).cumsum() * 0.5,
        'close': 100 + np.random.randn(n).cumsum() * 0.5,
        'high': 100 + np.random.randn(n).cumsum() * 0.5 + np.abs(np.random.randn(n)),
        'low': 100 + np.random.randn(n).cumsum() * 0.5 - np.abs(np.random.randn(n)),
        'volume': np.random.randint(1e6, 1e7, n),
        'money': np.random.uniform(1e8, 1e9, n),
    }, index=idx)
    
    print("=== 因子IC分析 (模拟数据) ===")
    ic = FactorIC(df)
    results = ic.compute_all_factors()
    print(f"\n完成: {len(results)}个因子")


if __name__ == '__main__':
    demo()
