#!/bin/bash
# ================================================================
# deploy_v13.sh - 部署 QuantGPT v13 Prime 策略到聚宽(JQ)
# 
# 用途: 当 JQ 回测配额恢复时, 提交 v13 Prime 策略回测
# 用法: bash deploy_v13.sh [start_date] [end_date]
# 示例: bash deploy_v13.sh 2026-01-01 2026-06-30
# ================================================================

START="${1:-2026-01-01}"
END="${2:-2026-06-30}"
ALGORITHM_ID="976599197dfccf40c874f67a48522b33"
STRATEGY_DIR="/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v13_prime_csi1000"
JQ_CLI_DIR="/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy"

echo "=== QuantGPT v13 Prime Deploy ==="
echo "Strategy: quantgpt_v13_prime_csi1000"
echo "Period: $START ~ $END"
echo "Algorithm: $ALGORITHM_ID"
echo ""

# Step 1: Verify code exists
if [ ! -f "$STRATEGY_DIR/strategy.py" ]; then
    echo "ERROR: Strategy code not found!"
    exit 1
fi
echo "✅ Code found: $(wc -l < "$STRATEGY_DIR/strategy.py") lines"

# Step 2: Submit backtest (handles 50001 retry automatically)
cd "$JQ_CLI_DIR"

echo "🚀 Submitting backtest (will retry on 50001)..." 
node run-skill.js run-backtest \
    --id "$ALGORITHM_ID" \
    --code "$STRATEGY_DIR/strategy.py" \
    --start "$START" \
    --end "$END" \
    --capital 1000000 \
    --freq day \
    --max-wait 1200

if [ $? -eq 0 ]; then
    echo "✅ Backtest submitted successfully!"
    echo "Results saved to: node_api/joinquant_strategy/artifacts/"
else
    echo "❌ Submission failed (likely JQ daily quota exhausted)"
    echo ""
    echo "建议操作:"
    echo "  1. 等到次日(UTC+8)再次运行: bash deploy_v13.sh"
    echo "  2. 或手动在 JQ 网页端提交"
    echo "  3. 检查 JQ 回测配额: https://www.joinquant.com"
fi
