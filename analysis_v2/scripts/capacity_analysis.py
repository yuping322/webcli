#!/usr/bin/env python3
"""
容量分析 -- 基于parquet实际日成交额数据的策略容量估算(V12修正版)
"""
import json
import pandas as pd
import numpy as np
from pathlib import Path
import warnings
warnings.filterwarnings("ignore")

DATA_DIR = Path(__file__).parent.parent / "data_cache"
OUTPUT_DIR = Path(__file__).parent.parent / "results"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def load_turnover_data():
    """返回 dict[code]=该股票全部历史日均成交额(亿元)"""
    if not DATA_DIR.exists():
        print("[WARN]", DATA_DIR, "不存在")
        return {}
    files = list(DATA_DIR.glob("*.parquet"))
    turnover = {}
    for f in files:
        df = pd.read_parquet(f)
        if "amount" in df.columns:
            code = f.stem.replace("_", ".")
            turnover[code] = df["amount"].mean() / 1e8
    return turnover

def compute_pool_stats(td):
    """基于300只CSI500/成分股计算各池日均成交额(亿元)"""
    amts = np.array(list(td.values()))
    amts.sort()
    return {
        "ETF": {"median":15.0,"mean":15.0,"source":"估算(无ETF数据,取宽基ETF日均约15亿)"},
        "HS300": {"median":float(np.median(amts[-100:])),"mean":float(amts[-100:].mean()),"source":"CSI500 top100(HS300代理)"},
        "CSI500": {"median":float(np.median(amts)),"mean":float(amts.mean()),"source":"CSI500全部%d只(实际)" % len(amts)},
        "HS300+CSI500": {"median":float((np.median(amts[-100:])+np.median(amts))/2.),"mean":float((amts[-100:].mean()+amts.mean())/2.),"source":"HS300 proxy+CSI500 平均"},
        "全A": {"median":float(np.median(amts)*0.6),"mean":float(amts.mean()*0.6),"source":"CSI500x0.6(估算全A)"},
        "全A小市值": {"median":float(np.median(amts[:100])),"mean":float(amts[:100].mean()),"source":"CSI500 bottom100(实际)"},
        "小市值": {"median":float(np.median(amts[:30])),"mean":float(amts[:30].mean()),"source":"CSI500 bottom30(实际)"},
    }

def get_strategies():
    return [
        {"name":"#02/#38 ETF动量RSRS","freq_days":5,"n_stocks":1,"pool":"ETF","holding_pct":0.20},
        {"name":"#48 卡尔曼滤波动量ETF","freq_days":5,"n_stocks":1,"pool":"ETF","holding_pct":0.20},
        {"name":"#97 最小相关ETF轮动","freq_days":5,"n_stocks":4,"pool":"ETF","holding_pct":0.10},
        {"name":"#67 RSRS择时(WLS+右偏)","freq_days":5,"n_stocks":1,"pool":"ETF","holding_pct":0.20},
        {"name":"#72 桥水全天候+ES风控","freq_days":30,"n_stocks":5,"pool":"ETF","holding_pct":0.15},
        {"name":"b_group_fundamental","freq_days":20,"n_stocks":25,"pool":"HS300","holding_pct":0.05},
        {"name":"dividend_lowvol_hs300","freq_days":20,"n_stocks":25,"pool":"HS300","holding_pct":0.05},
        {"name":"#78 FFScore+RSRS","freq_days":20,"n_stocks":8,"pool":"HS300","holding_pct":0.05},
        {"name":"#56 券商金股增强","freq_days":5,"n_stocks":15,"pool":"HS300","holding_pct":0.05},
        {"name":"final_alpha_v7_csi500","freq_days":20,"n_stocks":30,"pool":"CSI500","holding_pct":0.05},
        {"name":"CGO_20d","freq_days":20,"n_stocks":30,"pool":"CSI500","holding_pct":0.05},
        {"name":"a6_2_5d","freq_days":5,"n_stocks":30,"pool":"CSI500","holding_pct":0.05},
        {"name":"#96 PCA价量日频(200只)","freq_days":1,"n_stocks":200,"pool":"CSI500","holding_pct":0.03},
        {"name":"#92 行业宽度轮动","freq_days":5,"n_stocks":5,"pool":"CSI500","holding_pct":0.05},
        {"name":"V5_红利价值质量","freq_days":20,"n_stocks":10,"pool":"HS300+CSI500","holding_pct":0.05},
        {"name":"#33 alpha191+SVR","freq_days":10,"n_stocks":3,"pool":"全A","holding_pct":0.05},
        {"name":"#79 南澳SVR选股","freq_days":5,"n_stocks":5,"pool":"全A小市值","holding_pct":0.05},
        {"name":"#79 随机森林选股","freq_days":5,"n_stocks":5,"pool":"全A小市值","holding_pct":0.05},
        {"name":"#37 PEG+EBIT优化","freq_days":5,"n_stocks":5,"pool":"全A","holding_pct":0.05},
        {"name":"#35 小市值轮动","freq_days":5,"n_stocks":4,"pool":"小市值","holding_pct":0.05},
        {"name":"#04 首板低开","freq_days":1,"n_stocks":3,"pool":"全A","holding_pct":0.03},
        {"name":"#10 龙头首阴","freq_days":1,"n_stocks":5,"pool":"全A","holding_pct":0.03},
    ]

