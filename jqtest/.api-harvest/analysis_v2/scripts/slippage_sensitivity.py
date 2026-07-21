#!/usr/bin/env python3
"""
滑点敏感性压力测试
===================
基于已有回测数据 + 策略类型特征, 估算不同滑点下的收益衰减

方法:
  1. 从all_backtests.json提取回测统计(slippage通常为0)
  2. 按策略类型估算换手率
  3. 计算 滑点成本 = 滑点率 × 换手率 × 2 (买卖双边)
  4. 估算 净收益 = 年化收益 - 滑点成本
  5. 测试 0.1% / 0.3% / 0.5% / 1.0% 四档滑点

数据源: all_backtests.json (873条完成回测)
"""

import json
import os
import sys
import numpy as np
from collections import defaultdict
from typing import Dict, List, Tuple

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(ROOT)), '.api-harvest')
RESULTS_DIR = os.path.join(ROOT, 'results')
os.makedirs(RESULTS_DIR, exist_ok=True)


# ──────────────────────────────────────────────
# 策略类型 → 换手率映射
# ──────────────────────────────────────────────

def estimate_turnover(backtest_name: str, strategy_name: str,
                      volatility: float, trading_days: int) -> float:
    """
    估算年化换手率(倍)
    基于策略特征 + 波动率信号
    """
    name = f"{strategy_name} {backtest_name}".lower()
    
    # 日频交易类
    if any(kw in name for kw in ['打板', '首板', '涨停', '追涨', '竞价',
                                   '短线', '连板', '龙回头', '龙虎榜']):
        return 50.0  # 日频, 平均每天换20%+
    
    if any(kw in name for kw in ['高频', 'day trading', 't0', 't+0']):
        return 80.0
    
    # 周频类
    if any(kw in name for kw in ['轮动', '动量', '趋势', 'rsrs', '小市值', '微盘']):
        if '周度' in name:
            return 24.0  # 每周换50%
        if '每日' in name:
            return 40.0  # 每天换
        if '月度' in name:
            return 12.0  # 每月换
        # 有波动率信号: 高波动->高换手
        if volatility > 0.3:
            return 20.0
        return 12.0
    
    # 月度/低频类
    if any(kw in name for kw in ['基本面', '红利', '股息', '价值投资',
                                   'fscore', 'ffscore', 'peg', '蓝筹']):
        return 6.0  # 每季调仓
    
    if any(kw in name for kw in ['etf', '指数']):
        return 10.0  # ETF轮动, 月度
    
    # 默认
    if trading_days < 250:
        return 30.0  # 短窗口→高频
    return 12.0


def slippage_cost(annual_turnover: float, slippage_rate: float) -> float:
    """
    滑点年化成本
    成本 = 换手率 × 滑点率 × 2 (双边)
    """
    return annual_turnover * slippage_rate * 2


# ──────────────────────────────────────────────
# 敏感性分析
# ──────────────────────────────────────────────

SLIPPAGE_RATES = [0.001, 0.003, 0.005, 0.01]  # 0.1%, 0.3%, 0.5%, 1.0%
BREAK_EVEN_STEPS = 20  # 盈亏平衡滑点搜索步数


def analyze_slippage_sensitivity(completed: List[Dict]) -> Dict:
    """批量滑点敏感性分析"""
    
    results = []
    for bt in completed:
        sn = bt.get('strategyName', '')
        bn = bt.get('backtestName', '')
        ann_ret = bt.get('annualizedReturns', 0)
        sharpe = bt.get('sharpe', 0)
        mdd = bt.get('maxDrawdown', 0)
        vol = bt.get('volatility', 0)
        td = bt.get('tradingDays', 0)
        win_rate = bt.get('winRate', 0)
        score = bt.get('score', 0)
        
        turnover = estimate_turnover(bn, sn, vol, td)
        
        entry = {
            'strategy_name': sn[:60],
            'backtest_name': bn[:60],
            'turnover_x': round(turnover, 1),
            'original_ann_ret': ann_ret,
            'original_sharpe': sharpe,
            'original_mdd': mdd,
            'volatility': vol,
            'win_rate': win_rate,
        }
        
        # 计算各档滑点下的净收益
        for sr in SLIPPAGE_RATES:
            cost = slippage_cost(turnover, sr)
            net_ret = ann_ret - cost
            # 净Sharpe: 假设年化波动率不变
            if vol > 0:
                net_sharpe = (net_ret - 0.02) / vol  # 假设无风险2%
            else:
                net_sharpe = 0
            entry[f'net_ret_{sr*10000:.0f}bp'] = round(net_ret, 4)
            entry[f'net_sharpe_{sr*10000:.0f}bp'] = round(net_sharpe, 4)
        
        # 盈亏平衡滑点(净收益=0时的滑点率)
        if turnover > 0:
            break_even = ann_ret / (turnover * 2)
        else:
            break_even = 0
        entry['break_even_slippage'] = round(break_even, 6)
        
        results.append(entry)
    
    return results


