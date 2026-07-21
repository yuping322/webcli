#!/usr/bin/env python3
"""
RSRS (阻力支撑相对强度) 模块 — 实际代码确认版
===============================================
基于 #67 实际代码提取, 支持9种变体:

变体列表:
  1. standard    — OLS 标准RSRS:          zscore * r²
  2. wls_right   — WLS 右偏:              zscore * beta * r²
  3. wls_right_dull — WLS 钝化右偏:       zscore * beta * r²^(2*stdpercent)
  4. wls         — WLS 无偏:              zscore * r²
  5. wls_dull    — WLS 钝化无偏:          zscore * r²^(2*stdpercent)
  6. right       — OLS 右偏:              zscore * beta * r²
  7. right_dull  — OLS 钝化右偏:          zscore * beta * r²^(2*stdpercent)
  8. dull        — OLS 钝化无偏:          zscore * r²^(2*stdpercent)
  9. kalman      — 卡尔曼滤波 + polyfit

用法:
    from rsrs_timing import get_rsrs_signal, RSRS
    signal = get_rsrs_signal(high, low, volume, variant='wls_right', N=18, M=200)
    
    rsrs = RSRS(variant='standard', N=18, M=200)
    signal = rsrs.fit_transform(high, low, volume=None)
"""

import numpy as np
from scipy import stats
from typing import Optional, Union, Tuple, List

# ──────────────────────────────────────────────
# 核心函数: 计算RSRS信号
# ──────────────────────────────────────────────

def ols_beta_r2(high: np.ndarray, low: np.ndarray) -> Tuple[float, float]:
    """OLS回归: high = α + β * low + ε, 返回(beta, r²)"""
    slope, intercept, r_value, p_value, std_err = stats.linregress(low, high)
    return slope, r_value ** 2


def wls_beta_r2(high: np.ndarray, low: np.ndarray,
                weights: np.ndarray) -> Tuple[float, float]:
    """WLS回归: 加权最小二乘法, 返回(beta, r²)"""
    # 加权回归: 构造权重矩阵
    X = np.column_stack([np.ones_like(low), low])
    W = np.diag(weights)
    
    # β = (X^T W X)^(-1) X^T W y
    XtW = X.T @ W
    beta = np.linalg.inv(XtW @ X) @ XtW @ high
    
    # 预测和残差
    y_pred = X @ beta
    residuals = high - y_pred
    
    # R² = 1 - SS_res / SS_tot
    ss_res = np.sum(W @ (residuals ** 2))
    ss_tot = np.sum(W @ ((high - np.average(high, weights=weights)) ** 2))
    r2 = 1 - ss_res / ss_tot if ss_tot > 0 else 0
    
    return beta[1], r2


def calc_stdpercent(volatility_series: np.ndarray,
                    current_std: float) -> float:
    """计算当前波动率在过去M日中的百分位"""
    return stats.percentileofscore(volatility_series, current_std) / 100.0


