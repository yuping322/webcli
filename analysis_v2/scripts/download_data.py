#!/usr/bin/env python3
"""
下载A股数据用于本地分析
支持 akshare / jqdata 双源
目标: CSI500成分股 ~500只, 日线, 2021-01 ~ 当前
输出: data_cache/{code}.parquet
"""
import os,sys,json,warnings,argparse
import pandas as pd
import numpy as np
from pathlib import Path
from datetime import datetime,timedelta
warnings.filterwarnings('ignore')

DATA_DIR = Path(__file__).parent.parent / "data_cache"
DATA_DIR.mkdir(parents=True,exist_ok=True)

def download_index_components_akshare(index_code="000905.XSHG"):
    """获取指数成分股"""
    try:
        import akshare as ak
        index_map = {
            "000300.XSHG":"000300","000905.XSHG":"000905",
            "000985.XSHG":"000985","399101.XSHE":"399101",
            "000688.XSHG":"000688","399006.XSHE":"399006",
        }
        ak_code = index_map.get(index_code,index_code.split('.')[0])
        df = ak.index_stock_cons_weight_csindex(ak_code)
        return list(df["成分券代码"].apply(lambda x: f"{x}.{index_code.split('.')[1]}" if '.' in x else x))
    except ImportError:
        print("akshare not installed, fallback to hardcoded list")
        return []

def download_stock_data_akshare(stock_list,start_date="2021-01-01",end_date=None):
    """用akshare下载股票日线"""
    try:
        import akshare as ak
    except ImportError:
        print("Please install akshare: pip install akshare")
        return {}
    
    if end_date is None:
        end_date = datetime.now().strftime("%Y%m%d")
    start = start_date.replace("-","")
    end = end_date.replace("-","") if isinstance(end_date,str) else end_date
    
    results = {}
    for i,code in enumerate(stock_list):
        try:
            symbol = code.split('.')[0]
            df = ak.stock_zh_a_hist(symbol=symbol,period="daily",
                                     start_date=start,end_date=end,adjust="qfq")
            if df.empty: continue
            df = df.rename(columns={
                "日期":"date","开盘":"open","收盘":"close","最高":"high","最低":"low",
                "成交量":"volume","成交额":"amount","振幅":"amplitude",
                "涨跌幅":"pct_chg","涨跌额":"change","换手率":"turnover"
            })
            df["date"] = pd.to_datetime(df["date"])
            df["code"] = code
            df = df.sort_values("date").reset_index(drop=True)
            results[code] = df
            
            if i % 50 == 0:
                print(f"  [{i}/{len(stock_list)}] {code}")
        except Exception as e:
            print(f"  Error {code}: {e}")
    return results

def save_cache(results):
    """保存到parquet"""
    for code,df in results.items():
        safe_name = code.replace(".","_")
        df.to_parquet(DATA_DIR / f"{safe_name}.parquet")
    print(f"Saved {len(results)} stocks to {DATA_DIR}")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--index",default="000905.XSHG",help="指数代码")
    parser.add_argument("--start",default="2021-01-01")
    parser.add_argument("--max-stocks",type=int,default=500)
    args = parser.parse_args()
    
    print(f"Downloading {args.index} components...")
    stocks = download_index_components_akshare(args.index)
    if not stocks:
        stocks = [f"{i:06d}.XSHG" for i in range(600000,601000)][:args.max_stocks]
    stocks = stocks[:args.max_stocks]
    print(f"Got {len(stocks)} stocks")
    
    data = download_stock_data_akshare(stocks,args.start)
    save_cache(data)
    
    # 生成meta
    meta = {
        "index": args.index,
        "n_stocks": len(data),
        "date_range": [args.start,datetime.now().strftime("%Y-%m-%d")],
        "columns": list(list(data.values())[0].columns) if data else []
    }
    json.dump(meta,open(DATA_DIR/"meta.json","w"),ensure_ascii=False,indent=2)
    print(f"Done. {len(data)} stocks cached.")
    print(f"Meta: {meta['n_stocks']} stocks, {meta['date_range']}")

if __name__ == "__main__":
    main()
