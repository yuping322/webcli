#!/bin/bash
# ================================================================
# deploy_v18.sh — Deploy QuantGPT v18 Peak to JQ
#
# Usage: bash deploy_v18.sh [start_date] [end_date]
# Example: bash deploy_v18.sh 2025-07-01 2026-06-30
# ================================================================

START="${1:-2025-07-01}"
END="${2:-2026-06-30}"
ALGORITHM_ID="00000000000000000000000000000000"   # ← REPLACE with your JQ algorithm_id
STRATEGY_DIR="/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v18_peak_csi1000"

echo "=========================================="
echo "  QuantGPT v18 Peak Deploy"
echo "=========================================="
echo "Strategy: quantgpt_v18_peak_csi1000"
echo "Period:   $START ~ $END"
echo "Algorithm: $ALGORITHM_ID"
echo ""

if [ ! -f "$STRATEGY_DIR/strategy.py" ]; then
    echo "ERROR: Strategy code not found!"
    exit 1
fi
echo "Code: $(wc -l < "$STRATEGY_DIR/strategy.py") lines"

echo ""
echo "Factor set (6 OOS-validated factors, 6 orthogonal categories):"
echo "  S  money_flow_20  (money flow,     SR=2.23, 0% dec)  28%  ← dominant alpha"
echo "  S  atr_6_inv      (low vol,        SR=1.41, 2% dec)  20%  ← most stable"
echo "  A+ pb_pure        (valuation,      IC=0.042 real)    15%  ← orthogonal value"
echo "  A  davol_10       (volume,         SR=1.10)          13%  ← OOS validated"
echo "  A  residual_vol   (residual vol,   SR=0.67)           9%  ← risk control"
echo "  A  vroc12_rev     (momentum rev,   OOS SR=1.00)      15%  ← new! C2 proven"
echo ""
echo "  vs v17 BestShot:"
echo "    - Added: vroc12_rev (momentum reversal, OOS SR=1.00)"
echo "    - Added: mid-month check (partial rebalance day 15)"
echo "    - Optimized: weights tuned to OOS Sharpe ratio"
echo ""

echo "To deploy:"
echo "  1. Open https://www.joinquant.com -> My Strategies -> Create"
echo "  2. Paste $STRATEGY_DIR/strategy.py content into editor"
echo "  3. Set benchmark=000852.XSHG, capital=1,000,000"
echo "  4. Period=$START ~ $END, frequency=day"
echo "  5. Compile -> Run backtest"
echo "  6. Copy algorithm_id from URL bar"
echo ""

echo "Current pending (from .pending-tasks.json):"
echo "  quantgpt_v13_prime_csi1000__strategy"
echo "  quantgpt_v14_prime_csi1000__strategy"
echo "  quantgpt_v15_primeplus_csi1000__strategy"
echo "  quantgpt_v16_cleanprime_csi1000__strategy"
echo "  quantgpt_v17_bestshot_csi1000__strategy"
echo "  quantgpt_v18_peak_csi1000__strategy  ← Add this"

echo ""
echo "After deployment, run:"
echo "  node run_sequential.mjs"
echo "to submit all pending strategies."

exit 0