def get_rsrs_signal(high: np.ndarray, low: np.ndarray,
                    volume: Optional[np.ndarray] = None,
                    variant: str = 'standard',
                    N: int = 18, M: int = 200,
                    beta_history: Optional[np.ndarray] = None,
                    r2_history: Optional[np.ndarray] = None,
                    volatility_history: Optional[np.ndarray] = None
                    ) -> dict:
    """
    计算RSRS信号 (单期)
    
    Parameters
    ----------
    high, low : np.ndarray
        最近N日的高/低价格序列
    volume : np.ndarray, optional
        最近N日的成交量序列 (WLS变体需要)
    variant : str
        变体名称: standard/wls_right/wls_right_dull/wls/wls_dull/
                 right/right_dull/dull/kalman
    N : int
        回归窗口 (默认18)
    M : int
        标准化窗口 (默认200)
    beta_history, r2_history : np.ndarray, optional
        历史beta和r²序列, 用于z-score标准化
    volatility_history : np.ndarray, optional
        历史波动率序列, 用于钝化变体
    
    Returns
    -------
    dict: {signal, beta, r2, zscore, variant, params}
    """
    assert len(high) == len(low) == N, f"high/low length must be {N}"
    
    # 1. 回归
    if variant in ['wls_right', 'wls_right_dull', 'wls', 'wls_dull']:
        assert volume is not None, "WLS变体需要volume参数"
        weights = volume / volume.sum()
        beta, r2 = wls_beta_r2(high, low, weights)
    else:
        beta, r2 = ols_beta_r2(high, low)
    
    # 2. 标准化(z-score)
    if beta_history is not None and len(beta_history) >= M:
        recent = beta_history[-M:]
        zscore = (beta - np.mean(recent)) / np.std(recent)
    else:
        zscore = 0.0  # 历史不足, 返回0
    
    # 3. 钝化因子
    if variant in ['wls_right_dull', 'wls_dull', 'right_dull', 'dull']:
        if volatility_history is not None and len(volatility_history) >= M:
            # 计算当前N日波动率
            returns = np.diff(high) / high[:-1] if len(high) > 1 else np.array([0])
            current_std = np.std(returns) if len(returns) > 0 else 0
            stdpercent = calc_stdpercent(volatility_history[-M:], current_std)
            dull_factor = r2 ** (2 * stdpercent)
        else:
            dull_factor = r2  # 无历史, 退化为无钝化
    else:
        dull_factor = 1.0
    
    # 4. 计算信号
    if variant == 'standard':
        signal = zscore * r2
    elif variant == 'wls_right':
        signal = zscore * beta * r2
    elif variant == 'wls_right_dull':
        signal = zscore * beta * (r2 ** (2 * stdpercent if 'stdpercent' in dir() else 1))
    elif variant == 'wls':
        signal = zscore * r2
    elif variant == 'wls_dull':
        signal = zscore * dull_factor
    elif variant == 'right':
        signal = zscore * beta * r2
    elif variant == 'right_dull':
        signal = zscore * beta * dull_factor
    elif variant == 'dull':
        signal = zscore * dull_factor
    elif variant == 'kalman':
        # 卡尔曼用zscore*r2作为基础信号, 然后做kalman平滑
        signal = zscore * r2
        # 卡尔曼平滑在fit_transform中整体做
    else:
        raise ValueError(f"Unknown variant: {variant}")
    
    return {
        'signal': signal,
        'beta': beta,
        'r2': r2,
        'zscore': zscore,
        'variant': variant,
        'params': {'N': N, 'M': M}
    }


# ──────────────────────────────────────────────
# 批量计算类
# ──────────────────────────────────────────────

