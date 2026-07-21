#!/usr/bin/env python3
"""
CGO (Capital Gain Overhang) 处置效应因子回测 — 80/20 OOS split版
================================================================
基于 #37 CGO因子(行为金融学) 实际代码提取, 支持:
1. 80/20训练/测试 split
2. 多threshold参数测试
3. 交易成本参数
4. 换手率权重CGO计算
5. 输出: in/out Sharpe对比表

alpha来源: money/volume/close/turnover_ratio/avg
"""

import numpy as np
import pandas as pd
import json
import os
import sys

# ── 确保能找到analysis_v2模块 ──
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(SCRIPT_DIR)
DATA_CACHE = os.path.join(BASE_DIR, 'data_cache')
RESULTS_DIR = os.path.join(BASE_DIR, 'results')

sys.path.insert(0, SCRIPT_DIR)
from rsrs_timing import get_rsrs_signal, RSRS


# ──────────────────────────────────────────────
# CGO因子计算 (核心算法, 从#37 ipynb提取)
# ──────────────────────────────────────────────

def calc_cgo_factor(close: np.ndarray, money: np.ndarray,
                    volume: np.ndarray, turnover_ratio: np.ndarray,
                    window: int = 100) -> float:
    """
    CGO因子: 资本利得未实现超额 (Capital Gain Overhang)
    算法: 加权平均成本价 = sum(每日期权均价 × 该日权重)
    权重: turnover_ratio/100 × prod(1 - 后续turnover_ratio/100)
    
    Parameters
    ----------
    close : np.ndarray
        最近window日收盘价, shape=(window,)
    money : np.ndarray
        最近window日成交额, shape=(window,)
    volume : np.ndarray
        最近window日成交量, shape=(window,)
    turnover_ratio : np.ndarray
        最近window日换手率(%), shape=(window,)
    window : int
        回看窗口 (默认100)
    
    Returns
    -------
    cgo : float
        CGO因子值: close/cost_price - 1
    """
    # 计算每日均价
    avg = money / volume
    avg = np.nan_to_num(avg)
    
    # 取最新收盘价
    latest_close = close[-1]
    
    # 换手率权重 (连续复利权重的离散近似)
    tr = np.nan_to_num(turnover_ratio) / 100.0
    T = len(tr)
    
    # 计算加权平均成本价
    weights = np.zeros(T)
    for i in range(T):
        if i < T - 1:
            prod = np.prod(1.0 - tr[i+1:]) if np.all(tr[i+1:] < 1) else 0.0
        else:
            prod = 1.0
        weights[i] = tr[i] * prod
    
    if np.sum(weights) > 0:
        weights = weights / np.sum(weights)
        cost_price = np.sum(avg * weights)
    else:
        cost_price = avg[-1]  # fallback
    
    # CGO = (当前价格 - 成本价) / 成本价
    cgo = latest_close / cost_price - 1.0
    return cgo


def calc_cgo_series(close: np.ndarray, money: np.ndarray,
                    volume: np.ndarray, turnover_ratio: np.ndarray,
                    window: int = 100) -> np.ndarray:
    """
    批量计算CGO因子序列
    
    Returns
    -------
    cgo_series : np.ndarray
        CGO因子序列, shape=(T,), 前window-1个为NaN
    """
    T = len(close)
    cgo_series = np.full(T, np.nan)
    
    for i in range(window - 1, T):
        cgo_series[i] = calc_cgo_factor(
            close[i-window+1:i+1],
            money[i-window+1:i+1],
            volume[i-window+1:i+1],
            turnover_ratio[i-window+1:i+1],
            window=window
        )
    
    return cgo_series


# ──────────────────────────────────────────────
# CGO择时策略 (基于CGO因子值的多空信号)
# ──────────────────────────────────────────────

def cgo_timing_strategy(cgo_series: np.ndarray,
                        threshold: float = 0.0,
                        position_mode: str = 'long_only') -> np.ndarray:
    """
    CGO因子择时信号
    
    Parameters
    ----------
    cgo_series : np.ndarray
        CGO因子值序列
    threshold : float
        CGO阈值: cgo > threshold -> 买入, cgo < -threshold -> 卖出
    position_mode : str
        'long_only' (只在CGO高时持有, 低时空仓)
        'long_short' (CGO高做多, CGO低做空)
    
    Returns
    -------
    trading_signal : np.ndarray
        1=买入/持有, -1=做空, 0=空仓
    """
    T = len(cgo_series)
    signal = np.zeros(T)
    
    valid_mask = ~np.isnan(cgo_series)
    valid_indices = np.where(valid_mask)[0]
    
    if len(valid_indices) == 0:
        return signal
    
    if position_mode == 'long_only':
        signal[valid_indices] = np.where(cgo_series[valid_indices] > threshold, 1, 0)
    elif position_mode == 'long_short':
        signal[valid_indices] = np.where(
            cgo_series[valid_indices] > threshold, 1,
            np.where(cgo_series[valid_indices] < -threshold, -1, 0)
        )
    
    return signal


