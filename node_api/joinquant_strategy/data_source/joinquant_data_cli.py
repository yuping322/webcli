#!/usr/bin/env python
"""
JoinQuant 数据获取 CLI

命令行接口，用于调用 JoinQuant 数据获取功能。

Usage:
    # 本地模式（自动登录 jqdatasdk）
    python joinquant_data_cli.py --function get_stock_daily --symbol 000001.SZ --count 30
    python joinquant_data_cli.py --function get_valuation --symbol 600000.SH --start_date 2024-01-01 --end_date 2024-01-31
    python joinquant_data_cli.py --function get_index_components --index_symbol 000300.XSHG --date 2024-01-02
    python joinquant_data_cli.py --function get_limit_up_pool --date 2024-01-02

    # 查看所有可用函数
    python joinquant_data_cli.py --list

    # 输出到文件
    python joinquant_data_cli.py --function get_stock_daily --symbol 000001.SZ --count 30 --output result.json

Environment:
    JOINQUANT_USERNAME    聚宽账号（本地模式）
    JOINQUANT_PASSWORD    聚宽密码（本地模式）
"""

import argparse
import json
import os
import sys
from pathlib import Path

# 添加 joinquant_data_executor.py 所在目录到路径
sys.path.insert(0, str(Path(__file__).parent))


def list_functions():
    """列出所有可用函数"""
    try:
        from joinquant_data_executor import FUNCTION_MAP
        print("JoinQuant 数据获取可用函数列表：\n")
        categories = {
            "行情数据": ["get_stock_daily", "get_stock_daily_batch", "get_stock_minute", "get_call_auction"],
            "估值数据": ["get_valuation", "get_valuation_batch", "get_index_valuation"],
            "财务数据": ["get_financial", "get_finance_indicators", "get_dividend"],
            "指数与行业": ["get_index_daily", "get_index_components", "get_industry_daily",
                          "get_industry_list", "get_industry_classification"],
            "宏观与情绪": ["get_bond_yield", "get_market_spot", "get_money_flow", "get_north_money",
                          "get_north_money_holdings", "get_analyst_forecast", "get_shareholder_data",
                          "get_macro_indicator"],
            "辅助数据": ["get_trading_calendar", "get_stock_info", "get_ah_premium", "get_margin_trading"],
            "交易事件": ["get_dragon_tiger_list", "get_dragon_tiger_summary", "get_limit_up_pool",
                        "get_limit_down_pool", "get_limit_stats", "get_limit_list",
                        "get_block_deal", "get_block_deal_summary"],
            "公司事件": ["get_equity_pledge", "get_restricted_release", "get_goodwill_data",
                        "get_repurchase_data", "get_performance_forecast", "get_performance_express",
                        "get_institutional_research"],
            "板块与概念": ["get_concept_list", "get_concept_constituents", "get_stock_industry",
                         "get_name_history", "get_st_stocks"],
            "基金与可转债": ["get_etf_list", "get_etf_hist", "get_fund_nav",
                           "get_convert_bond_list", "get_convert_bond_hist",
                           "get_fund_portfolio", "get_lof_list"],
            "宏观扩展": ["get_cpi_data", "get_ppi_data", "get_pmi_index", "get_m2_supply",
                       "get_gdp", "get_gold_price", "get_crude_oil", "get_shibor_rate",
                       "get_social_financing", "get_foreign_trade", "get_currency_exchange_rate",
                       "get_macro_series"],
            "股东深度": ["get_top_shareholders", "get_top10_float_shareholders",
                       "get_institution_holdings", "get_shareholder_changes"],
        }
        for category, funcs in categories.items():
            print(f"  {category}:")
            for func in funcs:
                status = "OK" if func in FUNCTION_MAP else "N/A"
                print(f"    [{status}] {func}")
        print(f"\n  总计: {len(FUNCTION_MAP)} 个函数")
    except Exception as e:
        print(f"获取函数列表失败: {e}")