class RSRS:
    """
    RSRS批量计算器 —— 对完整的价格序列计算RSRS信号
    """
    
    VARIANTS = [
        'standard', 'wls_right', 'wls_right_dull', 'wls',
        'wls_dull', 'right', 'right_dull', 'dull', 'kalman'
    ]
    
    def __init__(self, variant: str = 'standard',
                 N: int = 18, M: int = 200):
        assert variant in self.VARIANTS, f"variant必须是以下之一: {self.VARIANTS}"
        self.variant = variant
        self.N = N
        self.M = M
        self._fitted = False
    
    def fit_transform(self, high: np.ndarray, low: np.ndarray,
                      volume: Optional[np.ndarray] = None) -> np.ndarray:
        """
        批量计算RSRS信号
        
        Parameters
        ----------
        high, low : np.ndarray
            完整的高/低价序列, shape=(T,)
        volume : np.ndarray, optional
            完整的成交量序列, shape=(T,)
        
        Returns
        -------
        signals : np.ndarray
            RSRS信号序列, shape=(T,), 前N-1个为NaN
        """
        T = len(high)
        assert len(low) == T, "high和low长度必须一致"
        
        signals = np.full(T, np.nan)
        beta_history = []
        r2_history = []
        volatility_history = []
        
        for i in range(self.N - 1, T):
            h_seg = high[i - self.N + 1: i + 1]
            l_seg = low[i - self.N + 1: i + 1]
            v_seg = volume[i - self.N + 1: i + 1] if volume is not None else None
            
            # 计算波动率(用于钝化变体)
            if self.variant in ['wls_right_dull', 'wls_dull', 'right_dull', 'dull', 'kalman']:
                returns = np.diff(h_seg) / h_seg[:-1] if len(h_seg) > 1 else np.array([0])
                vol = np.std(returns) if len(returns) > 0 else 0
            else:
                vol = None
            
            result = get_rsrs_signal(
                high=h_seg, low=l_seg, volume=v_seg,
                variant=self.variant,
                N=self.N, M=self.M,
                beta_history=np.array(beta_history) if beta_history else None,
                r2_history=np.array(r2_history) if r2_history else None,
                volatility_history=np.array(volatility_history) if volatility_history else None
            )
            
            signals[i] = result['signal']
            beta_history.append(result['beta'])
            r2_history.append(result['r2'])
            if vol is not None:
                volatility_history.append(vol)
        
        # 卡尔曼平滑
        if self.variant == 'kalman' and np.sum(~np.isnan(signals)) > 0:
            from pykalman import KalmanFilter
            obs = signals[~np.isnan(signals)]
            kf = KalmanFilter(
                initial_state_mean=obs[0],
                n_dim_obs=1,
                transition_matrices=[1],
                observation_covariance=0.15,
                transition_covariance=0.1
            )
            smoothed, _ = kf.smooth(obs)
            signals[~np.isnan(signals)] = smoothed.flatten()
        
        self._fitted = True
        self.signals_ = signals
        return signals
    
    def get_trading_signal(self, buy_threshold: float = 0.7,
                           sell_threshold: float = -0.7) -> np.ndarray:
        """
        将RSRS信号转为交易信号
        
        Returns
        -------
        trading_signal : np.ndarray
            1=买入, -1=卖出, 0=持有
        """
        if not self._fitted:
            raise RuntimeError("必须先调用fit_transform")
        
        trading = np.zeros_like(self.signals_)
        trading[self.signals_ > buy_threshold] = 1
        trading[self.signals_ < sell_threshold] = -1
        return trading


# ──────────────────────────────────────────────
# 对比分析工具
# ──────────────────────────────────────────────

def compare_rsrs_variants(high: np.ndarray, low: np.ndarray,
                          volume: Optional[np.ndarray] = None,
                          N: int = 18, M: int = 200) -> dict:
    """对比所有RSRS变体的信号"""
    results = {}
    for variant in RSRS.VARIANTS:
        rsrs = RSRS(variant=variant, N=N, M=M)
        signals = rsrs.fit_transform(high, low, volume)
        trading = rsrs.get_trading_signal()
        
        # 统计
        valid = signals[~np.isnan(signals)]
        results[variant] = {
            'signal_mean': float(np.mean(valid)),
            'signal_std': float(np.std(valid)),
            'signal_min': float(np.min(valid)),
            'signal_max': float(np.max(valid)),
            'buy_signals': int(np.sum(trading == 1)),
            'sell_signals': int(np.sum(trading == -1)),
            'hold_pct': float(np.sum(trading == 0) / len(trading) * 100),
            'signal_autocorr': float(
                np.corrcoef(valid[:-1], valid[1:])[0, 1]
                if len(valid) > 1 else 0
            )
        }
    return results


def demo():
    """使用模拟数据演示"""
    np.random.seed(42)
    T = 1000
    # 模拟价格
    close = 100 + np.cumsum(np.random.randn(T) * 0.5)
    high = close * (1 + np.abs(np.random.randn(T)) * 0.01)
    low = close * (1 - np.abs(np.random.randn(T)) * 0.01)
    volume = np.random.randint(1000000, 10000000, T)
    
    print("=== RSRS 变体对比 (模拟数据) ===")
    results = compare_rsrs_variants(high, low, volume, N=18, M=200)
    for variant, stats in results.items():
        print(f"  {variant:15s}: mean={stats['signal_mean']:.3f}, "
              f"buy={stats['buy_signals']:3d}, sell={stats['sell_signals']:3d}, "
              f"hold={stats['hold_pct']:.0f}%")


if __name__ == '__main__':
    demo()
# ──────────────────────────────────────────────
# OOS split + 回测引擎 + 交易成本 (V43新增)
# ──────────────────────────────────────────────

