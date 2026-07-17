#!/usr/bin/env python
"""
BigQuant 数据接口测试脚本

在 BigQuant Notebook 环境中运行，测试各个数据获取函数。
"""

import sys
import json
import pandas as pd
from datetime import datetime, timedelta

# 导入 executor
from bigquant_data_executor import BigQuantDataExecutor, _to_dict

def test_stock_daily():
    """测试获取股票日线行情"""
    executor = BigQuantDataExecutor()
    result = executor.get_stock_daily(symbol='000001.SZ', count=5)
    print(f"get_stock_daily: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_stock_daily_batch():
    """测试批量获取股票日线行情"""
    executor = BigQuantDataExecutor()
    result = executor.get_stock_daily_batch(symbols=['000001.SZ', '000002.SZ'], count=3)
    print(f"get_stock_daily_batch: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_valuation():
    """测试获取股票估值数据"""
    executor = BigQuantDataExecutor()
    result = executor.get_valuation(symbol='000001.SZ', end_date='2024-01-02')
    print(f"get_valuation: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_index_daily():
    """测试获取指数日线行情"""
    executor = BigQuantDataExecutor()
    result = executor.get_index_daily(symbol='000300.SH', count=5)
    print(f"get_index_daily: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_index_components():
    """测试获取指数成分股"""
    executor = BigQuantDataExecutor()
    result = executor.get_index_components(index_symbol='000300.SH')
    print(f"get_index_components: {result.get('count', 0)} stocks")
    assert 'data' in result
    return result

def test_trading_calendar():
    """测试获取交易日历"""
    executor = BigQuantDataExecutor()
    result = executor.get_trading_calendar(count=10)
    print(f"get_trading_calendar: {result.get('count', 0)} days")
    assert 'data' in result
    return result

def test_stock_info():
    """测试获取股票基本信息"""
    executor = BigQuantDataExecutor()
    result = executor.get_stock_info(symbol='000001.SZ')
    print(f"get_stock_info: {bool(result.get('data'))}")
    assert 'data' in result
    return result

def test_all_securities():
    """测试获取证券列表"""
    executor = BigQuantDataExecutor()
    result = executor.get_all_securities(types=['stock'], count=10)
    print(f"get_all_securities: {result.get('count', 0)} securities")
    assert 'data' in result
    return result

def test_industry_list():
    """测试获取行业分类列表"""
    executor = BigQuantDataExecutor()
    result = executor.get_industry_list()
    print(f"get_industry_list: {result.get('count', 0)} industries")
    assert 'data' in result
    return result

def test_financial():
    """测试获取财务报表"""
    executor = BigQuantDataExecutor()
    result = executor.get_financial(symbol='000001.SZ', table='balance_sheet', start_date='2023-01-01', end_date='2023-12-31')
    print(f"get_financial: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_market_spot():
    """测试获取全市场行情快照"""
    executor = BigQuantDataExecutor()
    result = executor.get_market_spot(date='2024-01-02', count=10)
    print(f"get_market_spot: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_limit_up_pool():
    """测试获取涨停股池"""
    executor = BigQuantDataExecutor()
    result = executor.get_limit_up_pool(date='2024-01-02')
    print(f"get_limit_up_pool: {result.get('shape', [])} rows")
    assert 'data' in result
    return result

def test_concept_list():
    """测试获取概念板块列表"""
    executor = BigQuantDataExecutor()
    result = executor.get_concept_list()
    print(f"get_concept_list: {result.get('count', 0)} concepts")
    assert 'data' in result
    return result

def run_all_tests():
    """运行所有测试"""
    tests = [
        ('test_stock_daily', test_stock_daily),
        ('test_stock_daily_batch', test_stock_daily_batch),
        ('test_valuation', test_valuation),
        ('test_index_daily', test_index_daily),
        ('test_index_components', test_index_components),
        ('test_trading_calendar', test_trading_calendar),
        ('test_stock_info', test_stock_info),
        ('test_all_securities', test_all_securities),
        ('test_industry_list', test_industry_list),
        ('test_financial', test_financial),
        ('test_market_spot', test_market_spot),
        ('test_limit_up_pool', test_limit_up_pool),
        ('test_concept_list', test_concept_list),
    ]
    
    results = {}
    failed = []
    
    for name, test_func in tests:
        try:
            print(f"\n--- Testing {name} ---")
            result = test_func()
            results[name] = {'status': 'success', 'result': result}
        except Exception as e:
            print(f"ERROR: {e}")
            results[name] = {'status': 'failed', 'error': str(e)}
            failed.append(name)
    
    print(f"\n{'='*50}")
    print(f"Test Summary: {len(tests)} total, {len(tests) - len(failed)} passed, {len(failed)} failed")
    if failed:
        print(f"Failed tests: {', '.join(failed)}")
    print(f"{'='*50}")
    
    return results

if __name__ == '__main__':
    if len(sys.argv) > 1:
        test_name = sys.argv[1]
        test_func = globals().get(test_name)
        if test_func and callable(test_func):
            print(f"Running {test_name}...")
            result = test_func()
            print(json.dumps(result, ensure_ascii=False, indent=2, default=str))
        else:
            print(f"Unknown test: {test_name}")
            print(f"Available tests: {[k for k in globals().keys() if k.startswith('test_')]}")
    else:
        results = run_all_tests()
