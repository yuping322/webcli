#!/bin/bash
# 批量执行 JoinQuant API 测试
set -e

# macOS compatible timeout fallback
if ! command -v timeout >/dev/null 2>&1; then
  timeout() {
    local duration=$1
    shift
    local pid
    "$@" &
    pid=$!
    (sleep "$duration"; kill "$pid" 2>/dev/null) &
    wait "$pid" 2>/dev/null
  }
fi

CDIR="/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant"
OUT="/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/joinquant/test_results.json"

echo "[]" > "$OUT"

run_test() {
  local func="$1"
  local params="$2"
  local label="$3"
  echo "▶️ 测试: $label ($func)"
  local output
  if output=$(cd "$CDIR" && timeout 90 node joinquant_data_cli.js --function "$func" --params "$params" 2>&1); then
    echo "  ✅ 成功"
    echo "$output" | jq -s --arg func "$func" --arg label "$label" --arg params "$params" --arg raw "$output" '.[0] // {} | {function: $func, label: $label, params: $params, status: "success", result: ., raw: $raw}' >> "$OUT"
  else
    echo "  ❌ 失败"
    echo "$output" | jq -s --arg func "$func" --arg label "$label" --arg params "$params" --arg raw "$output" '{function: $func, label: $label, params: $params, status: "error", raw: $raw}' >> "$OUT"
  fi
}

# Phase 1: 底层通用查询
run_test "run_finance_query" '{"table_name":"STK_MT_TOTAL","limit":5}' "Phase1-底层通用查询"
run_test "run_macro_query" '{"table_name":"MAC_CPI_MONTH","limit":5}' "Phase1-宏观查询"

# Phase 1: 期货数据
run_test "get_future_contracts" '{}' "Phase1-期货合约列表"
run_test "get_dominant_future" '{"underlying_symbol":"CU"}' "Phase1-期货主力合约"
run_test "get_future_price" '{"symbol":"CU2501","count":5}' "Phase1-期货行情"

# Phase 1: 期权数据
run_test "get_opt_contract_info" '{"limit":5}' "Phase1-期权合约信息"
run_test "get_opt_daily_price" '{"limit":5}' "Phase1-期权日行情"

# Phase 1: 宏观数据
run_test "get_cpi_data" '{"limit":5}' "Phase1-CPI数据"
run_test "get_ppi_data" '{"limit":5}' "Phase1-PPI数据"
run_test "get_pmi_index" '{"limit":5}' "Phase1-PMI指数"

# Phase 2: 债券数据
run_test "get_bond_list" '{}' "Phase2-债券列表"
run_test "get_bond_basic_info" '{"limit":5}' "Phase2-债券基本资料"
run_test "get_conbond_basic_info" '{"limit":5}' "Phase2-可转债基本资料"

# Phase 2: 基金数据
run_test "get_fund_share_daily" '{"limit":5}' "Phase2-基金份额"
run_test "get_fund_fin_indicator" '{"limit":5}' "Phase2-基金财务指标"
run_test "get_fund_invest_target" '{"limit":5}' "Phase2-ETF跟踪指数"

# Phase 2: 财务数据
run_test "get_balance_sheet" '{"symbol":"000001.XSHE","limit":5}' "Phase2-资产负债表"
run_test "get_cash_flow" '{"symbol":"000001.XSHE","limit":5}' "Phase2-现金流量表"
run_test "get_income_statement" '{"symbol":"000001.XSHE","limit":5}' "Phase2-利润表"

# Phase 2: 指数数据
run_test "get_index_weights" '{"index_symbol":"000001.XSHG"}' "Phase2-指数成分股权重"
run_test "get_index_pe_history" '{"index_symbol":"000001.XSHG","limit":5}' "Phase2-指数PE历史"
run_test "get_index_pb_history" '{"index_symbol":"000001.XSHG","limit":5}' "Phase2-指数PB历史"

# Phase 3: 因子/技术指标
run_test "get_turnover_rate" '{"symbols":["000001.XSHE"],"start_date":"2024-01-01","end_date":"2024-01-10"}' "Phase3-换手率"
run_test "get_billboard" '{"limit":5}' "Phase3-龙虎榜"
run_test "get_fund_manager" '{"limit":5}' "Phase3-基金经理"

# Phase 3: 特色/公司数据
run_test "get_stk_managers" '{"symbol":"000001.XSHE","limit":5}' "Phase3-高管信息"
run_test "get_stk_corp_action" '{"symbol":"000001.XSHE","limit":5}' "Phase3-公司行为"
run_test "get_stk_new_share" '{"limit":5}' "Phase3-新股数据"

echo "✅ 全部测试完成，结果保存在: $OUT"
