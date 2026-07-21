#!/usr/bin/env python3
"""
数据下载框架 — 从JQ API下载OHLCV数据
====================================
功能:
  1. 下载指定指数的成分股日线数据
  2. 缓存到 parquet 文件
  3. 提供统一的 load_data() 接口

当前状态: 需要 JQ 环境 (jqdatasdk) 或聚宽研究环境才能运行
本地测试: 使用 backtests_list.json 中的日期范围做元数据查询

用法:
    from download_data import StockDataDownloader
    dl = StockDataDownloader()
    df = dl.load_or_download('000300.XSHG', start_date='2020-01-01', end_date='2026-07-21')
"""

import os
import json
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Optional, List, Dict

DATA_CACHE = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data_cache')
os.makedirs(DATA_CACHE, exist_ok=True)


class StockDataDownloader:
    """股票数据下载器"""
    
    # 常用指数
    INDEX_MAP = {
        '000300.XSHG': '沪深300',
        '000905.XSHG': '中证500',
        '000852.XSHG': '中证1000',
        '000688.XSHG': '科创50',
        '399006.XSHE': '创业板指',
        '000016.XSHG': '上证50',
    }
    
    def __init__(self, data_dir: str = DATA_CACHE):
        self.data_dir = data_dir
        self._jq_available = self._check_jq()
    
    def _check_jq(self) -> bool:
        """检查JQ环境是否可用"""
        try:
            import jqdatasdk
            return True
        except ImportError:
            return False
    
    def get_index_stocks(self, index_code: str, date: str) -> List[str]:
        """获取指数成分股 (需要JQ环境)"""
        if self._jq_available:
            from jqdatasdk import get_index_stocks
            return get_index_stocks(index_code, date=date)
        else:
            # 本地模式: 返回模拟成分股列表
            print(f"[本地模式] 指数 {index_code} 成分股需在JQ环境下载")
            return []
    
    def download_daily(self, stocks: List[str],
                       start_date: str, end_date: str,
                       fields: Optional[List[str]] = None
                       ) -> pd.DataFrame:
        """
        下载日线数据 (需要JQ环境)
        
        Parameters
        ----------
        stocks: 股票列表
        start_date, end_date: YYYY-MM-DD
        fields: 字段列表, 默认 ['open','close','high','low','volume','money','avg']
        
        Returns
        -------
        pd.DataFrame with MultiIndex (date, stock)
        """
        if not self._jq_available:
            print("[本地模式] 数据下载需在JQ环境执行")
            return pd.DataFrame()
        
        if fields is None:
            fields = ['open', 'close', 'high', 'low', 'volume', 'money', 'avg']
        
        from jqdatasdk import get_price
        df = get_price(
            stocks,
            start_date=start_date,
            end_date=end_date,
            frequency='daily',
            fields=fields,
            skip_paused=True,
            fq='pre'
        )
        return df
    
    def save_parquet(self, df: pd.DataFrame, name: str):
        """保存到 parquet"""
        path = os.path.join(self.data_dir, f'{name}.parquet')
        df.to_parquet(path)
        print(f"已保存: {path} ({len(df)} rows)")
        return path
    
    def load_parquet(self, name: str) -> Optional[pd.DataFrame]:
        """从 parquet 加载"""
        path = os.path.join(self.data_dir, f'{name}.parquet')
        if os.path.exists(path):
            return pd.read_parquet(path)
        return None
    
    def load_or_download(self, index_code: str,
                         start_date: str, end_date: str,
                         force_download: bool = False) -> pd.DataFrame:
        """
        加载或下载指数成分股数据
        
        优先从本地 parquet 加载, 不存在或 force_download 时重新下载
        """
        cache_name = index_code.replace('.', '_')
        
        if not force_download:
            df = self.load_parquet(cache_name)
            if df is not None:
                print(f"从缓存加载: {cache_name}")
                return df
        
        print(f"正在下载 {index_code} ({self.INDEX_MAP.get(index_code, '')}) "
              f"{start_date} ~ {end_date}")
        
        stocks = self.get_index_stocks(index_code, end_date)
        if not stocks:
            print(f"无成分股数据, 返回空DataFrame")
            return pd.DataFrame()
        
        # 分批下载 (JQ限制每次最多300只)
        batch_size = 100
        all_data = []
        for i in range(0, len(stocks), batch_size):
            batch = stocks[i:i + batch_size]
            df = self.download_daily(batch, start_date, end_date)
            if not df.empty:
                all_data.append(df)
        
        if all_data:
            result = pd.concat(all_data)
            self.save_parquet(result, cache_name)
            return result
        return pd.DataFrame()
    
    def get_available_data_info(self) -> Dict:
        """获取已缓存数据信息"""
        info = {}
        for f in os.listdir(self.data_dir):
            if f.endswith('.parquet'):
                path = os.path.join(self.data_dir, f)
                size_mb = os.path.getsize(path) / 1024 / 1024
                info[f] = f"{size_mb:.1f}MB"
        return info


def demo():
    dl = StockDataDownloader()
    print(f"JQ环境可用: {dl._jq_available}")
    print(f"缓存目录: {dl.data_dir}")
    cached = dl.get_available_data_info()
    if cached:
        print("已有缓存:")
        for name, size in cached.items():
            print(f"  {name}: {size}")
    else:
        print("无缓存数据, 需在JQ环境中下载")
    
    # 输出JQ平台部署脚本中需要的数据范围
    print("\n回测所需数据范围 (从 all_backtests.json 提取):")
    with open(os.path.join(os.path.dirname(os.path.dirname(DATA_CACHE)),
                           '.api-harvest', 'all_backtests.json')) as f:
        data = json.load(f)
    
    dates = [(bt['startDate'], bt['endDate'])
             for bt in data['completed'][:3]]
    for sd, ed in dates[:3]:
        print(f"  {sd} ~ {ed}")


if __name__ == '__main__':
    demo()
