#!/bin/bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"
OUT="$DIR/CLI_TEST_EXECUTION_NEW.md"
echo "# Doubao CLI Test Run ($(date -u +%Y-%m-%d))" > "$OUT"
for cmd in "validate" "models" "account" "history" "show test-id" "delete test-id" "rename test-id NewTitle" "clear" "chat hello"; do
  echo "" >> "$OUT"
  echo "## Command: $cmd" >> "$OUT"
  echo '```' >> "$OUT"
  node run-skill.js $cmd >> "$OUT" 2>&1 || true
  echo '```' >> "$OUT"
done
echo "Done. See $OUT"
