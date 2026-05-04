#!/bin/bash
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
OUT="$DIR/QUICK_TEST_RESULT.txt"

echo "=== Doubao CLI Quick Test ===" > "$OUT"
echo "Date: $(date)" >> "$OUT"
echo "" >> "$OUT"

echo "[1] models" >> "$OUT"
node run-skill.js models >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[2] validate" >> "$OUT"
node run-skill.js validate >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[3] account" >> "$OUT"
node run-skill.js account >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[4] history" >> "$OUT"
node run-skill.js history >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[5] show test-id" >> "$OUT"
node run-skill.js show test-id >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[6] delete test-id" >> "$OUT"
node run-skill.js delete test-id >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[7] rename test-id New Title" >> "$OUT"
node run-skill.js rename test-id "New Title" >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[8] clear" >> "$OUT"
node run-skill.js clear >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[9] chat hello --no-stream" >> "$OUT"
node run-skill.js chat hello --no-stream >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[10] --validate (legacy)" >> "$OUT"
node run-skill.js --validate >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[11] --list (legacy)" >> "$OUT"
node run-skill.js --list >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "[12] --account-stats" >> "$OUT"
node run-skill.js --account-stats >> "$OUT" 2>&1
echo "exit: $?" >> "$OUT"
echo "---" >> "$OUT"

echo "Done. Output saved to $OUT"
