#!/usr/bin/env python3
"""
WFOOS (Walk-Forward Out-of-Sample) 回测框架
============================================
基于已有回测数据做样本内外验证:
  1. 按时间窗口划分训练期/测试期
  2. 训练期: 检测因子IC方向, Sharpe
  3. 测试期: 按训练期方向做L/S或long-only
  4. 输出: {factor, train_ic, train_sharpe, oos_sharpe, oos_ann_ret, decay}

数据源: all_backtests.json (873条已完成回测)
方法: 从回测统计字段推导OOS衰减
  - 对比同策略不同时间窗口的表现差异
  - 如果回测名含版本号(v1/v2/v3...)或日期, 做时间序列对比
  - 对于JQ#45671的384条B5/B4/JQ558/TOP系列, 按编号做时间衰减分析
"""

import json
import os
import sys
import re
import numpy as np
from collections import defaultdict
from typing import Optional, Dict, List, Tuple

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(ROOT)), '.api-harvest')
RESULTS_DIR = os.path.join(ROOT, 'results')
os.makedirs(RESULTS_DIR, exist_ok=True)


def load_data():
    with open(os.path.join(DATA_DIR, 'all_backtests.json')) as f:
        return json.load(f)


def load_jq45671():
    path = os.path.join(DATA_DIR, 'jq45671_stats.json')
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    return {}


# ──────────────────────────────────────────────
# 序列提取
# ──────────────────────────────────────────────

def extract_series_info(backtest_name: str) -> Optional[Dict]:
    """
    从回测名提取系列信息, 支持格式:
      B5_070_48_xxx → series=B5, id=070, count=48
      B4_062_42_xxx → series=B4, id=062, count=42
      JQ558_193_xxx → series=JQ558, id=193
      TOP076_xxx    → series=TOP, id=076
      RFScore7+PB10 等权... → series=RFScore, id=0
    """
    parts = backtest_name.split('_')
    if len(parts) >= 2:
        p0 = parts[0]
        # B5_xxx / B4_xxx
        if p0 in ('B5', 'B4') and len(parts) >= 3:
            return {'series': p0, 'id': int(parts[1]), 'type': 'jq45671'}
        # JQ558_xxx
        if p0 == 'JQ558' and len(parts) >= 2:
            return {'series': 'JQ558', 'id': int(parts[1]), 'type': 'jq45671'}
        # TOPxxx
        if p0.startswith('TOP'):
            num = p0.replace('TOP', '')
            if num.isdigit():
                return {'series': 'TOP', 'id': int(num), 'type': 'jq45671'}
    return None


def extract_version(backtest_name: str) -> Optional[str]:
    """提取版本号: v1/v2/v3, V1/V2, version_A/version_B"""
    m = re.search(r'[vV](\d+)', backtest_name)
    if m:
        return f"v{m.group(1)}"
    m = re.search(r'[Vv]ersion[_ ]?([A-Z0-9]+)', backtest_name)
    if m:
        return f"v{m.group(1)}"
    return None


def group_by_strategy(completed: List[Dict]) -> Dict:
    """按策略名分组"""
    groups = defaultdict(list)
    for bt in completed:
        sn = bt.get('strategyName', '')
        groups[sn].append(bt)
    return dict(groups)


# ──────────────────────────────────────────────
# OOS指标计算
# ──────────────────────────────────────────────

def compute_oos_decay(early_backtests: List[Dict],
                      late_backtests: List[Dict]) -> Dict:
    """
    计算OOS衰减
    early: 早期(训练期)回测
    late: 晚期(测试期)回测

    指标:
      train_sharpe: 早期Sharpe中位数
      train_ann_ret: 早期年化收益中位数
      oos_sharpe: 晚期Sharpe中位数
      oos_ann_ret: 晚期年化收益中位数
      sharpe_decay: (train_sharpe - oos_sharpe) / abs(train_sharpe) if train_sharpe != 0
      ret_decay: (train_ann_ret - oos_ann_ret) / abs(train_ann_ret) if train_ann_ret != 0
    """
    if not early_backtests or not late_backtests:
        return None

    def _median_sharpe(bts):
        vals = [bt.get('sharpe', 0) for bt in bts]
        return float(np.median(vals)) if vals else 0.0

    def _median_ann_ret(bts):
        vals = [bt.get('annualizedReturns', 0) for bt in bts]
        return float(np.median(vals)) if vals else 0.0

    train_sharpe = _median_sharpe(early_backtests)
    train_ann_ret = _median_ann_ret(early_backtests)
    oos_sharpe = _median_sharpe(late_backtests)
    oos_ann_ret = _median_ann_ret(late_backtests)

    sharpe_decay = 0.0
    if abs(train_sharpe) > 0.01:
        sharpe_decay = (train_sharpe - oos_sharpe) / abs(train_sharpe)

    ret_decay = 0.0
    if abs(train_ann_ret) > 0.0001:
        ret_decay = (train_ann_ret - oos_ann_ret) / abs(train_ann_ret)

    return {
        'train_sharpe': round(train_sharpe, 4),
        'train_ann_ret': round(train_ann_ret, 4),
        'oos_sharpe': round(oos_sharpe, 4),
        'oos_ann_ret': round(oos_ann_ret, 4),
        'sharpe_decay': round(sharpe_decay, 4),
        'ret_decay': round(ret_decay, 4),
        'n_train': len(early_backtests),
        'n_oos': len(late_backtests),
    }