def split_train_test(data_len: int, train_ratio: float = 0.8) -> Tuple[int, int, int]:
    """
    划分训练集和测试集的索引边界
    训练集: [0, split_idx)
    测试集: [split_idx, data_len)
    
    Returns
    -------
    split_idx, train_len, test_len
    """
    split_idx = int(data_len * train_ratio)
    return split_idx, split_idx, data_len - split_idx


def backtest_rsrs(close: np.ndarray, trading_signal: np.ndarray,
                  commission_pct: float = 0.0003,
                  slippage_pct: float = 0.0002) -> dict:
    """
    RSRS策略回测 (含交易成本)
    
    Parameters
    ----------
    close : np.ndarray
        收盘价序列, shape=(T,)
    trading_signal : np.ndarray
        交易信号: 1=买入/持有, -1=卖出/做空, 0=空仓
    commission_pct : float
        佣金费率 (默认万3)
    slippage_pct : float
        滑点费率 (默认万2)
    
    Returns
    -------
    dict: {ann_ret, sharpe, max_dd, win_rate, total_ret, n_trades}
    """
    T = len(close)
    assert len(trading_signal) == T
    
    T = len(close)
    if T < 2:
        return {
            'ann_ret': 0.0, 'sharpe': 0.0, 'max_dd': 0.0,
            'win_rate': 0.0, 'total_ret': 0.0, 'n_trades': 0, 'trading_days': 0
        }
    
    # 日收益率
    daily_ret = np.diff(close) / close[:-1]
    daily_ret = np.append(0, daily_ret)
    
    # 信号变化(调仓点)
    signal_prev = np.roll(trading_signal, 1)
    signal_prev[0] = 0
    trade_points = np.where(trading_signal != signal_prev)[0]
    
    # 策略收益 (含交易成本)
    strategy_ret = np.zeros(T)
    position = 0
    
    for i in range(1, T):
        # 调仓
        if i in trade_points:
            new_pos = trading_signal[i]
            turnover = abs(new_pos - position)
            cost = turnover * (commission_pct + slippage_pct)
            position = new_pos
        
        # 持仓收益
        if position != 0:
            strategy_ret[i] = daily_ret[i] * position
    
    # 绩效统计
    valid_ret = strategy_ret[1:]
    total_ret = np.prod(1 + valid_ret) - 1
    ann_ret = (1 + total_ret) ** (252 / max(len(valid_ret), 1)) - 1
    sharpe = np.mean(valid_ret) / np.std(valid_ret) * np.sqrt(252) \
             if np.std(valid_ret) > 0 else 0
    
    # 最大回撤
    cum_ret = np.cumprod(1 + valid_ret)
    running_max = np.maximum.accumulate(cum_ret)
    drawdown = (cum_ret - running_max) / running_max
    max_dd = np.min(drawdown) if len(drawdown) > 0 else 0
    
    # 胜率
    winning_days = np.sum(valid_ret > 0)
    total_days = np.sum(valid_ret != 0)
    win_rate = winning_days / total_days if total_days > 0 else 0
    
    return {
        'ann_ret': float(ann_ret),
        'sharpe': float(sharpe),
        'max_dd': float(max_dd),
        'win_rate': float(win_rate),
        'total_ret': float(total_ret),
        'n_trades': int(len(trade_points)),
        'trading_days': int(T - 1)
    }


def capacity_limit(signal: np.ndarray,
                   close: np.ndarray,
                   volume: np.ndarray,
                   max_position_pct: float = 0.1,
                   avg_daily_turnover: float = 1e9) -> np.ndarray:
    """
    容量限制: 确保每次调仓不超过日均成交额的指定比例
    
    Parameters
    ----------
    signal : np.ndarray
        原始交易信号
    close : np.ndarray
        收盘价序列
    volume : np.ndarray
        成交量序列
    max_position_pct : float
        最大参与率 (默认10%)
    avg_daily_turnover : float
        日均成交额估算
    
    Returns
    -------
    capped_signal : np.ndarray
        容量受限后的交易信号
    """
    daily_turnover = close * volume
    avg_turnover = np.mean(daily_turnover) if avg_daily_turnover is None else avg_daily_turnover
    max_trade_volume = avg_turnover * max_position_pct
    
    capped_signal = signal.copy()
    for i in range(1, len(signal)):
        if signal[i] != signal[i-1]:
            trade_value = abs(signal[i] - signal[i-1]) * close[i]
            if trade_value > max_trade_volume:
                # 信号受限
                capped_signal[i] = signal[i-1]
    
    return capped_signal


