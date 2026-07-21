#!/usr/bin/env python3
"""
容量分析 — 基于已有回测数据估算策略资金容量
===========================================
数据源: all_backtests.json + backtests_list.json
方法: 从回测统计字段推导容量评级
  - 年化收益 vs 波动率: 高收益+高波动 → 短周期策略 → 容量小
  - 交易天数/回测窗口: 短窗口 → 高频 → 容量小
  - Sharpe极端值: >5 → 大概率过拟合或容量极小
  - 从backtestName提取策略类型关键词做分类
"""

import json
import os
import sys
import re
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(ROOT)), '.api-harvest')
RESULTS_DIR = os.path.join(ROOT, 'results')
os.makedirs(RESULTS_DIR, exist_ok=True)


def load_data():
    with open(os.path.join(DATA_DIR, 'all_backtests.json')) as f:
        return json.load(f)


def classify_strategy_type(backtest_name: str, strategy_name: str) -> str:
    """根据回测名和策略名判断策略类型"""
    name = f"{strategy_name} {backtest_name}"
    name_lower = name.lower()
    
    if any(kw in name_lower for kw in ['etf', 'etf轮动', '指数', '宽基', '行业etf']):
        return 'etf_rotation'
    if any(kw in name_lower for kw in ['可转债', '转债']):
        return 'convertible_bond'
    if any(kw in name_lower for kw in ['期货', '股指', 'cta', 'ic', 'if']):
        return 'futures_cta'
    if any(kw in name_lower for kw in ['打板', '首板', '涨停', '龙头', '龙回头', '打首板']):
        return 'limit_up_trading'
    if any(kw in name_lower for kw in ['集合竞价', '竞价']):
        return 'opening_auction'
    if any(kw in name_lower for kw in ['小市值', '微盘', '小盘']):
        return 'small_cap'
    if any(kw in name_lower for kw in ['红利', '股息']):
        return 'dividend'
    if any(kw in name_lower for kw in ['机器学习', 'xgboost', '随机森林', 'svr', 'lstm', 'bilstm', 'cnn', '深度学习', 'ai']):
        return 'ml_strategy'
    if any(kw in name_lower for kw in ['动量', '趋势', '轮动', 'rsrs']):
        return 'momentum_timing'
    if any(kw in name_lower for kw in ['桥水', '全天候', '风险平价', 'risk parity']):
        return 'risk_parity'
    if any(kw in name_lower for kw in ['基本面', 'fscore', 'ffscore', 'peg', 'roe', '价值投资']):
        return 'fundamental'
    if any(kw in name_lower for kw in ['北向', '北上', '外资']):
        return 'northbound'
    if any(kw in name_lower for kw in ['网格']):
        return 'grid_trading'
    if any(kw in name_lower for kw in ['套利']):
        return 'arbitrage'
    return 'other'


def estimate_holding_period(trading_days: int, annual_vol: float) -> str:
    """从波动率和交易天数估算持仓周期"""
    if trading_days <= 60:
        return 'ultra_short'  # <3个月
    if trading_days <= 250:
        return 'short'  # ~1年
    if trading_days <= 750:
        return 'medium'  # ~3年
    return 'long'  # >3年


def estimate_turnover_frequency(annual_vol: float, strategy_type: str) -> str:
    """从波动率和策略类型估算换手频率"""
    # 高波动+短线策略类型 → 高频
    high_vol = annual_vol > 0.4
    
    if strategy_type in ['limit_up_trading', 'opening_auction']:
        return 'daily'
    if strategy_type == 'futures_cta' and high_vol:
        return 'weekly'
    if strategy_type in ['momentum_timing', 'etf_rotation']:
        return 'weekly' if high_vol else 'monthly'
    if strategy_type == 'small_cap':
        return 'weekly' if high_vol else 'monthly'
    if strategy_type in ['fundamental', 'dividend', 'risk_parity']:
        return 'monthly'
    if strategy_type == 'ml_strategy':
        return 'monthly'
    return 'unknown'


def estimate_capacity_rating(strategy_type: str, holding_period: str,
                              turnover_freq: str, sharpe: float) -> tuple:
    """
    容量评级 S/A/B/C/D
    S: >50亿 (大类资产配置/风险平价)
    A: 10-50亿 (低频基本面/ETF轮动)
    B: 3-10亿 (中频小市值/ML策略)
    C: 1-3亿 (周频/日频小市值)
    D: <1亿 (高频打板/竞价)
    """
    # 高频策略容量小
    if turnover_freq == 'daily' or strategy_type in ['limit_up_trading', 'opening_auction']:
        return 'D', '<1亿', '高频交易, 流动性约束大'
    
    if turnover_freq == 'weekly' and strategy_type == 'small_cap':
        return 'C', '1-3亿', '小市值周频, 注意冲击成本'
    
    if strategy_type == 'risk_parity':
        return 'S', '>50亿', '大类资产配置, 容量极大'
    
    if strategy_type == 'etf_rotation':
        return 'A', '10-50亿', 'ETF交易, 流动性好'
    
    if strategy_type in ['fundamental', 'dividend']:
        return 'A', '10-50亿', '低频基本面, 容量大'
    
    if strategy_type == 'momentum_timing':
        return 'B', '3-10亿', '动量择时, 中等容量'
    
    if strategy_type == 'ml_strategy':
        return 'B', '3-10亿', '机器学习策略, 中等容量'
    
    if strategy_type == 'futures_cta':
        return 'A', '10-50亿', '期货CTA, 保证金交易容量大'
    
    if strategy_type == 'convertible_bond':
        return 'B', '3-10亿', '可转债, 中等容量'
    
    if strategy_type == 'arbitrage':
        return 'C', '1-3亿', '套利策略, 容量有限'
    
    return 'B', '3-10亿', '一般策略'