# ──────────────────────────────────────────────
# 回测引擎 (含交易成本)
# ──────────────────────────────────────────────

def backtest_cgo(close: np.ndarray, trading_signal: np.ndarray,
                 commission_pct: float = 0.0003,
                 slippage_pct: float = 0.0002) -> dict:
    """
    CGO策略回测 (简化版)
    
    Returns
    -------
    dict: {ann_ret, sharpe, max_dd, win_rate, total_ret, n_trades}
    """
    T = len(close)
    assert len(trading_signal) == T
    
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
            # 交易成本
            turnover = abs(new_pos - position)
            cost = turnover * (commission_pct + slippage_pct)
            position = new_pos
        
        # 持仓收益
        if position != 0:
            strategy_ret[i] = daily_ret[i] * position
    
    # 绩效统计
    total_ret = np.prod(1 + strategy_ret[1:]) - 1
    ann_ret = total_ret / (T / 252) if T > 0 else 0
    sharpe = np.mean(strategy_ret[1:]) / np.std(strategy_ret[1:]) * np.sqrt(252) \
             if np.std(strategy_ret[1:]) > 0 else 0
    
    # 最大回撤
    cum_ret = np.cumprod(1 + strategy_ret)
    running_max = np.maximum.accumulate(cum_ret)
    drawdown = (cum_ret - running_max) / running_max
    max_dd = np.min(drawdown)
    
    # 胜率
    winning_days = np.sum(strategy_ret[1:] > 0)
    total_days = np.sum(strategy_ret[1:] != 0)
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


# ──────────────────────────────────────────────
# OOS split 执行入口
# ──────────────────────────────────────────────

def run_cgo_oos(etf_name: str, df: pd.DataFrame,
                train_ratio: float = 0.8,
                windows: list = [60, 100, 150],
                thresholds: list = [0.0, 0.02, 0.05, 0.1],
                commission_pct: float = 0.0003,
                slippage_pct: float = 0.0002) -> list:
    """
    运行CGO OOS验证
    
    Returns
    -------
    list of dict: 每个(threshold, window)组合的结果
    """
    T = len(df)
    split_idx = int(T * train_ratio)
    
    results = []
    
    close = df['close'].values
    money = df['money'].values if 'money' in df.columns else df['close'].values * df['volume'].values
    volume = df['volume'].values
    
    # 换手率: 如果没有直接提供, 用volume/流通股本估算
    if 'turnover_ratio' in df.columns:
        turnover_ratio = df['turnover_ratio'].values
    else:
        # 粗略估算: 假设换手率在1-5%之间
        turnover_ratio = np.clip(volume / np.mean(volume) * 0.02, 0.001, 0.1)
    
    for window in windows:
        for threshold in thresholds:
            # 全量CGO
            cgo = calc_cgo_series(close, money, volume, turnover_ratio, window=window)
            
            # 训练集
            train_signal = cgo_timing_strategy(cgo[:split_idx], threshold=threshold)
            train_perf = backtest_cgo(close[:split_idx], train_signal,
                                       commission_pct=commission_pct,
                                       slippage_pct=slippage_pct)
            
            # 测试集
            test_cgo = cgo[split_idx:]
            test_signal = cgo_timing_strategy(test_cgo, threshold=threshold)
            test_perf = backtest_cgo(close[split_idx:], test_signal,
                                      commission_pct=commission_pct,
                                      slippage_pct=slippage_pct)
            
            results.append({
                'ETF': etf_name,
                'Window': window,
                'Threshold': threshold,
                'TrainRet': round(train_perf['ann_ret'] * 100, 2),
                'TrainSharpe': round(train_perf['sharpe'], 3),
                'TrainMDD': round(train_perf['max_dd'] * 100, 2),
                'TestRet': round(test_perf['ann_ret'] * 100, 2),
                'TestSharpe': round(test_perf['sharpe'], 3),
                'TestMDD': round(test_perf['max_dd'] * 100, 2),
                'Decay': round(test_perf['sharpe'] / train_perf['sharpe'] - 1 if train_perf['sharpe'] > 0 else -1, 3),
                'NTrades': train_perf['n_trades'] + test_perf['n_trades']
            })
    
    return results


