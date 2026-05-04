#!/bin/bash
# Note: no set -e, we want to test all modules even if some fail

# macOS compatible timeout fallback
if ! command -v timeout >/dev/null 2>&1; then
  timeout() {
    local duration=$1
    shift
    local pid
    local waiter
    "$@" &
    pid=$!
    (sleep "$duration"; kill "$pid" 2>/dev/null) &
    waiter=$!
    wait "$pid" 2>/dev/null
    local ec=$?
    kill "$waiter" 2>/dev/null
    wait "$waiter" 2>/dev/null
    return $ec
  }
fi

ROOT="/Users/yuping/Downloads/git/newwebcli/webcli-final"
PASS=0
FAIL=0
TIMEOUT=0

run_test() {
  local name=$1
  local dir=$2
  local cmd=$3
  echo -n "Testing [$name] ... "
  cd "$ROOT/$dir" || { echo "❌ DIR_NOT_FOUND"; ((FAIL++)); return; }
  
  local output_file=$(mktemp)
  local timeout_marker=$(mktemp)
  
  # Run with timeout
  ( timeout 15 node run-skill.js $cmd > "$output_file" 2>&1 ) &
  local pid=$!
  
  # Wait for process
  wait $pid 2>/dev/null
  local ec=$?
  
  if [ $ec -eq 0 ]; then
    echo "✅ PASS"
    ((PASS++))
  elif [ $ec -eq 137 ] || [ $ec -eq 124 ] || [ $ec -eq 143 ]; then
    echo "⏱️  TIMEOUT"
    ((TIMEOUT++))
    # Kill any hanging node processes
    pkill -f "node run-skill.js $cmd" 2>/dev/null
    sleep 0.5
  else
    echo "❌ FAIL (exit: $ec)"
    ((FAIL++))
    # Show last few lines of error output for debugging
    if [ -s "$output_file" ]; then
      echo "    Error: $(tail -1 "$output_file" | cut -c1-80)"
    fi
  fi
  
  rm -f "$output_file" "$timeout_marker"
}

echo "=========================================="
echo "Comprehensive API Test - $(date)"
echo "=========================================="
echo ""

# === 1. Basic --help tests ===
echo "--- 1. --help 基础测试 ---"
run_test "zhipu-api"        "node_api/zhipu-api"            "--help"
run_test "chatglm"          "node_api/chatglm"              "--help"
run_test "baidu_api"        "node_api/baidu_api"            "--help"
run_test "chatgpt_api"      "node_api/chatgpt_api"          "--help"
run_test "deepseek"         "node_api/deepseek-js-api"      "--help"
run_test "doubao"           "node_api/doubao_api"           "--help"
run_test "gemini"           "node_api/gemini_api"           "--help"
run_test "kimi"             "node_api/kimi_api"             "--help"
run_test "volcengine"       "node_api/volcengine_api"       "--help"
run_test "bigquant_strategy" "node_api/bigquant_strategy"    "--help"
run_test "10jqka"           "node_api/10jqka_backtest"      "--help"
run_test "guorn"            "node_api/guorn_strategy"       "--help"
run_test "joinquant_strat"  "node_api/joinquant_strategy"   "--help"
run_test "ricequant"        "node_api/ricequant_strategy"   "--help"
run_test "ricequant-wizard" "node_api/ricequant-wizard"     "--help"
run_test "thsquant"         "node_api/thsquant_strategy"    "--help"
run_test "lixinger"         "node_api/lixinger-screener"    "--help"
run_test "jq_notebook"      "node_api/joinquant_notebook"   "--help"
run_test "jq_nb_example"    "node_api/examples/joinquant_notebook" "--help"
run_test "jq_strat_example" "node_api/examples/joinquant_strategy" "--help"
run_test "rq_strat_example" "node_api/examples/ricequant_strategy" "--help"
run_test "jq_strat_test"    "node_api/tests/joinquant_strategy"  "--help"
run_test "ds_bigquant"      "data_source/bigquant"          "--help"
run_test "ds_joinquant"     "data_source/joinquant"         "--help"

echo ""
echo "--- 2. ChatGLM 功能命令测试 ---"
run_test "chatglm version"   "node_api/chatglm"  "--version"
run_test "chatglm history"   "node_api/chatglm"  "history"
run_test "chatglm models"    "node_api/chatglm"  "models"
run_test "chatglm account"   "node_api/chatglm"  "account"

echo ""
echo "--- 3. 其他功能命令测试 ---"
run_test "zhipu history"     "node_api/zhipu-api"   "history"
run_test "baidu models"      "node_api/baidu_api"   "models"
run_test "chatgpt models"    "node_api/chatgpt_api" "models"

echo ""
echo "=========================================="
echo "Results: $PASS passed, $FAIL failed, $TIMEOUT timeout"
echo "=========================================="

if [ $FAIL -gt 0 ]; then
  exit 1
fi