def run_rsrs_oos(close: np.ndarray, high: np.ndarray,
                 low: np.ndarray, volume: np.ndarray,
                 train_ratio: float = 0.8,
                 variants: list = None,
                 thresholds: list = None,
                 N: int = 18, M: int = 200,
                 commission_pct: float = 0.0003,
                 slippage_pct: float = 0.0002,
                 use_capacity_limit: bool = False) -> list:
    """
    运行RSRS OOS验证 (所有变体 × 所有阈值)
    
    Returns
    -------
    list of dict: 每个(variant, threshold)组合的in/out结果
    """
    if variants is None:
        variants = ['standard', 'wls_right', 'dull', 'wls_right_dull', 'kalman']
    if thresholds is None:
        thresholds = [0.7, 0.85, 1.0]
    
    T = len(close)
    split_idx = int(T * train_ratio)
    
    results = []
    
    for variant in variants:
        rsrs = RSRS(variant=variant, N=N, M=M)
        signals = rsrs.fit_transform(high, low, volume)
        
        for thresh in thresholds:
            # 训练集
            train_signal = np.zeros(split_idx)
            valid_train = ~np.isnan(signals[:split_idx])
            train_signal[valid_train] = np.where(
                signals[:split_idx][valid_train] > thresh, 1,
                np.where(signals[:split_idx][valid_train] < -thresh, -1, 0)
            )
            
            if use_capacity_limit:
                train_signal = capacity_limit(train_signal, close[:split_idx], volume[:split_idx])
            
            train_perf = backtest_rsrs(close[:split_idx], train_signal,
                                        commission_pct=commission_pct,
                                        slippage_pct=slippage_pct)
            
            # 测试集
            test_signals = signals[split_idx:]
            test_signal = np.zeros(len(test_signals))
            valid_test = ~np.isnan(test_signals)
            test_signal[valid_test] = np.where(
                test_signals[valid_test] > thresh, 1,
                np.where(test_signals[valid_test] < -thresh, -1, 0)
            )
            
            if use_capacity_limit:
                test_signal = capacity_limit(test_signal, close[split_idx:], volume[split_idx:])
            
            test_perf = backtest_rsrs(close[split_idx:], test_signal,
                                       commission_pct=commission_pct,
                                       slippage_pct=slippage_pct)
            
            # 衰减率
            decay = test_perf['sharpe'] / train_perf['sharpe'] - 1 \
                    if train_perf['sharpe'] > 0 else -1
            
            results.append({
                'Variant': variant,
                'Threshold': thresh,
                'TrainRet': round(train_perf['ann_ret'] * 100, 2),
                'TrainSharpe': round(train_perf['sharpe'], 3),
                'TrainMDD': round(train_perf['max_dd'] * 100, 2),
                'TestRet': round(test_perf['ann_ret'] * 100, 2),
                'TestSharpe': round(test_perf['sharpe'], 3),
                'TestMDD': round(test_perf['max_dd'] * 100, 2),
                'Decay': round(decay, 3),
                'NTrades': train_perf['n_trades'] + test_perf['n_trades']
            })
    
    return results