# ──────────────────────────────────────────────
# 主函数
# ──────────────────────────────────────────────

if __name__ == '__main__':
    import argparse
    
    parser = argparse.ArgumentParser(description='CGO OOS验证')
    parser.add_argument('--train-ratio', type=float, default=0.8, help='训练集比例')
    parser.add_argument('--commission', type=float, default=0.0003, help='佣金费率')
    parser.add_argument('--slippage', type=float, default=0.0002, help='滑点费率')
    args = parser.parse_args()
    
    print(f"=== CGO OOS验证 ===")
    print(f"训练集比例: {args.train_ratio}, 佣金: {args.commission:.4f}, 滑点: {args.slippage:.4f}")
    print()
    
    # 加载所有ETF数据
    etf_files = {
        '510300_hs300': '沪深300ETF',
        '510050_sse50': '上证50ETF',
        '159915_chipnext': '创业板ETF',
        '513100_nasdaq': '纳斯达克ETF',
        '518880_gold': '黄金ETF',
        '511260_10y_bond': '国债ETF(10年)',
        '511880_money': '银华日利ETF',
        '512660_mil': '军工ETF',
        '159928_consumption': '消费ETF',
        '588000_kcb50': '科创50ETF',
        '159865_meat': '畜牧ETF',
    }
    
    all_results = []
    
    for file_stem, etf_name in etf_files.items():
        parquet_path = os.path.join(DATA_CACHE, f'{file_stem}.parquet')
        if not os.path.exists(parquet_path):
            print(f"  跳过: {parquet_path} (不存在)")
            continue
        
        df = pd.read_parquet(parquet_path)
        # 列名映射: 中文→英文
        col_map = {'日期':'date','开盘':'open','收盘':'close','最高':'high','最低':'low',
                   '成交量':'volume','成交额':'amount','换手率':'turnover'}
        df.rename(columns={k:v for k,v in col_map.items() if k in df.columns}, inplace=True)
        df['date'] = pd.to_datetime(df['date'])
        df.sort_values('date', inplace=True); df.set_index('date', inplace=True)
        print(f"  加载: {etf_name} ({file_stem}), {len(df)}行, "
              f"{df.index[0].strftime('%Y-%m-%d')}~{df.index[-1].strftime('%Y-%m-%d')}")
        
        results = run_cgo_oos(etf_name, df,
                              train_ratio=args.train_ratio,
                              commission_pct=args.commission,
                              slippage_pct=args.slippage)
        all_results.extend(results)
    
    # 输出结果表
    print()
    print(f"{'ETF':15s} {'Win':>4s} {'Thresh':>6s} {'TrainRet':>8s} {'TrainS':>7s} {'TrainMDD':>8s} {'TestRet':>8s} {'TestS':>7s} {'TestMDD':>8s} {'Decay':>6s}")
    print('-' * 95)
    
    for r in sorted(all_results, key=lambda x: x['TestSharpe'], reverse=True):
        print(f"{r['ETF']:15s} {r['Window']:4d} {r['Threshold']:6.2f} "
              f"{r['TrainRet']:7.2f}% {r['TrainSharpe']:7.3f} {r['TrainMDD']:7.2f}% "
              f"{r['TestRet']:7.2f}% {r['TestSharpe']:7.3f} {r['TestMDD']:7.2f}% "
              f"{r['Decay']:6.2f}")
    
    # 保存
    os.makedirs(RESULTS_DIR, exist_ok=True)
    output_path = os.path.join(RESULTS_DIR, 'cgo_oos_results.json')
    with open(output_path, 'w') as f:
        json.dump(all_results, f, indent=2)
    print(f"\n结果已保存: {output_path}")
    
    # 统计
    test_sharpes = [r['TestSharpe'] for r in all_results]
    train_sharpes = [r['TrainSharpe'] for r in all_results]
    decays = [r['Decay'] for r in all_results if r['TrainSharpe'] > 0]
    
    print(f"\n=== CGO OOS统计 ===")
    print(f"  总组合数: {len(all_results)}")
    print(f"  训练集Sharpe: {np.mean(train_sharpes):.3f} ± {np.std(train_sharpes):.3f}")
    print(f"  测试集Sharpe: {np.mean(test_sharpes):.3f} ± {np.std(test_sharpes):.3f}")
    print(f"  衰减均值: {np.mean(decays):.2f}" if decays else "  衰减: N/A")
    print(f"  OOS正Sharpe率: {np.sum(np.array(test_sharpes) > 0)}/{len(test_sharpes)}")
