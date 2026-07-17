#!/bin/bash
# ================================================================
# deploy_v19.sh — Deploy QuantGPT v19 Peak to JQ
#
# Usage: bash deploy_v19.sh [start_date] [end_date]
# Example: bash deploy_v19.sh 2025-07-01 2026-06-30
# ================================================================

START="${1:-2025-07-01}"
END="${2:-2026-06-30}"
ALGORITHM_ID="00000000000000000000000000000000"   # ← 替换为JQ平台algorithm_id
STRATEGY_DIR="/Users/fengzhi/Downloads/git/webcli/jqtest/strategies/quantgpt_v19_peak_csi1000"

echo "=========================================="
echo "  QuantGPT v19 Peak Deploy"
echo "=========================================="
echo "Strategy: quantgpt_v19_peak_csi1000"
echo "Period:   $START ~ $END"
echo "Algorithm: $ALGORITHM_ID"
echo ""

if [ ! -f "$STRATEGY_DIR/strategy.py" ]; then
    echo "ERROR: Strategy code not found!"
    exit 1
fi
echo "Code: $(wc -l < "$STRATEGY_DIR/strategy.py") lines"

echo ""
echo "Factor set (6 OOS-validated factors, 6 orthogonal dimensions):"
echo "  S  money_flow_20  (money flow,     SR=2.23, 0% dec)  28%"
echo "  S  atr_6_inv      (low vol,        SR=1.41, 2% dec)  20%"
echo "  A+ pb_pure        (valuation,      IC=0.042 real)    15%"
echo "  A  davol_10       (volume,         SR=1.10)          13%"
echo "  A  residual_vol   (residual vol,   SR=0.67)           9%"
echo "  A  vroc12_rev     (momentum rev,   OOS SR=1.00)      15%"
echo ""
echo "v19 vs v18 fixes:"
echo "  - money_flow: 使用v3实测模式 (close*volume + trend_factor)"
echo "  - _fetch_data: 新增money字段 (close*volume proxy)"
echo "  - vroc12_rev: dual-window确认 (12d ROC + 5d momentum filter)"
echo "  - pb_pure: 缓存fallback增强, 无缓存时直接查询valuation"
echo ""

echo "Deployment steps:"
echo "  1. Open https://www.joinquant.com -> My Strategies -> Create"
echo "  2. Copy $STRATEGY_DIR/strategy.py content into editor"
echo "  3. Set benchmark=000852.XSHG, capital=1,000,000"
echo "  4. Period=$START ~ $END, frequency=day"
echo "  5. Compile -> Run backtest"
echo "  6. Copy algorithm_id from URL bar"
echo "  7. Update batch-config.json with algorithm_id"
echo ""

echo "After deployment:"
echo "  node run_sequential.mjs"

exit 0