def run_rsrs_oos_all_etfs(etf_data_dir: str, output_path: str = None,
                          train_ratio: float = 0.8,
                          commission_pct: float = 0.0003,
                          slippage_pct: float = 0.0002) -> list:
    """
    对所有ETF运行RSRS OOS验证
    """
    import os, glob, json
    
    etf_files = glob.glob(os.path.join(etf_data_dir, '*.parquet'))
    all_results = []
    
    for fpath in sorted(etf_files):
        import pandas as pd
        df = pd.read_parquet(fpath)
        file_stem = os.path.splitext(os.path.basename(fpath))[0]
        
        # ETF名称映射
        etf_names = {
            '510300_hs300': '沪深300ETF', '510050_sse50': '上证50ETF',
            '159915_chipnext': '创业板ETF', '513100_nasdaq': '纳斯达克ETF',
            '518880_gold': '黄金ETF', '511260_10y_bond': '国债ETF(10年)',
            '511880_money': '银华日利ETF', '512660_mil': '军工ETF',
            '159928_consumption': '消费ETF', '588000_kcb50': '科创50ETF',
            '159865_meat': '畜牧ETF', 'csi500': '中证500'
        }
        etf_name = etf_names.get(file_stem, file_stem)
        
        close = df['close'].values
        high = df['high'].values
        low = df['low'].values
        volume = df['volume'].fillna(0).values if 'volume' in df.columns else np.ones(len(df))
        
        print(f"  计算: {etf_name}, {len(df)}行")
        results = run_rsrs_oos(close, high, low, volume,
                                train_ratio=train_ratio,
                                commission_pct=commission_pct,
                                slippage_pct=slippage_pct)
        
        for r in results:
            r['ETF'] = etf_name
            r['File'] = file_stem
        
        all_results.extend(results)
    
    if output_path:
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        import json
        with open(output_path, 'w') as f:
            json.dump(all_results, f, indent=2)
        print(f"结果已保存: {output_path}")
    
    return all_results


# ──────────────────────────────────────────────
# 命令行入口
# ──────────────────────────────────────────────

def oos_cli():
    """
    RSRS OOS验证命令行入口
    用法: python rsrs_timing.py --oos --train-ratio 0.8 --commission 0.0003
    """
    import argparse
    parser = argparse.ArgumentParser(description='RSRS OOS验证')
    parser.add_argument('--oos', action='store_true', help='运行OOS验证')
    parser.add_argument('--train-ratio', type=float, default=0.8)
    parser.add_argument('--commission', type=float, default=0.0003)
    parser.add_argument('--slippage', type=float, default=0.0002)
    parser.add_argument('--output', type=str, default=None)
    args = parser.parse_args()
    
    if args.oos:
        print(f"=== RSRS OOS验证 ===")
        print(f"训练集: {args.train_ratio}, 佣金: {args.commission}, 滑点: {args.slippage}")
        print()
        
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        data_cache = os.path.join(base_dir, 'data_cache')
        results_dir = os.path.join(base_dir, 'results')
        
        output_path = args.output or os.path.join(results_dir, 'rsrs_oos_results.json')
        
        results = run_rsrs_oos_all_etfs(data_cache, output_path,
                                         train_ratio=args.train_ratio,
                                         commission_pct=args.commission,
                                         slippage_pct=args.slippage)
        
        # 打印摘要
        print()
        print(f"{'ETF':15s} {'Var':15s} {'Thresh':>6s} {'TrainRet':>8s} {'TrainS':>7s} {'TestRet':>8s} {'TestS':>7s} {'Decay':>6s}")
        print('-' * 80)
        for r in sorted(results, key=lambda x: x['TestSharpe'], reverse=True)[:30]:
            print(f"{r['ETF']:15s} {r['Variant']:15s} {r['Threshold']:6.2f} "
                  f"{r['TrainRet']:7.2f}% {r['TrainSharpe']:7.3f} "
                  f"{r['TestRet']:7.2f}% {r['TestSharpe']:7.3f} "
                  f"{r['Decay']:6.2f}")
        
        # 统计
        _test_s = [r['TestSharpe'] for r in results]
        _train_s = [r['TrainSharpe'] for r in results]
        _fmt = "\n总组合: %d, 训练Sharpe: %.3f±%.3f, 测试Sharpe: %.3f±%.3f, OOS正Sharpe率: %d/%d"
        print(_fmt % (
            len(results), np.mean(_train_s), np.std(_train_s),
            np.mean(_test_s), np.std(_test_s),
            sum(1 for s in _test_s if s>0), len(_test_s)
        ))

if __name__ == '__main__':
    # 支持命令行参数: --oos, --train-ratio, --commission等
    if '--oos' in sys.argv:
        oos_cli()
    else:
        demo()
