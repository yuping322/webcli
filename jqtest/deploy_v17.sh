#!/bin/bash
# ================================================================
# deploy_v17.sh - Deploy QuantGPT v17 BestShot to JQ
#
# Usage: bash deploy_v17.sh [start_date] [end_date]
# Example: bash deploy_v17.sh 2025-07-01 2026-06-30
#
# Pre-requisites:
#   1. Go to JQ platform (https://www.joinquant.com) -> New Strategy
#   2. Paste strategy.py content, compile, get algorithm_id
#   3. Fill algorithm_id below
# ================================================================

START="${1:-2025-07-01}"
END="${2:-2026-06-30}"
ALGORITHM_ID="00000000000000000000000000000000"   # ← REPLACE with your JQ algorithm_id
STRATEGY_DIR="/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v17_bestshot_csi1000"

echo "=========================================="
echo "  QuantGPT v17 BestShot Deploy"
echo "=========================================="
echo "Strategy: quantgpt_v17_bestshot_csi1000"
echo "Period:   $START ~ $END"
echo "Algorithm: $ALGORITHM_ID"
echo ""

if [ ! -f "$STRATEGY_DIR/strategy.py" ]; then
    echo "ERROR: Strategy code not found!"
    exit 1
fi
echo "Code: $(wc -l < "$STRATEGY_DIR/strategy.py") lines"

echo ""
echo "Factor set (5 OOS-validated factors, 5 orthogonal categories):"
echo "  S  money_flow_20  (money flow,  SR=2.23)  38%  ← 0% decay"
echo "  S  atr_6_inv      (low vol,     SR=1.41)  22%  ← 2% decay"
echo "  A+ pb_pure        (valuation,   IC=0.042) 15%  ← orthogonal"
echo "  A  davol_10       (volume,      SR=1.10)  15%  ← OOS validated"
echo "  A  residual_vol   (residual,    SR=0.67)  10%  ← risk control"
echo ""
echo "  vs v16 CleanPrime:"
echo "    - Dropped: mcts_top1 (IS-only, no OOS validation)"
echo "    - Added:  davol_10 (OOS SR=1.10, real volume signal)"
echo "    - Fixed:  ranking direction bugs (all 5 factors now correctly oriented)"
echo ""

echo "To deploy:"
echo "  1. Open https://www.joinquant.com -> My Strategies -> Create"
echo "  2. Paste strategy.py content into editor"
echo "  3. Set benchmark=000852.XSHG, capital=1,000,000"
echo "  4. Period=$START ~ $END, frequency=day"
echo "  5. Compile -> Run backtest"
echo "  6. Copy algorithm_id from URL bar"
echo ""
echo "  Then: node run_sequential.mjs  (auto-submits v17 + all pending)"
echo ""

echo "Or deploy via CLI (if JQ CLI tools available):"
echo "  node run-skill.js run-backtest \\"
echo "    --id YOUR_ALGORITHM_ID \\"
echo "    --code $STRATEGY_DIR/strategy.py \\"
echo "    --start $START --end $END \\"
echo "    --capital 1000000 --freq day --max-wait 1200"

exit 0