def main():
    parser = argparse.ArgumentParser(
        description="JoinQuant 数据获取 CLI",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
示例:
  %(prog)s --function get_stock_daily --symbol 000001.SZ --count 30
  %(prog)s --function get_valuation --symbol 600000.SH --start_date 2024-01-01
  %(prog)s --function get_index_components --index_symbol 000300.XSHG --date 2024-01-02
  %(prog)s --function get_limit_up_pool --date 2024-01-02 --output limit_up.json
  %(prog)s --list
        """
    )
    parser.add_argument("--function", "-f", type=str, help="要调用的函数名")
    parser.add_argument("--symbol", "-s", type=str, help="股票代码")
    parser.add_argument("--symbols", type=str, help="多个股票代码，逗号分隔")
    parser.add_argument("--index_symbol", type=str, help="指数代码")
    parser.add_argument("--fund_code", type=str, help="基金代码")
    parser.add_argument("--concept_code", type=str, help="概念代码")
    parser.add_argument("--industry_name", type=str, help="行业名称")
    parser.add_argument("--date", "-d", type=str, help="日期 (YYYY-MM-DD)")
    parser.add_argument("--start_date", type=str, help="开始日期")
    parser.add_argument("--end_date", type=str, help="结束日期")
    parser.add_argument("--count", "-c", type=int, help="获取条数")
    parser.add_argument("--adjust", type=str, default="qfq", help="复权类型 (qfq/hfq/none)")
    parser.add_argument("--freq", type=str, default="5min", help="分钟频率 (1min/5min/15min/30min/60min)")
    parser.add_argument("--table", type=str, default="income", help="报表类型 (income/balance/cashflow)")
    parser.add_argument("--period", type=str, default="quarterly", help="报告周期 (quarterly/annual/ttm)")
    parser.add_argument("--level", type=str, default="sw_l1", help="行业级别 (sw_l1/sw_l2/sw_l3)")
    parser.add_argument("--indicator_type", type=str, help="宏观指标类型")
    parser.add_argument("--indicators", type=str, help="宏观指标列表，逗号分隔")
    parser.add_argument("--output", "-o", type=str, help="输出到文件")
    parser.add_argument("--list", "-l", action="store_true", help="列出所有可用函数")
    parser.add_argument("--pretty", "-p", action="store_true", help="美化输出")
    parser.add_argument("--username", type=str, help="聚宽账号（本地模式）")
    parser.add_argument("--password", type=str, help="聚宽密码（本地模式）")

    args = parser.parse_args()

    if args.list:
        list_functions()
        return

    if not args.function:
        parser.error("--function 是必需的（或使用 --list 查看可用函数）")

    # 准备 kwargs
    kwargs = {"function": args.function}

    # 添加所有非 None 的参数
    for key, value in vars(args).items():
        if value is not None and key not in ["function", "list", "pretty", "output", "username", "password"]:
            # 处理逗号分隔的列表
            if key in ["symbols", "indicators"] and isinstance(value, str):
                kwargs[key] = [s.strip() for s in value.split(",")]
            else:
                kwargs[key] = value

    # 本地模式登录
    if args.username and args.password:
        try:
            import jqdatasdk as jq
            jq.auth(args.username, args.password)
            print(f"已登录 JoinQuant: {args.username}")
        except ImportError:
            print("警告: jqdatasdk 未安装，无法本地登录")
        except Exception as e:
            print(f"登录失败: {e}")

    # 执行函数
    try:
        from joinquant_data_executor import main as jq_main
        result = jq_main(**kwargs)

        # 格式化输出
        indent = 2 if args.pretty else None
        json_str = json.dumps(result, ensure_ascii=False, default=str, indent=indent)

        if args.output:
            with open(args.output, "w", encoding="utf-8") as f:
                f.write(json_str)
            print(f"结果已保存到: {args.output}")
        else:
            print(json_str)

    except Exception as e:
        print(f"执行失败: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