def analyze_overfitting(sharpe: float, trading_days: int,
                        annualized_returns: float, max_drawdown: float) -> dict:
    """过拟合风险评分"""
    flags = []
    
    # 1. Sharpe极端值
    if sharpe > 5:
        flags.append(f"Sharpe={sharpe:.1f}>5, 极端值需要验证")
    elif sharpe > 3:
        flags.append(f"Sharpe={sharpe:.1f}>3, 偏高")
    
    # 2. 短窗口高收益
    if trading_days < 250 and annualized_returns > 0.5:
        flags.append(f"短窗口({trading_days}d)+高收益({annualized_returns*100:.0f}%), 过拟合风险高")
    
    # 3. 高夏普+低回撤(零回撤不可能)
    if sharpe > 3 and max_drawdown < 0.05:
        flags.append(f"高Sharpe({sharpe:.1f})+极低回撤({max_drawdown*100:.1f}%), 怀疑未来函数")
    
    # 4. 收益/回撤比异常
    if annualized_returns > 0 and max_drawdown > 0:
        calmar = annualized_returns / max_drawdown
        if calmar > 15:
            flags.append(f"Calmar={calmar:.1f}>15, 异常高")
    
    risk_level = 'high' if len(flags) >= 2 else ('medium' if len(flags) >= 1 else 'low')
    
    return {
        'risk_level': risk_level,
        'flags': flags,
        'flag_count': len(flags)
    }


def main():
    data = load_data()
    completed = data['completed']
    
    results = []
    
    for bt in completed:
        sn = bt.get('strategyName', '')
        bn = bt.get('backtestName', '')
        ann_ret = bt.get('annualizedReturns', 0)
        sharpe = bt.get('sharpe', 0)
        mdd = bt.get('maxDrawdown', 0)
        td = bt.get('tradingDays', 0)
        vol = bt.get('volatility', 0)
        
        strategy_type = classify_strategy_type(bn, sn)
        holding_period = estimate_holding_period(td, vol)
        turnover_freq = estimate_turnover_frequency(vol, strategy_type)
        cap_rating, cap_range, cap_note = estimate_capacity_rating(
            strategy_type, holding_period, turnover_freq, sharpe)
        overfit = analyze_overfitting(sharpe, td, ann_ret, mdd)
        
        results.append({
            'strategy_name': sn,
            'backtest_name': bn,
            'strategy_type': strategy_type,
            'holding_period': holding_period,
            'turnover_freq': turnover_freq,
            'capacity_rating': cap_rating,
            'capacity_range': cap_range,
            'capacity_note': cap_note,
            'annualized_returns': ann_ret,
            'sharpe': sharpe,
            'max_drawdown': mdd,
            'trading_days': td,
            'volatility': vol,
            'overfit_risk': overfit['risk_level'],
            'overfit_flags': overfit['flags'],
        })
    
    # 聚合统计
    type_groups = defaultdict(list)
    for r in results:
        type_groups[r['strategy_type']].append(r)
    
    stats = {}
    for stype, items in type_groups.items():
        cap_ratings = [r['capacity_rating'] for r in items]
        overfit_risks = [r['overfit_risk'] for r in items]
        stats[stype] = {
            'count': len(items),
            'capacity_main': max(set(cap_ratings), key=cap_ratings.count),
            'overfit_high_pct': sum(1 for r in overfit_risks if r == 'high') / len(items) * 100,
            'median_sharpe': sorted([r['sharpe'] for r in items])[len(items)//2],
            'median_ann_ret': sorted([r['annualized_returns'] for r in items])[len(items)//2],
        }
    
    # 输出
    output = {
        'total_backtests': len(completed),
        'strategy_type_stats': stats,
        'details': results
    }
    
    out_path = os.path.join(RESULTS_DIR, 'capacity_analysis.json')
    with open(out_path, 'w') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    print(f"容量分析完成: {len(completed)}条回测")
    print(f"策略类型分布:")
    for stype, s in sorted(stats.items(), key=lambda x: -x[1]['count']):
        print(f"  {stype:20s}: {s['count']:3d}条  main_cap={s['capacity_main']:4s}  "
              f"overfit_high={s['overfit_high_pct']:5.1f}%  "
              f"med_sharpe={s['median_sharpe']:.2f}")
    print(f"\n结果已保存到 {out_path}")
    
    # 返回便于继续分析
    return output


if __name__ == '__main__':
    main()
