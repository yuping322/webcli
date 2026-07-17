#!/bin/bash
# ================================================================
# deploy_v15.sh - 部署 QuantGPT v15 Prime+ 策略到聚宽(JQ)
# 
# 用途: 提交 quantgpt_v15_primeplus_csi1000 策略回测
# 用法: bash deploy_v15.sh [start_date] [end_date]
# 示例: bash deploy_v15.sh 2025-07-01 2026-06-30
# 
# 前置条件:
#   1. 在 JQ 平台 (https://www.joinquant.com) 创建策略
#   2. 将 strategy.py 内容粘贴到策略编辑器
#   3. 编译保存, 获取 algorithm_id
#   4. 将 algorithm_id 填入下方变量
# ================================================================

START="${1:-2025-07-01}"
END="${2:-2026-06-30}"
ALGORITHM_ID="00000000000000000000000000000000"   # ← 替换为你的JQ算法ID
STRATEGY_DIR="/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v15_primeplus_csi1000"
JQ_CLI_DIR="/Users/fengzhi/Downloads/git/webcli/node_api/joinquant_strategy"

echo "=========================================="
echo "  QuantGPT v15 Prime+ Deploy"
echo "=========================================="
echo "Strategy: quantgpt_v15_primeplus_csi1000"
echo "Period:   $START ~ $END"
echo "Algorithm: $ALGORITHM_ID"
echo ""

if [ ! -f "$STRATEGY_DIR/strategy.py" ]; then
    echo "ERROR: Strategy code not found!"
    exit 1
fi
echo "Code found: $(wc -l < "$STRATEGY_DIR/strategy.py") lines"

echo ""
echo "因子组合:"
echo "  S  money_flow_20 (资金流, SR=2.23)"
echo "  S  atr_6_inv     (低波,   SR=1.41)"
echo "  A+ pb_pure       (估值,   IC=+0.042)"
echo "  A  davol_10      (量价波动, SR=1.10)"
echo "  B  mcts_ensemble (量价背离, IS SR=1.93)"
echo "  A  residual_vol  (残余波动, SR=0.67)"
echo "  A  vroc12_rev    (动量反转, OOS SR=1.0)"
echo ""

cd "$JQ_CLI_DIR" || {
    echo "WARNING: JQ CLI not found at $JQ_CLI_DIR"
    echo ""
    echo "Manual submission:"
    echo "  1. Copy $STRATEGY_DIR/strategy.py content"
    echo "  2. Open https://www.joinquant.com -> 我的策略 -> 创建新策略"
    echo "  3. Paste code, set period=$START ~ $END, capital=1000000"
    echo "  4. Set benchmark=000852.XSHG, run backtest"
    exit 0
}

echo "Submitting backtest..."
node run-skill.js run-backtest \
    --id "$ALGORITHM_ID" \
    --code "$STRATEGY_DIR/strategy.py" \
    --start "$START" \
    --end "$END" \
    --capital 1000000 \
    --freq day \
    --max-wait 1200

if [ $? -eq 0 ]; then
    echo "Backtest submitted successfully!"
else
    echo "Submission failed (likely JQ daily quota)"
    echo "Retry tomorrow: bash deploy_v15.sh $START $END"
fi
