#!/usr/bin/env python3
"""
滑点敏感性压力测试

对每个策略跑不同滑点水平下的收益衰减, 找到盈亏平衡滑点
滑点测试范围: 0%, 0.03%, 0.1%, 0.3%, 0.5%, 1.0%

策略类型:
  - 月频调仓(ETF/大盘): 滑点影响小
  - 周频调仓(小盘股): 滑点影响中等
  - 日频调仓(打板/高频): 滑点影响大
"""
import os,sys,warnings,json
import pandas as pd
import numpy as np
from pathlib import Path
warnings.filterwarnings('ignore')

OUTPUT_DIR = Path(__file__).parent.parent / "results"
OUTPUT_DIR.mkdir(parents=True,exist_ok=True)

# 策略换手参数 (来自代码审阅, 22个策略, 与capacity_analysis.py同步)
STRATEGIES = [
    {"name": "#02/#38 ETF动量RSRS", "freq_days": 5, "n_stocks": 1, "pool": "ETF", "desc": "ETF动量RSRS择时"},
    {"name": "#48 卡尔曼滤波动量ETF", "freq_days": 5, "n_stocks": 1, "pool": "ETF", "desc": "卡尔曼滤波动量ETF"},
    {"name": "#97 最小相关ETF轮动", "freq_days": 5, "n_stocks": 4, "pool": "ETF", "desc": "最小相关ETF轮动"},
    {"name": "#67 RSRS择时(WLS+右偏)", "freq_days": 5, "n_stocks": 1, "pool": "ETF", "desc": "RSRS择时WLS+右偏"},
    {"name": "#72 桥水全天候+ES风控", "freq_days": 30, "n_stocks": 5, "pool": "ETF", "desc": "桥水全天候+ES风控"},
    {"name": "b_group_fundamental", "freq_days": 20, "n_stocks": 25, "pool": "HS300", "desc": "HS300基本面"},
    {"name": "dividend_lowvol_hs300", "freq_days": 20, "n_stocks": 25, "pool": "HS300", "desc": "HS300红利低波"},
    {"name": "#78 FFScore+RSRS", "freq_days": 20, "n_stocks": 8, "pool": "HS300", "desc": "FFScore+RSRS"},
    {"name": "#56 券商金股增强", "freq_days": 5, "n_stocks": 15, "pool": "HS300", "desc": "券商金股增强"},
    {"name": "final_alpha_v7_csi500", "freq_days": 20, "n_stocks": 30, "pool": "CSI500", "desc": "CSI500多因子"},
    {"name": "CGO_20d", "freq_days": 20, "n_stocks": 30, "pool": "CSI500", "desc": "CGO月频"},
    {"name": "a6_2_5d", "freq_days": 5, "n_stocks": 30, "pool": "CSI500", "desc": "a6_2周频"},
    {"name": "#96 PCA价量日频(200只)", "freq_days": 1, "n_stocks": 200, "pool": "CSI500", "desc": "PCA价量日频"},
    {"name": "#92 行业宽度轮动", "freq_days": 5, "n_stocks": 5, "pool": "CSI500", "desc": "行业宽度轮动"},
    {"name": "V5_红利价值质量", "freq_days": 20, "n_stocks": 10, "pool": "HS300+CSI500", "desc": "红利+价值+质量"},
    {"name": "#33 alpha191+SVR", "freq_days": 10, "n_stocks": 3, "pool": "全A", "desc": "alpha191+SVR"},
    {"name": "#79 南澳SVR选股", "freq_days": 5, "n_stocks": 5, "pool": "全A小市值", "desc": "南澳SVR选股"},
    {"name": "#79 随机森林选股", "freq_days": 5, "n_stocks": 5, "pool": "全A小市值", "desc": "南澳随机森林"},
    {"name": "#37 PEG+EBIT优化", "freq_days": 5, "n_stocks": 5, "pool": "全A", "desc": "PEG+EBIT优化"},
    {"name": "#35 小市值轮动(sales_growth)", "freq_days": 5, "n_stocks": 4, "pool": "小市值", "desc": "小市值轮动"},
    {"name": "#04 首板低开", "freq_days": 1, "n_stocks": 3, "pool": "全A", "desc": "首板低开"},
    {"name": "#10 龙头首阴", "freq_days": 1, "n_stocks": 5, "pool": "全A", "desc": "龙头首阴战法"},
]

SLIPPAGE_LEVELS = [0, 0.0003, 0.001, 0.003, 0.005, 0.01]