def capacity_analysis(s, ps):
    pool = s["pool"]
    p = ps.get(pool, {"median":1.0,"source":"默认值"})
    pt = p["median"]
    sc = pt * s["holding_pct"]
    tc = sc * s["n_stocks"]
    pct = 10./tc*100 if tc>0 else 999
    if tc>=50: r="S"
    elif tc>=10: r="A"
    elif tc>=3: r="B"
    elif tc>=1: r="C"
    else: r="D"
    return {**s, "pool_turnover_亿":round(pt,2), "safe_cap_per_stock_亿":round(sc,4), "total_capacity_亿":round(tc,2), "pct_of_10b":"%.0f%%"%pct, "rating":"%s级"%r, "data_source":p["source"]}

def main():
    td = load_turnover_data()
    ps = compute_pool_stats(td) if td else {}
    print("="*90)
    print("策略容量分析 (基于实际parquet成交额数据, %d只股票)" % len(td))
    print("="*90)
    print()
    print("--- 各池日均成交额 ---")
    for pn, p in sorted(ps.items()):
        print("  %-14s 中位数=%6.2f亿  均值=%6.2f亿  [%s]" % (pn, p["median"], p["mean"], p["source"]))
    print()
    results = []
    print("%-28s %-12s %4s %8s %9s %8s %8s %4s" % ("策略","池","持仓","池成交额","单票容量","总容量","10亿占","评级"))
    print("-"*90)
    for s in get_strategies():
        r = capacity_analysis(s, ps)
        results.append(r)
        print("%-28s %-12s %4d %6.1f亿 %7.4f亿 %6.2f亿 %8s %4s" % (r["name"],r["pool"],r["n_stocks"],r["pool_turnover_亿"],r["safe_cap_per_stock_亿"],r["total_capacity_亿"],r["pct_of_10b"],r["rating"]))
    print("="*90)
    print()
    by_cap = sorted(results, key=lambda x:x["total_capacity_亿"], reverse=True)
    print("--- 按容量排序(Top10) ---")
    for i,r in enumerate(by_cap[:10],1):
        print("  %2d. %-28s %6.2f亿  %s" % (i, r["name"], r["total_capacity_亿"], r["rating"]))
    print()
    for g in ["S","A","B","C","D"]:
        m = [r for r in results if r["rating"].startswith(g)]
        if m:
            print("  %s级 (%d个):" % (g, len(m)))
            for r in m:
                print("    %-28s %6.2f亿" % (r["name"], r["total_capacity_亿"]))
    out = OUTPUT_DIR / "capacity_analysis.json"
    json.dump(results, open(out,"w"), indent=2, ensure_ascii=False)
    print("\n结果已保存: %s" % out)

if __name__=="__main__":
    main()