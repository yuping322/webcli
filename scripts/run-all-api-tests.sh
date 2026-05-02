#!/bin/bash
set -e

# macOS compatible timeout fallback
if ! command -v timeout >/dev/null 2>&1; then
  timeout() {
    local duration=$1
    shift
    local pid
    "$@" &
    pid=$!
    (sleep "$duration"; kill "$pid" 2>/dev/null) &
    wait "$pid" 2>/dev/null
  }
fi

ROOT="/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api"
OUTPUT="/Users/yuping/Downloads/git/newwebcli/webcli-final/docs/API_FULL_TEST_RESULT_$(date +%Y-%m-%d).md"

echo "# 全量 API 接口实机测试记录" > "$OUTPUT"
echo "> 生成时间: $(date +%Y-%m-%d_%H:%M:%S)" >> "$OUTPUT"
echo "" >> "$OUTPUT"

TEST_MSG="你好，请简单介绍一下自己"
TIMEOUT=60

run_test() {
    local name=$1
    local dir=$2
    local cmd=$3
    echo "" >> "$OUTPUT"
    echo "## $name" >> "$OUTPUT"
    echo "命令: $cmd" >> "$OUTPUT"
    echo "输出:" >> "$OUTPUT"
    echo "\`\`\`" >> "$OUTPUT"
    cd "$dir" || return
    timeout $TIMEOUT bash -c "$cmd" >> "$OUTPUT" 2>&1 || echo "[exit=$?]" >> "$OUTPUT"
    echo "\`\`\`" >> "$OUTPUT"
    echo "---" >> "$OUTPUT"
}

echo "## 一、聊天类 AI API" >> "$OUTPUT"
run_test "ChatGLM" "$ROOT/chatglm" "node run-skill.js chat --message '$TEST_MSG' --no-stream"
run_test "ChatGPT" "$ROOT/chatgpt_api" "node run-skill.js chat --message '$TEST_MSG' --no-stream"
run_test "Doubao" "$ROOT/doubao_api" "node run-skill.js chat '$TEST_MSG' --no-stream"
run_test "Kimi" "$ROOT/kimi_api" "node run-skill.js --message '$TEST_MSG' --no-stream"
run_test "Gemini" "$ROOT/gemini_api" "node run-skill.js chat --message '$TEST_MSG' --no-stream"
run_test "Baidu ERNIE" "$ROOT/baidu_api" "node run-skill.js chat --message '$TEST_MSG' --no-stream"
run_test "Zhipu" "$ROOT/zhipu-api" "node run-skill.js chat --message '$TEST_MSG' --no-stream"
run_test "DeepSeek" "$ROOT/deepseek-js-api" "node run-skill.js chat '$TEST_MSG' --no-stream"
run_test "Volcengine" "$ROOT/volcengine_api" "node run-skill.js chat --message '$TEST_MSG' --no-stream"

echo "## 二、策略/回测类 API" >> "$OUTPUT"
run_test "BigQuant Strategy" "$ROOT/bigquant_strategy" "node run-skill.js --help"
run_test "JoinQuant Notebook" "$ROOT/joinquant_notebook" "node run-skill.js --help"
run_test "JoinQuant Strategy" "$ROOT/joinquant_strategy" "node run-skill.js --help"
run_test "Ricequant Wizard" "$ROOT/ricequant-wizard" "node run-skill.js --help"
run_test "Ricequant Strategy" "$ROOT/ricequant_strategy" "node run-skill.js --help"
run_test "Guorn Strategy" "$ROOT/guorn_strategy" "node run-skill.js --help"
run_test "THS Quant" "$ROOT/thsquant_strategy" "node run-skill.js --help"
run_test "10jqka Backtest" "$ROOT/10jqka_backtest" "node run-skill.js --help"
run_test "Lixinger Screener" "$ROOT/lixinger-screener" "node run-skill.js --help"

echo "" >> "$OUTPUT"
echo "> 测试完成时间: $(date +%Y-%m-%d_%H:%M:%S)" >> "$OUTPUT"
echo "结果已保存到: $OUTPUT"