def estimate_turnover_cost(strat, slippage):
    """
    估算滑点对年化收益的影响
    公式: cost = slippage × 2 × turnover_rate × n_rebalance_per_year
    - ×2: 买卖双边
    - turnover_rate: 每次调仓的换手率(0~1)
    - n_rebalance: 年调仓次数 = 252/freq_days
    """
    freq = strat["freq_days"]
    n_rebal = 252 / freq
    turnover_rate = 0.8  # 默认80%换手
    
    ann_cost = slippage * 2 * turnover_rate * n_rebal * 100  # 百分比
    return ann_cost

def break_even_ann_ret(strat, target_net=0.10):
    """
    在给定滑点下, 需要多少年化收益才能打平
    target_net: 目标净收益(默认10%)
    """
    costs = []
    for sl in SLIPPAGE_LEVELS:
        cost = estimate_turnover_cost(strat, sl)
        gross = target_net + cost
        costs.append({"slippage": f"{sl*100:.2f}%", "cost_ann%": round(cost,2), 
                      "gross_ret_needed%": round(gross,2),
                      "cost_ratio": round(cost/(target_net+cost)*100,1) if (target_net+cost)>0 else 100})
    return costs

def break_even_slippage(strat, gross_ret=0.20):
    """
    在给定总收益下, 盈亏平衡滑点是多少
    gross_ret: 策略毛收益(扣除滑点前)
    盈亏平衡: cost = gross_ret, 即 slippage × 2 × turnover × n_rebal = gross_ret
    """
    freq = strat["freq_days"]
    n_rebal = 252 / freq
    turnover_rate = 0.8
    
    if n_rebal * 2 * turnover_rate > 0:
        be_slippage = gross_ret / (2 * turnover_rate * n_rebal)
    else:
        be_slippage = 999
    
    be_bps = be_slippage * 10000
    return be_bps

def main():
    print("="*80)
    print("滑点敏感性压力测试")
    print("="*80)
    
    all_results = []
    
    for strat in STRATEGIES:
        freq = strat["freq_days"]
        n_rebal = 252 / freq
        turnover_rate = 0.8
        
        print(f"\n--- {strat['name']} ({strat['desc']}) ---")
        print(f"  调仓: 每{freq}天({n_rebal:.0f}次/年), 持仓{strat['n_stocks']}只, 池:{strat['pool']}")
        
        # 不同滑点的年化成本
        print(f"  {'滑点':>10} → {'年化成本%':>10} | {'10%目标需毛收益':>15}")
        for sl in SLIPPAGE_LEVELS:
            cost_ann = estimate_turnover_cost(strat, sl)
            gross = 10 + cost_ann
            print(f"  {sl*100:>8.2f}% → {cost_ann:>8.2f}% | {gross:>10.2f}%")
        
        # 盈亏平衡滑点
        for gross_target in [0.10, 0.20, 0.50]:
            be = break_even_slippage(strat, gross_target)
            print(f"  毛收益{gross_target*100:.0f}% → 盈亏平衡滑点: {be:.0f} bps")
        
        # 风险评级
        max_safe_slippage = break_even_slippage(strat, 0.20)
        if max_safe_slippage > 30:
            risk = "低" if freq >= 20 else "中低"
        elif max_safe_slippage > 10:
            risk = "中"
        else:
            risk = "高"
        print(f"  滑点风险: {risk} (安全滑点 < {max_safe_slippage:.0f} bps)")
        
        all_results.append({
            "name": strat["name"],
            "freq_days": freq,
            "n_stocks": strat["n_stocks"],
            "pool": strat["pool"],
            "rebal_per_year": round(n_rebal, 1),
            "be_slippage_bps_20pct": round(break_even_slippage(strat, 0.20), 1),
            "be_slippage_bps_50pct": round(break_even_slippage(strat, 0.50), 1),
            "risk": risk,
            "cost_at_3bps": round(estimate_turnover_cost(strat, 0.0003), 2),
            "cost_at_10bps": round(estimate_turnover_cost(strat, 0.001), 2),
        })
    
    # 汇总表
    print("\n" + "="*80)
    print("汇总表")
    print("="*80)
    print(f"{'策略':<30} {'频率':>5} {'调仓/年':>8} {'3bps成本':>8} {'10bps成本':>8} {'盈亏平衡(bps)':>14} {'风险':>6}")
    print("-"*80)
    for r in all_results:
        print(f"{r['name']:<30} {r['freq_days']:>4}d {r['rebal_per_year']:>8.0f} "
              f"{r['cost_at_3bps']:>6.1f}% {r['cost_at_10bps']:>7.1f}% "
              f"{r['be_slippage_bps_20pct']:>8.0f} {r['risk']:>6}")
    
    out = OUTPUT_DIR / "slippage_sensitivity.json"
    json.dump(all_results, open(out,"w"), indent=2, ensure_ascii=False)
    print(f"\nResults saved to {out}")

if __name__ == "__main__":
    main()