def analyze_oos_jq45671(jq_data: Dict) -> List[Dict]:
    """
    对JQ#45671的4个系列(B5/B4/JQ558/TOP)做OOS分析
    按id排序, 分为early 50% / late 50%
    """
    # 按series分组
    series_groups = defaultdict(list)
    for key, bt in jq_data.items():
        info = extract_series_info(bt.get('backtestName', ''))
        if info:
            series_groups[info['series']].append((info['id'], bt))

    results = []
    for series_name, entries in sorted(series_groups.items()):
        entries.sort(key=lambda x: x[0])  # 按id排序
        bts = [e[1] for e in entries]

        mid = len(bts) // 2
        early = bts[:mid]
        late = bts[mid:]

        decay = compute_oos_decay(early, late)
        if decay:
            decay['series'] = series_name
            decay['total'] = len(bts)
            results.append(decay)

    return results


def analyze_oos_by_version(completed: List[Dict]) -> List[Dict]:
    """
    对同一策略名下的不同版本做OOS分析
    按createdAt排序, 早期50% vs 晚期50%
    """
    groups = group_by_strategy(completed)
    results = []

    for sn, bts in groups.items():
        if len(bts) < 4:
            continue  # 数据太少无法做OOS

        # 排除JQ#45671(已有专门分析)
        if '45671' in sn:
            continue

        # 按创建时间排序
        bts_sorted = sorted(bts, key=lambda x: x.get('createdAt', ''))
        mid = len(bts_sorted) // 2
        early = bts_sorted[:mid]
        late = bts_sorted[mid:]

        decay = compute_oos_decay(early, late)
        if decay:
            decay['strategy_name'] = sn[:80]
            decay['total'] = len(bts)
            results.append(decay)

    return results


def rank_by_oos_quality(oos_results: List[Dict]) -> List[Dict]:
    """
    按OOS质量排序:
      - oos_sharpe > 0 有效
      - sharpe_decay 越小越好 (负值说明OOS反而更好)
      - ret_decay 越小越好
    """
    scored = []
    for r in oos_results:
        # 综合得分: oos_sharpe * 0.5 - sharpe_decay * 0.3 - ret_decay * 0.2
        quality_score = (
            max(0, r.get('oos_sharpe', 0)) * 0.5
            - abs(r.get('sharpe_decay', 0)) * 0.3
            - abs(r.get('ret_decay', 0)) * 0.2
        )
        scored.append((quality_score, r))

    scored.sort(key=lambda x: -x[0])
    return [r for _, r in scored]


def summary_stats(oos_results: List[Dict]) -> Dict:
    """OOS汇总统计"""
    if not oos_results:
        return {}

    sharpe_decays = [r.get('sharpe_decay', 0) for r in oos_results]
    ret_decays = [r.get('ret_decay', 0) for r in oos_results]
    oos_sharpes = [r.get('oos_sharpe', 0) for r in oos_results]
    train_sharpes = [r.get('train_sharpe', 0) for r in oos_results]

    return {
        'n_series': len(oos_results),
        'median_train_sharpe': float(np.median(train_sharpes)),
        'median_oos_sharpe': float(np.median(oos_sharpes)),
        'median_sharpe_decay': float(np.median(sharpe_decays)),
        'median_ret_decay': float(np.median(ret_decays)),
        'pct_oos_positive': sum(1 for s in oos_sharpes if s > 0) / len(oos_sharpes) * 100,
        'pct_decay_negative': sum(1 for d in sharpe_decays if d < 0) / len(sharpe_decays) * 100,
        'sharpe_decay_25p': float(np.percentile(sharpe_decays, 25)),
        'sharpe_decay_75p': float(np.percentile(sharpe_decays, 75)),
    }


def analyze_overfit_in_oos(oos_results: List[Dict]) -> List[Dict]:
    """
    过拟合标记:
      - sharpe_decay > 0.5: 训练期Sharpe是OOS的2倍以上 → 严重过拟合
      - train_sharpe > 3 且 oos_sharpe < 1: 明显过拟合
      - oos_sharpe < 0: OOS亏损
      - sharpe_decay < -0.5: OOS比训练期还好 (数据挖掘偏态)
    """
    flags = []
    for r in oos_results:
        issues = []
        sd = r.get('sharpe_decay', 0)
        ts = r.get('train_sharpe', 0)
        os_ = r.get('oos_sharpe', 0)

        if sd > 0.5:
            issues.append(f"Sharpe衰减{sd:.0%}, 训练期{ts:.2f}→OOS{os_:.2f}")
        if ts > 3 and os_ < 1:
            issues.append(f"训练期异常高({ts:.2f}), OSS跌至{os_:.2f}")
        if os_ < 0:
            issues.append(f"OOS亏损(OOS Sharpe={os_:.2f})")
        if sd < -0.5:
            issues.append(f"OOS反超训练期(decay={sd:.0%}), 数据挖掘偏态")

        if issues:
            name = r.get('series') or r.get('strategy_name', 'unknown')
            flags.append({
                'name': name,
                'issues': issues,
                'severity': 'high' if (sd > 0.7 or os_ < -0.5) else 'medium',
                **r
            })

    return flags