def aggregate_by_type(results: List[Dict]) -> Dict:
    """按策略类型聚合滑点敏感性"""
    # 用换手率聚类
    buckets = defaultdict(list)
    for r in results:
        t = r['turnover_x']
        if t >= 30:
            bucket = 'high (>30x)'
        elif t >= 15:
            bucket = 'mid (15-30x)'
        elif t >= 8:
            bucket = 'low-mid (8-15x)'
        else:
            bucket = 'low (<8x)'
        buckets[bucket].append(r)
    
    stats = {}
    for bucket, items in sorted(buckets.items()):
        stats[bucket] = {
            'count': len(items),
            'median_turnover': float(np.median([r['turnover_x'] for r in items])),
            'median_ann_ret': float(np.median([r['original_ann_ret'] for r in items])),
            'median_net_ret_30bp': float(np.median([r['net_ret_30bp'] for r in items])),
            'median_net_ret_50bp': float(np.median([r['net_ret_50bp'] for r in items])),
        'pct_unprofitable_30bp': sum(1 for r in items if r['net_ret_30bp'] <= 0) / len(items) * 100,
        'pct_unprofitable_50bp': sum(1 for r in items if r['net_ret_50bp'] <= 0) / len(items) * 100,
            'median_break_even': float(np.median([r['break_even_slippage'] for r in items])),
        }
    return stats


def find_resilient_strategies(results: List[Dict], top_n: int = 10) -> List[Dict]:
    """找到滑点韧性最强的策略: 高净收益 + 高盈亏平衡滑点"""
    scored = []
    for r in results:
        # 评分: O.5%滑点下净收益 + 盈亏平衡滑点
        score = r['net_ret_50bp'] * 0.6 + r['break_even_slippage'] * 0.4
        scored.append((score, r))
    
    scored.sort(key=lambda x: -x[0])
    return [r for _, r in scored[:top_n]]


def top_strategies_by_turnover_bucket(results: List[Dict], n: int = 3) -> Dict:
    """各换手率区间Top策略"""
    buckets = defaultdict(list)
    for r in results:
        t = r['turnover_x']
        if t >= 30: b = 'high'
        elif t >= 15: b = 'mid'
        elif t >= 8: b = 'low_mid'
        else: b = 'low'
        buckets[b].append(r)
    
    result = {}
    for b, items in buckets.items():
        items.sort(key=lambda x: -(x['net_ret_50bp']))
        result[b] = [{
            'name': i['backtest_name'],
            'turnover': i['turnover_x'],
            'ann_ret': i['original_ann_ret'],
            'net_ret_50bp': i['net_ret_50bp'],
            'break_even': i['break_even_slippage'],
        } for i in items[:n]]
    return result


