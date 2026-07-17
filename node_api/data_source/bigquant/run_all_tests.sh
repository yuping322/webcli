#!/bin/bash
# BigQuant 全接口测试脚本
# 输出到 /tmp/bq_test_results.jsonl

set -e

CLI="node data_source/bigquant/bigquant_data_cli.js"
OUT="/tmp/bq_test_results.jsonl"

echo "[]" > "$OUT"

run_test() {
  local func="$1"
  local params="$2"
  local desc="$3"
  echo "========================================"
  echo "测试: $func"
  echo "参数: $params"
  echo "描述: $desc"
  echo "命令: $CLI --function $func --params '$params'"
  
  local start=$(date +%s)
  local result
  if result=$($CLI --function "$func" --params "$params" 2>/dev/null); then
    local end=$(date +%s)
    local duration=$((end - start))
    # 检查结果是否有 data 字段
    local has_data=$(echo "$result" | python3 -c "import sys,json; d=json.load(sys.stdin); print('1' if 'data' in d and (isinstance(d['data'],list) and len(d['data'])>0 or isinstance(d['data'],dict) and len(d['data'])>0 or isinstance(d['data'],list)) else '0')" 2>/dev/null || echo "0")
    local has_error=$(echo "$result" | python3 -c "import sys,json; d=json.load(sys.stdin); print('1' if 'error' in d else '0')" 2>/dev/null || echo "0")
    
    if [ "$has_error" = "1" ]; then
      echo "结果: ⚠️ 返回错误"
    elif [ "$has_data" = "1" ]; then
      echo "结果: ✅ 成功 (${duration}s)"
    else
      echo "结果: ⚠️ 空数据 (${duration}s)"
    fi
    
    # 写入 jsonl
    echo "$result" | python3 -c "import sys,json; d=json.load(sys.stdin); d['_meta']={'function':'$func','params':json.loads('$params'),'desc':'$desc','duration':$duration,'status':'ok'}; print(json.dumps(d,ensure_ascii=False))" >> "$OUT" 2>/dev/null || echo "{\"_meta\":{\"function\":\"$func\",\"params\":$params,\"desc\":\"$desc\",\"duration\":$duration,\"status\":\"parse_error\"},\"raw\":\"$result\"}" >> "$OUT"
  else
    local end=$(date +%s)
    local duration=$((end - start))
    echo "结果: ❌ 执行失败 (${duration}s)"
    echo "{\"_meta\":{\"function\":\"$func\",\"params\":$params,\"desc\":\"$desc\",\"duration\":$duration,\"status\":\"exec_error\"}}" >> "$OUT"
  fi
  echo ""
}

# 行情数据
run_test "get_stock_daily" '{"symbol":"000001.SZ","count":3}' "股票日线行情"
run_test "get_stock_daily_batch" '{"symbols":["000001.SZ","000002.SZ"],"count":3}' "批量股票日线"
run_test "get_stock_minute" '{"symbol":"000001.SZ","date":"2024-01-02","count":10}' "分钟行情"

# 估值数据
run_test "get_valuation" '{"symbol":"000001.SZ","count":3}' "股票估值"
run_test "get_index_valuation" '{"index_symbol":"000300.SH","end_date":"2024-01-02"}' "指数估值"

# 指数数据
run_test "get_index_daily" '{"symbol":"000300.SH","count":3}' "指数日线"
run_test "get_index_components" '{"index_symbol":"000300.SH"}' "指数成分股"
run_test "get_index_list" '{}' "指数列表"

# 交易日历
run_test "get_trading_calendar" '{"count":5}' "交易日历"
run_test "get_trade_days" '{"count":5}' "交易日列表"

# 股票信息
run_test "get_stock_info" '{"symbol":"000001.SZ"}' "股票基本信息"
run_test "get_all_securities" '{"types":["stock"],"count":10}' "证券列表"
run_test "get_stock_list" '{"page":1,"page_size":10}' "分页股票列表"

# 行业数据
run_test "get_industry_list" '{}' "行业分类列表"
run_test "get_industry_classification" '{"symbols":["000001.SZ","000002.SZ"]}' "行业分类"
run_test "get_stock_industry" '{"symbol":"000001.SZ"}' "个股行业"

# 财务数据
run_test "get_financial" '{"symbol":"000001.SZ","table":"balance_sheet","count":3}' "财务报表"
run_test "get_finance_indicators" '{"symbol":"000001.SZ","count":3}' "财务指标"
run_test "get_dividend" '{"symbol":"000001.SZ"}' "分红数据"

