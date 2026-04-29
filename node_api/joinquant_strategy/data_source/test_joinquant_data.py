#!/usr/bin/env python
"""
JoinQuant 数据获取测试脚本

测试所有数据接口是否正常工作。

Usage:
    # 本地模式
    export JOINQUANT_USERNAME=your_username
    export JOINQUANT_PASSWORD=your_password
    python test_joinquant_data.py

    # 指定账号
    python test_joinquant_data.py --username xxx --password xxx
"""

import argparse
import json
import sys
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))


def test_function(name, func, args, expected_keys=None):
    """测试单个函数"""
    print(f"\n{'='*60}")
    print(f"测试: {name}")
    print(f"参数: {args}")
    print("-" * 60)
    try:
        result = func(**args)
        if isinstance(result, dict) and "error" in result and result["error"]:
            status = "ERROR"
            print(f"  ✗ {result.get('error', 'Unknown error')}")
        elif isinstance(result, dict) and result.get("shape", [0, 0])[0] == 0 and result.get("data", []) == []:
            status = "EMPTY"
            print(f"  - 返回空数据 (正常，部分接口不支持)")
        else:
            status = "OK"
            rows = result.get("shape", [len(result.get("data", []))])[0]
            print(f"  ✓ 返回 {rows} 条数据")
            if expected_keys and isinstance(result, dict):
                for key in expected_keys:
                    if key in result:
                        print(f"    {key}: {str(result[key])[:80]}")

        return status
    except Exception as e:
        print(f"  ✗ 异常: {e}")
        return "FAIL"


def run_tests(username=None, password=None):
    """运行所有测试"""

    # 本地模式登录
    if username and password:
        try:
            import jqdatasdk as jq
            jq.auth(username, password)
            print(f"✓ JoinQuant 登录成功: {username}")
        except ImportError:
            print("✗ jqdatasdk 未安装")
            return
        except Exception as e:
            print(f"✗ 登录失败: {e}")
            return
    elif os.getenv("JOINQUANT_USERNAME") and os.getenv("JOINQUANT_PASSWORD"):
        try:
            import jqdatasdk as jq
            jq.auth(os.getenv("JOINQUANT_USERNAME"), os.getenv("JOINQUANT_PASSWORD"))
            print(f"✓ JoinQuant 登录成功 (环境变量)")
        except Exception as e:
            print(f"✗ 登录失败: {e}")
            return

    from joinquant_data_executor import (
        FUNCTION_MAP, get_stock_daily, get_valuation, get_index_daily,
        get_index_components, get_trading_calendar, get_stock_info,
        get_industry_list, get_market_spot, get_limit_up_pool,
    )

    results = {}

    print("\n" + "="*60)
    print("JoinQuant 数据接口测试")
    print("="*60)

    # 行情数据测试
    r = test_function("get_stock_daily", get_stock_daily,
                      {"symbol": "000001.SZ", "count": 30})
    results["get_stock_daily"] = r

    r = test_function("get_valuation", get_valuation,
                      {"symbol": "000001.SZ", "end_date": "2024-01-02"})
    results["get_valuation"] = r

    r = test_function("get_index_daily", get_index_daily,
                      {"symbol": "000300.XSHG", "count": 10})
    results["get_index_daily"] = r

    r = test_function("get_index_components", get_index_components,
                      {"index_symbol": "000300.XSHG", "date": "2024-01-02"})
    results["get_index_components"] = r

    # 交易日历
    r = test_function("get_trading_calendar", get_trading_calendar,
                      {"count": 10})
    results["get_trading_calendar"] = r

    # 股票信息
    r = test_function("get_stock_info", get_stock_info,
                      {"symbol": "000001.SZ"})
    results["get_stock_info"] = r

    # 行业列表
    r = test_function("get_industry_list", get_industry_list,
                      {"level": "sw_l1"})
    results["get_industry_list"] = r

    # 全市场快照
    r = test_function("get_market_spot", get_market_spot,
                      {"date": "2024-01-02"})
    results["get_market_spot"] = r

    # 涨停股池
    r = test_function("get_limit_up_pool", get_limit_up_pool,
                      {"date": "2024-01-02"})
    results["get_limit_up_pool"] = r

    # 测试函数映射
    print("\n" + "="*60)
    print("函数映射检查")
    print("="*60)
    test_funcs = [
        "get_stock_daily", "get_stock_daily_batch", "get_stock_minute",
        "get_valuation", "get_valuation_batch",
        "get_financial", "get_finance_indicators", "get_dividend",
        "get_index_daily", "get_index_components",
        "get_trading_calendar", "get_stock_info", "get_margin_trading",
        "get_dragon_tiger_list", "get_limit_up_pool", "get_limit_down_pool",
        "get_equity_pledge", "get_restricted_release", "get_repurchase_data",
        "get_concept_list", "get_etf_list", "get_convert_bond_list",
        "get_st_stocks", "get_money_flow",
    ]
    for name in test_funcs:
        status = "✓" if name in FUNCTION_MAP else "✗"
        print(f"  {status} {name}")

    # 汇总
    print("\n" + "="*60)
    print("测试结果汇总")
    print("="*60)
    ok = sum(1 for v in results.values() if v == "OK")
    empty = sum(1 for v in results.values() if v == "EMPTY")
    fail = sum(1 for v in results.values() if v in ("ERROR", "FAIL"))

    print(f"  通过: {ok}")
    print(f"  空数据 (接口不支持): {empty}")
    print(f"  失败: {fail}")
    print(f"  总计: {len(results)}")

    return fail == 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--username", type=str, help="聚宽账号")
    parser.add_argument("--password", type=str, help="聚宽密码")
    args = parser.parse_args()

    success = run_tests(args.username, args.password)
    sys.exit(0 if success else 1)