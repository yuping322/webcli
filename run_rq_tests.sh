#!/bin/bash
CLI="/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/ricequant/ricequant_data_cli.js"
OUT="/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_PHASE1_TEST.md"
export RICEQUANT_SESSION_FILE="/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json"
export RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381"

echo "# RiceQuant Phase1 Test $(date +%Y%m%d_%H%M%S)" > "$OUT"
echo "| # | func | category | status | summary |" >> "$OUT"
echo "|---|---|---|---|---|" >> "$OUT"

run_one() {
  local idx=$1 func=$2 params=$3 category=$4
  local raw=$(node "$CLI" "$func" "$params" --no-shutdown 2>/dev/null | tail -1)
  local status="ok" summary=""
  if echo "$raw" | grep -q '"error"'; then
    local err=$(echo "$raw" | grep -o '"error"[^}]*' | head -1)
    if echo "$err" | grep -qi '不支持\|not supported\|no permission'; then status="unsupported"; else status="error"; fi
    summary="$err"
  elif echo "$raw" | grep -q '"data"'; then
    local cnt=$(echo "$raw" | grep -o '"count":[0-9]*' | head -1 | cut -d: -f2)
    local shp=$(echo "$raw" | grep -o '"shape":\[[0-9,]*\]' | head -1)
    summary="count=$cnt shape=$shp"
  else
    status="unknown"; summary="$(echo "$raw" | cut -c1-80)"
  fi
  echo "| $idx | $func | $category | $status | $summary |" >> "$OUT"
  echo "$raw" > "/tmp/rq_${func}.json"
  echo "[$idx] $func -> $status"
}

run_one 1 get_stock_daily '{"symbol":"000001.XSHE","count":5}' "行情"
run_one 2 get_call_auction '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}' "行情(修复)"
run_one 3 get_money_flow '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}' "宏观(修复)"
run_one 4 get_north_money '{"symbols":["shanghai_connect"],"start_date":"2024-01-02","end_date":"2024-01-05"}' "宏观(修复)"
run_one 5 get_margin_trading '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}' "宏观(修复)"
run_one 6 get_dragon_tiger_list '{"date":"2024-01-02"}' "事件(修复)"
run_one 7 get_block_deal '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}' "事件(修复)"
run_one 8 get_equity_pledge '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-01-05"}' "公司(修复)"
run_one 9 get_concept_list '{}' "概念(修复)"
run_one 10 get_shareholder_data '{"symbol":"000001.XSHE","start_date":"2024-01-02","end_date":"2024-12-31"}' "股东(修复)"
echo "Done. Results in $OUT"
