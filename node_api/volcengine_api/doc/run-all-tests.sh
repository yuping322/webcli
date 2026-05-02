#!/bin/zsh
# Volcengine API 全量本地测试脚本
# 使用方法: cd node_api/volcengine_api && zsh doc/run-all-tests.sh

cd "$(dirname "$0")/.."
OUT="doc/FULL_TEST_RESULT.md"
RAW="doc/raw-results.jsonl"

echo "# Volcengine API Full Test" > "$OUT"
echo "" >> "$OUT"
echo "Time: $(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)" >> "$OUT"
echo "" >> "$OUT"

echo "{" > "$RAW"

run_cmd() {
  local title="$1"
  local cmd="$2"
  echo "## $title" >> "$OUT"
  echo "" >> "$OUT"
  echo '```bash' >> "$OUT"
  echo "$cmd" >> "$OUT"
  echo '```' >> "$OUT"
  echo "" >> "$OUT"
  local out=$(eval "$cmd" 2>&1)
  local code=$?
  if [ $code -eq 0 ]; then
    echo "**Status**: ✅" >> "$OUT"
  else
    echo "**Status**: ❌" >> "$OUT"
  fi
  echo "" >> "$OUT"
  echo "**Output**:" >> "$OUT"
  echo '```' >> "$OUT"
  echo "$out" >> "$OUT"
  echo '```' >> "$OUT"
  echo "" >> "$OUT"
  echo "$title: $cmd (exit=$code)"
}

run_cmd "Validate session" "node run-skill.js validate"
run_cmd "Account info" "node run-skill.js account"
run_cmd "List models" "node run-skill.js models"
run_cmd "List conversations" "node run-skill.js history --limit 3"
run_cmd "Send message" "node run-skill.js chat --message '你好' --json"
run_cmd "Help" "node run-skill.js --help"

echo "Done. Results saved to $OUT and $RAW"