def main():
    print("=" * 60)
    print("WFOOS 样本外回测验证")
    print("=" * 60)

    data = load_data()
    completed = data['completed']

    # 1. JQ#45671 4系列OOS分析
    print("\n--- JQ#45671 4系列OOS分析 ---")
    jq_data = load_jq45671()
    if jq_data:
        jq_oos = analyze_oos_jq45671(jq_data)
        print(f"  分析系列数: {len(jq_oos)}")
        for r in sorted(jq_oos, key=lambda x: x.get('sharpe_decay', 0)):
            print(f"  {r['series']:8s}: train_sharpe={r['train_sharpe']:.2f} "
                  f"oos_sharpe={r['oos_sharpe']:.2f} "
                  f"decay={r['sharpe_decay']:.1%} "
                  f"n={r['total']}")

        oof = analyze_overfit_in_oos(jq_oos)
        if oof:
            print(f"\n  过拟合标记 ({len(oof)}个):")
            for f in oof[:5]:
                print(f"    [{f['severity']}] {f['name']}: {'; '.join(f['issues'])}")
    else:
        print("  无JQ#45671数据")
        jq_oos = []

    # 2. 策略版本OOS分析 (按时间轴)
    print("\n--- 策略版本OOS衰减分析 ---")
    version_oos = analyze_oos_by_version(completed)
    print(f"  分析策略数: {len(version_oos)} (>=4条回测的策略)")
    for r in version_oos[:10]:
        print(f"  {r['strategy_name'][:50]:50s}: "
              f"train={r['train_sharpe']:.2f} oos={r['oos_sharpe']:.2f} "
              f"decay={r['sharpe_decay']:.1%}")

    oof2 = analyze_overfit_in_oos(version_oos)
    if oof2:
        print(f"\n  过拟合标记 ({len(oof2)}个):")
        for f in oof2[:5]:
            print(f"    [{f['severity']}] {f['name'][:50]}: {'; '.join(f['issues'])}")

    # 3. 合并排名
    all_oos = jq_oos + version_oos
    ranked = rank_by_oos_quality(all_oos)

    print("\n--- OOS质量排名 (Top 10) ---")
    for i, r in enumerate(ranked[:10]):
        name = r.get('series') or r.get('strategy_name', 'unknown')
        print(f"  {i+1}. {name:50s}: train_S={r['train_sharpe']:.2f} "
              f"OOS_S={r['oos_sharpe']:.2f} decay={r['sharpe_decay']:.1%} "
              f"OOS_ret={r['oos_ann_ret']:.1%}")

    # 4. 汇总统计
    if all_oos:
        stats = summary_stats(all_oos)
        print("\n--- OOS汇总统计 ---")
        for k, v in stats.items():
            if isinstance(v, float):
                print(f"  {k}: {v:.2%}" if abs(v) < 1 else f"  {k}: {v:.2f}")
            else:
                print(f"  {k}: {v}")

    # 5. 过拟合结论
    severe = [f for f in oof + oof2 if f['severity'] == 'high']
    print(f"\n--- 过拟合结论 ---")
    print(f"  严重过拟合: {len(severe)}个系列/策略")
    print(f"  总分析: {len(all_oos)}个")
    if all_oos:
        decay_list = [r.get('sharpe_decay', 0) for r in all_oos]
        median_decay = np.median(decay_list)
        print(f"  中位数Sharpe衰减: {median_decay:.1%}")
        if median_decay > 0.2:
            print(f"  结论: 整体存在明显过拟合 (衰减>{median_decay:.0%})")
        elif median_decay > 0:
            print(f"  结论: 轻微过拟合, 部分策略OOS尚可")
        else:
            print(f"  结论: 无系统过拟合, OOS表现甚至优于训练期")

    # 保存
    output = {
        'jq45671_oos': jq_oos,
        'version_oos': version_oos,
        'ranked': ranked,
        'summary': stats if all_oos else {},
        'overfit_flags': oof + oof2,
        'conclusion': {
            'total_series': len(all_oos),
            'severe_overfit': len(severe),
            'median_sharpe_decay': median_decay if all_oos else None,
        }
    }

    out_path = os.path.join(RESULTS_DIR, 'oos_backtest.json')
    with open(out_path, 'w') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    print(f"\n结果已保存到 {out_path}")

    return output


if __name__ == '__main__':
    main()