# 市场数据
run_test "get_market_spot" '{"date":"2024-01-02","count":5}' "全市场行情快照"
run_test "get_money_flow" '{"symbol":"000001.SZ","count":3}' "资金流向"
run_test "get_shareholder_data" '{"symbol":"000001.SZ"}' "股东数据"
run_test "get_suspend_data" '{"symbol":"000001.SZ"}' "停牌数据"

# 涨跌停
run_test "get_limit_up_pool" '{"date":"2024-01-02"}' "涨停股池"
run_test "get_limit_down_pool" '{"date":"2024-01-02"}' "跌停股池"
run_test "get_limit_up_stats" '{"date":"2024-01-02"}' "涨停统计"
run_test "get_limit_down_stats" '{"date":"2024-01-02"}' "跌停统计"
run_test "get_daily_market_summary" '{"date":"2024-01-02"}' "每日市场汇总"

# 融资融券
run_test "get_margin_trading" '{"symbol":"000001.SZ","count":3}' "融资融券"

# 概念
run_test "get_concept_list" '{}' "概念板块列表"
run_test "get_concept_constituents" '{"concept_code":"BK0001"}' "概念成分股"

# ST股票
run_test "get_st_stocks" '{}' "ST股票列表"
run_test "get_stock_st_mark" '{"symbol":"000004.SZ"}' "个股ST标记"

# ETF
run_test "get_etf_list" '{}' "ETF列表"
run_test "get_etf_hist" '{"symbol":"510050.SH","count":3}' "ETF历史行情"

# 可转债
run_test "get_convert_bond_list" '{}' "可转债列表"
run_test "get_convert_bond_hist" '{"symbol":"110044.SH","count":3}' "可转债历史行情"

# 宏观
run_test "get_macro_data" '{"indicator":"GDP","count":3}' "宏观数据"

# 排名数据
run_test "get_valuation_batch" '{"symbols":["000001.SZ","000002.SZ"],"date":"2024-01-02"}' "批量估值"
run_test "get_market_cap_ranking" '{"date":"2024-01-02","count":5}' "市值排名"
run_test "get_pe_ranking" '{"date":"2024-01-02","count":5}' "PE排名"
run_test "get_pb_ranking" '{"date":"2024-01-02","count":5}' "PB排名"
run_test "get_turnover_ranking" '{"date":"2024-01-02","count":5}' "换手率排名"

# 扩展行情
run_test "get_stock_real_bar1d" '{"symbol":"000001.SZ","count":3}' "未复权日线"
run_test "get_stock_bar1m" '{"symbol":"000001.SZ","date":"2026-04-30","count":10}' "1分钟行情"
run_test "get_stock_weekly" '{"symbol":"000001.SZ","count":3}' "周线行情"
run_test "get_stock_monthly" '{"symbol":"000001.SZ","count":3}' "月线行情"

# 股票状态与公司行为
run_test "get_stock_status" '{"symbol":"000001.SZ"}' "股票状态"
run_test "get_index_weights" '{"index_symbol":"000300.SH"}' "指数权重"
run_test "get_income_sheet" '{"symbol":"000001.SZ"}' "利润表"
run_test "get_balance_sheet" '{"symbol":"000001.SZ"}' "资产负债表"
run_test "get_cash_flow_sheet" '{"symbol":"000001.SZ"}' "现金流量表"
run_test "get_stock_announcement" '{"symbol":"000001.SZ","count":3}' "公告数据"
run_test "get_stock_rights_issue" '{"symbol":"000001.SZ"}' "配股数据"
run_test "get_stock_split" '{"symbol":"000001.SZ"}' "拆股数据"
run_test "get_stock_repurchase" '{"symbol":"000001.SZ"}' "回购数据"

# 宏观数据
run_test "get_macro_national_economy" '{"indicator":"GDP","count":3}' "国民经济"
run_test "get_macro_cpi" '{"count":3}' "CPI"
run_test "get_macro_ppi" '{"count":3}' "PPI"
run_test "get_macro_pmi" '{"count":3}' "PMI"

# 跨境与债券
run_test "get_hk_stock_daily" '{"symbol":"00700.HK","count":3}' "港股日线"
run_test "get_us_stock_daily" '{"symbol":"AAPL.US","count":3}' "美股日线"
run_test "get_bond_daily" '{"symbol":"110044.SH","count":3}' "债券行情"

# 基金期货期权
run_test "get_fund_list" '{}' "基金列表"
run_test "get_fund_daily" '{"symbol":"510050.SH","count":3}' "基金日线"
run_test "get_future_list" '{}' "期货列表"
run_test "get_future_daily" '{"symbol":"CF0000.CZC","count":3}' "期货日线"
run_test "get_option_daily" '{"symbol":"10000001.SH","count":3}' "期权日线"

echo "========================================"
echo "测试完成! 结果保存在 $OUT"
echo "共测试 $(wc -l < $OUT) 个接口"
