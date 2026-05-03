#!/bin/bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"
OUT="$DIR/CLI_TEST_EXECUTION_NEW.md"

echo "# Doubao API CLI - Full Test Execution Report" > "$OUT"
echo "" >> "$OUT"
echo "Date: $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$OUT"
echo "" >> "$OUT"

run_cmd() {
  local label="$1"
  shift
  echo "" >> "$OUT"
  echo "## $label" >> "$OUT"
  echo "" >> "$OUT"
  echo "**Command:**" >> "$OUT"
  echo '```bash' >> "$OUT"
  echo "$@" >> "$OUT"
  echo '```' >> "$OUT"
  echo "" >> "$OUT"
  echo "**Output:**" >> "$OUT"
  echo '```' >> "$OUT"
  timeout 15 "$@" >> "$OUT" 2>&1 || echo "[EXIT_CODE: $?]" >> "$OUT"
  echo '```' >> "$OUT"
  echo "" >> "$OUT"
  echo "---" >> "$OUT"
}

# 1. help
run_cmd "help" node run-skill.js --help

# 2. models
run_cmd "models" node run-skill.js models

# 3. validate
run_cmd "validate" node run-skill.js validate

# 4. account
run_cmd "account" node run-skill.js account

# 5. history
run_cmd "history" node run-skill.js history

# 6. show
run_cmd "show test-id" node run-skill.js show test-id

# 7. delete
run_cmd "delete test-id" node run-skill.js delete test-id

# 8. rename
run_cmd "rename test-id New Title" node run-skill.js rename test-id "New Title"

# 9. clear
run_cmd "clear" node run-skill.js clear

# 10. chat (non-streaming, 20s timeout to avoid hanging)
run_cmd "chat hello --no-stream" node run-skill.js chat hello --no-stream

# 11. legacy validate
run_cmd "legacy --validate" node run-skill.js --validate

# 12. legacy list
run_cmd "legacy --list" node run-skill.js --list

# 13. legacy models
run_cmd "legacy --models" node run-skill.js --models

# 14. legacy account
run_cmd "legacy --account" node run-skill.js --account

echo "✅ All tests completed. Report: $OUT"