def main():
    print("=" * 60)
    print("滑点敏感性压力测试")
    print("=" * 60)
    
    with open(os.path.join(DATA_DIR, 'all_backtests.json')) as f:
        data = json.load(f)
    
    completed = data['completed']
    print(f"总回测数: {len(completed)}")
    
    # 1. 批量计算
    results = analyze_slippage_sensitivity(completed)
    
    # 2. 聚合统计
    stats = aggregate_by_type(results)
    
    print("\n--- 按换手率区间聚合 ---")
    for bucket, s in stats.items():
        print(f"\n  {bucket}:")
        print(f"    回测数: {s['count']}")
        print(f"    中位数换手: {s['median_turnover']:.0f}x")
        print(f"    原始年化: {s['median_ann_ret']:.1%}")
        print(f"    净收益(30bp滑点): {s['median_net_ret_30bp']:.1%}")
        print(f"    净收益(50bp滑点): {s['median_net_ret_50bp']:.1%}")
        print(f"    亏损比例(30bp): {s['pct_unprofitable_30bp']:.0f}%")
        print(f"    亏损比例(50bp): {s['pct_unprofitable_50bp']:.0f}%")
        print(f"    中位数盈亏平衡滑点: {s['median_break_even']:.4f} ({s['median_break_even']*10000:.0f}bp)")
    
    # 3. 韧性最强策略
    resilient = find_resilient_strategies(results, 10)
    print("\n--- 滑点韧性Top 10 ---")
    for i, r in enumerate(resilient):
        print(f"  {i+1}. {r['backtest_name'][:55]:55s} "
              f"T/O={r['turnover_x']:.0f}x "
              f"ret={r['original_ann_ret']:.1%} "
              f"net_50bp={r['net_ret_50bp']:.1%} "
              f"BE_slip={r['break_even_slippage']*10000:.0f}bp")
    
    # 各区间最佳策略
    print("\n--- 各换手率区间Top 3 (5bp滑点后) ---")
    top = top_strategies_by_turnover_bucket(results, 3)
    for bucket, items in top.items():
        print(f"\n  {bucket}:")
        for i, item in enumerate(items):
            print(f"    {i+1}. {item['name'][:50]:50s} "
                  f"T/O={item['turnover']:.0f}x "
                  f"ret={item['ann_ret']:.1%}→{item['net_ret_50bp']:.1%}")
    
    # 4. 汇总
    print("\n--- 整体结论 ---")
    all_break_even = [r['break_even_slippage'] for r in results]
    print(f"  中位数盈亏平衡滑点: {np.median(all_break_even)*10000:.0f}bp")
    print(f"  87.5%策略盈亏平衡滑点: {np.percentile(all_break_even, 12.5)*10000:.0f}bp (12.5%分位)")
    
    high_turnover_count = sum(1 for r in results if r['turnover_x'] >= 20)
    print(f"  高换手策略(≥20x): {high_turnover_count}/{len(results)} ({high_turnover_count/len(results)*100:.0f}%)")
    
    zero_break_even = sum(1 for r in results if r['break_even_slippage'] <= 0.001)
    print(f"  盈亏平衡<1bp: {zero_break_even}/{len(results)} ({zero_break_even/len(results)*100:.0f}%)")
    
    ann_ret_values = [r['original_ann_ret'] for r in results]
    net_ret_30bp = [r['net_ret_30bp'] for r in results]
    net_ret_50bp = [r['net_ret_50bp'] for r in results]
    print(f"  原始年化中位数: {np.median(ann_ret_values):.1%}")
    print(f"  净收益(30bp)中位数: {np.median(net_ret_30bp):.1%}")
    print(f"  净收益(50bp)中位数: {np.median(net_ret_50bp):.1%}")
    
    # 保存
    output = {
        'total_backtests': len(completed),
        'turnover_bucket_stats': stats,
        'resilient_top10': resilient[:10],
        'overall_stats': {
            'median_break_even_bp': round(float(np.median(all_break_even) * 10000), 1),
            'median_ann_ret': round(float(np.median(ann_ret_values)), 4),
            'median_net_ret_30bp': round(float(np.median(net_ret_30bp)), 4),
            'median_net_ret_50bp': round(float(np.median(net_ret_50bp)), 4),
            'high_turnover_pct': round(high_turnover_count / len(results) * 100, 1),
            'zero_break_even_pct': round(zero_break_even / len(results) * 100, 1),
        },
        'details': results
    }
    
    out_path = os.path.join(RESULTS_DIR, 'slippage_sensitivity.json')
    with open(out_path, 'w') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    print(f"\n结果已保存到 {out_path}")
    
    return output


if __name__ == '__main__':
    main()
