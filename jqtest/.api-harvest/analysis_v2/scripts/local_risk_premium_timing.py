#!/usr/bin/env python3
"""
风险溢价择时本地实现 — 基于 股息率-国债收益率 利差
====================================================
基于 #33 研报复现: 国盛证券「风险溢价时钟视角下的攻守因子配置」
改编为 HS300 大盘择时

逻辑:
  RiskPremium = 股息率 - 国债收益率(10年)
  RP > 均值+1σ → 超配股票 (股票便宜)
  RP < 均值-1σ → 低配/债券 (股票贵)

注意: 本地parquet无股息率数据, 用估值代理:
  1/PE ≈ earnings_yield 作为股息率近似
  PE数据从 akshare index_value_name_funddb 获取
"""

import os, sys, json, warnings
import pandas as pd
import numpy as np
import akshare as ak
from datetime import datetime, timedelta
warnings.filterwarnings('ignore')

DATA_CACHE = os.path.join(os.path.dirname(__file__), '..', 'data_cache')
RESULT_DIR = os.path.join(os.path.dirname(__file__), '..', 'results')
os.makedirs(RESULT_DIR, exist_ok=True)

def load_hs300():
    """加载HS300 ETF数据"""
    fpath = os.path.join(DATA_CACHE, '510300_hs300.parquet')
    if not os.path.exists(fpath): return None
    df = pd.read_parquet(fpath)
    df.columns = [c.strip() for c in df.columns]
    m = {'日期':'date','开盘':'open','收盘':'close'}
    df.rename(columns={k:v for k,v in m.items() if k in df.columns}, inplace=True)
    df['date'] = pd.to_datetime(df['date'])
    df.sort_values('date', inplace=True); df.set_index('date', inplace=True)
    return df['close']

def fetch_treasury_yield():
    """获取10年国债收益率 (美国国债作为近似, 或用中国国债数据)"""
    try:
        df = ak.bond_zh_us_rate()
        # 找美国10年期国债收益率 (尝试多种列名)
        date_col = [c for c in df.columns if 'date' in c.lower() or '日期' in c or '时间' in c]
        yield_col = [c for c in df.columns if '10' in c and ('yield' in c.lower() or '收益率' in c or '收益' in c)]
        
        if date_col and yield_col:
            df2 = df[[date_col[0], yield_col[0]]].copy()
            df2.columns = ['date', 'yield']
            df2['date'] = pd.to_datetime(df2['date'])
            df2['yield'] = pd.to_numeric(df2['yield'], errors='coerce') / 100.0
            df2.sort_values('date', inplace=True)
            df2.set_index('date', inplace=True)
            return df2['yield']
        
        # Fallback: 找任何含有 yld 或 收益率 的列
        for c in df.columns:
            if 'yld' in c.lower() or '收益率' in c or '10' in c:
                print(f"  Found potential yield column: {c}")
        return None
    except Exception as e:
        print(f"  Error fetching treasury yield: {e}")
        return None

def fetch_hs300_pe():
    """获取HS300市盈率(PE) — 用于估算股息率代理"""
    try:
        # 使用 stock_zh_index_hist_csindex 获取含PE的指数数据
        df = ak.stock_zh_index_hist_csindex(symbol='000300')
        if df is not None and not df.empty:
            df['date'] = pd.to_datetime(df['日期'])
            df.set_index('date', inplace=True)
            df['pe'] = pd.to_numeric(df['滚动市盈率'], errors='coerce')
            # 用 1/PE 作为股息率代理
            df['div_yield'] = 1.0 / df['pe']
            return df
    except Exception as e:
        print(f"  Error fetching HS300 PE: {e}")
    return None


