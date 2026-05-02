#!/usr/bin/env python
"""
JoinQuant 新增接口测试脚本

测试 Phase 1, Phase 2, Phase 3 新增的接口。
"""

import sys
import json
import pandas as pd
from datetime import datetime, timedelta

# 导入 executor
from joinquant_data_executor import JoinQuantDataExecutor

def test_phase1_query_methods():
    """测试 Phase 1: 底层通用查询能力"""
    print("\n=== Phase 1: 底层通用查询能力 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 run_finance_query
    try:
        result = executor.run_finance_query('STK_MT_TOTAL', limit=5)
        print(f"run_finance_query: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"run_finance_query ERROR: {e}")
    
    # 测试 run_macro_query
    try:
        result = executor.run_macro_query('MAC_CPI_MONTH', limit=5)
        print(f"run_macro_query: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"run_macro_query ERROR: {e}")

def test_phase1_futures():
    """测试 Phase 1: 期货数据接口"""
    print("\n=== Phase 1: 期货数据接口 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_future_contracts
    try:
        result = executor.get_future_contracts()
        print(f"get_future_contracts: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_future_contracts ERROR: {e}")
    
    # 测试 get_dominant_future
    try:
        result = executor.get_dominant_future('CU')
        print(f"get_dominant_future: {result}")
    except Exception as e:
        print(f"get_dominant_future ERROR: {e}")
    
    # 测试 get_future_info
    try:
        result = executor.get_future_info('CU2501')
        print(f"get_future_info: {result}")
    except Exception as e:
        print(f"get_future_info ERROR: {e}")
    
    # 测试 get_future_price
    try:
        result = executor.get_future_price('CU2501', count=5)
        print(f"get_future_price: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_future_price ERROR: {e}")

def test_phase1_options():
    """测试 Phase 1: 期权数据接口"""
    print("\n=== Phase 1: 期权数据接口 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_opt_contract_info
    try:
        result = executor.get_opt_contract_info(limit=5)
        print(f"get_opt_contract_info: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_opt_contract_info ERROR: {e}")
    
    # 测试 get_opt_daily_price
    try:
        result = executor.get_opt_daily_price(limit=5)
        print(f"get_opt_daily_price: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_opt_daily_price ERROR: {e}")
    
    # 测试 get_opt_list
    try:
        result = executor.get_opt_list(limit=5)
        print(f"get_opt_list: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_opt_list ERROR: {e}")

def test_phase1_macro():
    """测试 Phase 1: 宏观数据接口"""
    print("\n=== Phase 1: 宏观数据接口 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_cpi_data
    try:
        result = executor.get_cpi_data(limit=5)
        print(f"get_cpi_data: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_cpi_data ERROR: {e}")
    
    # 测试 get_ppi_data
    try:
        result = executor.get_ppi_data(limit=5)
        print(f"get_ppi_data: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_ppi_data ERROR: {e}")
    
    # 测试 get_pmi_index
    try:
        result = executor.get_pmi_index(limit=5)
        print(f"get_pmi_index: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_pmi_index ERROR: {e}")
    
    # 测试 get_gdp
    try:
        result = executor.get_gdp(limit=5)
        print(f"get_gdp: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_gdp ERROR: {e}")

def test_phase2_bonds():
    """测试 Phase 2: 债券数据接口"""
    print("\n=== Phase 2: 债券数据接口 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_bond_list
    try:
        result = executor.get_bond_list()
        print(f"get_bond_list: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_bond_list ERROR: {e}")
    
    # 测试 get_bond_basic_info
    try:
        result = executor.get_bond_basic_info(limit=5)
        print(f"get_bond_basic_info: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_bond_basic_info ERROR: {e}")
    
    # 测试 get_conbond_basic_info
    try:
        result = executor.get_conbond_basic_info(limit=5)
        print(f"get_conbond_basic_info: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_conbond_basic_info ERROR: {e}")

def test_phase2_funds():
    """测试 Phase 2: 基金数据增强"""
    print("\n=== Phase 2: 基金数据增强 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_fund_share_daily
    try:
        result = executor.get_fund_share_daily(limit=5)
        print(f"get_fund_share_daily: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_fund_share_daily ERROR: {e}")
    
    # 测试 get_fund_fin_indicator
    try:
        result = executor.get_fund_fin_indicator(limit=5)
        print(f"get_fund_fin_indicator: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_fund_fin_indicator ERROR: {e}")
    
    # 测试 get_fund_invest_target
    try:
        result = executor.get_fund_invest_target(limit=5)
        print(f"get_fund_invest_target: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_fund_invest_target ERROR: {e}")

def test_phase2_financial():
    """测试 Phase 2: 财务数据增强"""
    print("\n=== Phase 2: 财务数据增强 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_balance_sheet
    try:
        result = executor.get_balance_sheet('000001.XSHE', limit=5)
        print(f"get_balance_sheet: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_balance_sheet ERROR: {e}")
    
    # 测试 get_cash_flow
    try:
        result = executor.get_cash_flow('000001.XSHE', limit=5)
        print(f"get_cash_flow: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_cash_flow ERROR: {e}")
    
    # 测试 get_income_statement
    try:
        result = executor.get_income_statement('000001.XSHE', limit=5)
        print(f"get_income_statement: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_income_statement ERROR: {e}")

def test_phase2_index():
    """测试 Phase 2: 指数数据增强"""
    print("\n=== Phase 2: 指数数据增强 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_index_weights
    try:
        result = executor.get_index_weights('000001.XSHG')
        print(f"get_index_weights: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_index_weights ERROR: {e}")
    
    # 测试 get_index_pe_history
    try:
        result = executor.get_index_pe_history('000001.XSHG', limit=5)
        print(f"get_index_pe_history: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_index_pe_history ERROR: {e}")
    
    # 测试 get_index_pb_history
    try:
        result = executor.get_index_pb_history('000001.XSHG', limit=5)
        print(f"get_index_pb_history: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_index_pb_history ERROR: {e}")

def test_phase3_factors():
    """测试 Phase 3: 因子/技术指标"""
    print("\n=== Phase 3: 因子/技术指标 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_turnover_rate
    try:
        result = executor.get_turnover_rate(['000001.XSHE'], start_date='2024-01-01', end_date='2024-01-10')
        print(f"get_turnover_rate: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_turnover_rate ERROR: {e}")
    
    # 测试 get_billboard
    try:
        result = executor.get_billboard(limit=5)
        print(f"get_billboard: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_billboard ERROR: {e}")
    
    # 测试 get_fund_manager
    try:
        result = executor.get_fund_manager(limit=5)
        print(f"get_fund_manager: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_fund_manager ERROR: {e}")

def test_phase3_company():
    """测试 Phase 3: 特色/公司数据增强"""
    print("\n=== Phase 3: 特色/公司数据增强 ===")
    executor = JoinQuantDataExecutor()
    
    # 测试 get_stk_managers
    try:
        result = executor.get_stk_managers('000001.XSHE', limit=5)
        print(f"get_stk_managers: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_stk_managers ERROR: {e}")
    
    # 测试 get_stk_corp_action
    try:
        result = executor.get_stk_corp_action('000001.XSHE', limit=5)
        print(f"get_stk_corp_action: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_stk_corp_action ERROR: {e}")
    
    # 测试 get_stk_new_share
    try:
        result = executor.get_stk_new_share(limit=5)
        print(f"get_stk_new_share: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_stk_new_share ERROR: {e}")
    
    # 测试 get_stk_suspension
    try:
        result = executor.get_stk_suspension('000001.XSHE', limit=5)
        print(f"get_stk_suspension: {len(result) if result is not None else 0} rows")
    except Exception as e:
        print(f"get_stk_suspension ERROR: {e}")

def main():
    print("=" * 60)
    print("JoinQuant 新增接口测试")
    print("=" * 60)
    
    test_phase1_query_methods()
    test_phase1_futures()
    test_phase1_options()
    test_phase1_macro()
    test_phase2_bonds()
    test_phase2_funds()
    test_phase2_financial()
    test_phase2_index()
    test_phase3_factors()
    test_phase3_company()
    
    print("\n" + "=" * 60)
    print("测试完成")
    print("=" * 60)

if __name__ == '__main__':
    main()
