#!/bin/bash
# Sequential 50001 retry: submits one at a time, waits for completion, then submits next
# Usage: bash jqtest/retry_sequential.sh

set -e
cd "$(dirname "$0")/.."

CONFIG="jqtest/batch-config.json"
STATE_FILE="jqtest/.batch-state.json"
RESULTS_FILE="jqtest/.batch-results.ndjson"
MAX_WAIT=1800
POLL_INTERVAL=30

# Submit one at a time, wait for it to complete
node node_api/joinquant_strategy/run-skill.js submit \
  --config "$CONFIG" \
  --concurrency 1 \
  --submit-delay 30000 \
  2>&1

echo ""
echo "=== Submit phase complete. Now polling for results ==="
echo ""

# Poll remaining running tasks
node node_api/joinquant_strategy/run-skill.js resume-batch \
  --config "$CONFIG" \
  --concurrency 1 \
  --max-wait $MAX_WAIT \
  --poll-interval $POLL_INTERVAL \
  --submit-delay 60000 \
  2>&1

echo ""
echo "=== Done ==="