def calc_rp_signal(div_yield, treasury, close, window=252):
    """计算Risk Premium Timing信号
    RP = div_yield - treasury_yield
    Signal = zscore(RP) clipped to [-1, 1]
    """
    div_ser = div_yield.reindex(close.index, method='ffill')
    treasury_ser = treasury.reindex(close.index, method='ffill')
    rp = div_ser - treasury_ser
    rp_z = (rp - rp.rolling(window, min_periods=60).mean()) / (rp.rolling(window, min_periods=60).std() + 1e-10)
    signal = rp_z.clip(-2, 2) / 2.0

    ret = close.pct_change()
    strat_ret = signal.shift(1) * ret
    nav = (1 + strat_ret).cumprod()
    bh_nav = (1 + ret).cumprod()

    def perf(r):
        r = r.dropna()
        if len(r) < 10:
            return {'AnnRet%': 0, 'Sharpe': 0, 'MaxDD%': 0, 'WinRate%': 0}
        tr = float((1 + r).prod() - 1)
        y = len(r) / 245
        ar = float((1 + tr) ** (1 / y) - 1) if y > 0 else 0
        sd = float(r.std() * (245 ** 0.5))
        sh = float((ar - 0.02) / sd) if sd > 0 else 0
        cum = (1 + r).cumprod()
        mdd = float(((cum.cummax() - cum) / cum.cummax()).max() * 100)
        wr = float((r > 0).mean() * 100)
        return {'AnnRet%': round(ar * 100, 2), 'Sharpe': round(sh, 3), 'MaxDD%': round(mdd, 2), 'WinRate%': round(wr, 1)}

    return {
        'rp_signal': signal.dropna(),
        'nav': nav.dropna(),
        'bh_nav': bh_nav.dropna(),
        'strategy': perf(strat_ret.dropna()),
        'buy_hold': perf(ret.dropna()),
        'excess': round(float((nav.iloc[-1] / bh_nav.iloc[-1] - 1) * 100), 2)
    }


def main():
    print("="*60)
    print("Risk Premium Timing — 本地实现 (完整回测)")
    print("="*60)
    
    # 1. HS300价格数据
    close = load_hs300()
    if close is None:
        print("❌ Cannot load HS300 data")
        return
    print(f"  HS300 data: {len(close)}d, {close.index[0].date()}~{close.index[-1].date()}")
    
    # 2. 国债收益率
    print("  Fetching treasury yield...")
    treasury = fetch_treasury_yield()
    if treasury is None:
        print("❌ Cannot fetch treasury yield")
        return
    print(f"  Treasury yield: {len(treasury)}d, {treasury.index[0].date()}~{treasury.index[-1].date()}")
    print(f"  Recent yield: {treasury.tail(1).values[0]*100:.2f}%")
    
    # 3. HS300 PE (stock_zh_index_hist_csindex)
    print("  Fetching HS300 PE...")
    pe_data = fetch_hs300_pe()
    if pe_data is None or pe_data.empty:
        print("❌ Cannot fetch HS300 PE data")
        return
    print(f"  HS300 PE: {len(pe_data)}d, {pe_data.index[0].date()}~{pe_data.index[-1].date()}")
    print(f"  Recent PE: {pe_data['pe'].tail(1).values[0]:.1f}, div_yield: {pe_data['div_yield'].tail(1).values[0]*100:.2f}%")
    
    # 4. 计算Risk Premium信号
    print("\n  Computing Risk Premium timing signal...")
    result = calc_rp_signal(pe_data['div_yield'], treasury, close, window=252)
    
    print(f"  RP均值: {result['rp_signal'].mean():.3f} | 中位: {result['rp_signal'].median():.3f}")
    print(f"  Signal>0天数: {(result['rp_signal']>0).sum()}/{len(result['rp_signal'])} ({(result['rp_signal']>0).mean()*100:.1f}%)")
    print(f"\n  === 回测结果 ===")
    print(f"  买入持有:   年化 {result['buy_hold']['AnnRet%']}% | Sharpe {result['buy_hold']['Sharpe']} | MaxDD {result['buy_hold']['MaxDD%']}%")
    print(f"  RP择时:    年化 {result['strategy']['AnnRet%']}% | Sharpe {result['strategy']['Sharpe']} | MaxDD {result['strategy']['MaxDD%']}%")
    print(f"  超额收益:   {result['excess']}%")
    
    save = {
        'method': 'risk_premium_timing_v1',
        'period': f"{close.index[0].date()}~{close.index[-1].date()}",
        'pe_source': 'stock_zh_index_hist_csindex(000300)',
        'treasury_source': 'bond_zh_us_rate',
        'rp_mean': round(float(result['rp_signal'].mean()), 4),
        'rp_std': round(float(result['rp_signal'].std()), 4),
        'strategy': result['strategy'],
        'buy_hold': result['buy_hold'],
        'excess_pct': result['excess'],
    }
    with open(os.path.join(RESULT_DIR, 'risk_premium_timing_results.json'), 'w') as f:
        json.dump(save, f, ensure_ascii=False, indent=2)
    print(f"\n✅ Results saved to results/risk_premium_timing_results.json")

if __name__ == '__main__':
    main()
