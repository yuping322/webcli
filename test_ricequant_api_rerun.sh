#!/bin/bash
# RiceQuant API 重新测试脚本
# 测试日期: $(date +%Y-%m-%d)
# 目的: 重新执行之前测试通过的16个API命令，验证是否仍然可用

export RICEQUANT_SESSION_FILE="/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/ricequant.json"
export RICEQUANT_NOTEBOOK_URL="https://www.ricequant.com/research/user/user_497381"

CLI_PATH="data_source/ricequant/ricequant_data_cli.js"
OUTPUT_FILE="/Users/yuping/Downloads/git/newwebcli/webcli-final/data_source/docs/RICEQUANT_API_RERUN_$(date +%Y%m%d).md"

echo "# RiceQuant 数据接口重新测试结果" > "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "> 测试日期: $(date +%Y-%m-%d)" >> "$OUTPUT_FILE"
echo "> 测试环境: RiceQuant Research Notebook API 远程执行" >> "$OUTPUT_FILE"
echo "> 目的: 重新验证之前通过的API是否仍然可用" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "---" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# 函数: 运行测试并记录结果
run_test() {
    local name=$1
    local args=$2
    
    echo "## $name" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "**命令**:" >> "$OUTPUT_FILE"
    echo "\`\`\`bash" >> "$OUTPUT_FILE"
    echo "node $CLI_PATH $name '$args'" >> "$OUTPUT_FILE"
    echo "\`\`\`" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "**返回**:" >> "$OUTPUT_FILE"
    echo "\`\`\`json" >> "$OUTPUT_FILE"
    
    node "$CLI_PATH" "$name" "$args" 2>&1 | head -100 >> "$OUTPUT_FILE"
    
    echo "\`\`\`" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "---" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    
    echo "✓ $name 测试完成"
    sleep 2
}

echo "开始重新测试 RiceQuant API..."
echo ""

# 1. get_stock_daily
run_test "get_stock_daily" '{"symbol":"000001.XSHE","count":5}'

# 2. get_stock_minute
run_test "get_stock_minute" '{"symbol":"000001.XSHE","freq":"5min","count":10}'

# 3. get_index_daily
run_test "get_index_daily" '{"symbol":"000300.XSHG","count":5}'

# 4. get_index_components
run_test "get_index_components" '{"index_symbol":"000300.XSHG"}'

# 5. get_stock_industry
run_test "get_stock_industry" '{"symbol":"000001.XSHE"}'

# 6. get_market_spot
run_test "get_market_spot" '{"date":"2026-04-29"}'

# 7. get_trading_calendar
run_test "get_trading_calendar" '{"count":3}'

# 8. get_trade_days
run_test "get_trade_days" '{"count":5}'

# 9. get_limit_up_pool
run_test "get_limit_up_pool" '{"date":"2026-04-29"}'

# 10. get_limit_down_pool
run_test "get_limit_down_pool" '{"date":"2026-04-29"}'

# 11. get_limit_list
run_test "get_limit_list" '{"symbol":"000001.XSHE","start_date":"2024-01-01","end_date":"2024-12-31"}'

# 12. get_st_stocks
run_test "get_st_stocks" '{}'

# 13. get_etf_hist
run_test "get_etf_hist" '{"symbol":"510300.XSHG","count":5}'

# 14. get_fund_nav
run_test "get_fund_nav" '{"symbol":"510300.XSHG","count":5}'

# 15. get_convert_bond_list
run_test "get_convert_bond_list" '{}'

# 16. get_futures_daily
run_test "get_futures_daily" '{"symbol":"IF2401","count":5}'

echo ""
echo "=========================================="
echo "测试完成！结果已保存到:"
echo "$OUTPUT_FILE"
echo "=========================================="
