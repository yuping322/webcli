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
OUT="/Users/yuping/Downloads/git/newwebcli/webcli-final/docs/API_FULL_TEST_RESULT_$(date +%Y-%m-%d_%H%M).md"
MSG="你好，请简单介绍一下自己"
TM=90

echo "# 全量 API 接口实机测试记录" > "$OUT"
echo "> 生成时间: $(date +%Y-%m-%d_%H:%M:%S)" >> "$OUT"
echo "" >> "$OUT"

run() {
  local name=$1 dir=$2 cmd=$3
  echo "" >> "$OUT"; echo "## $name" >> "$OUT"
  echo "命令: \`$cmd\`" >> "$OUT"
  echo "输出:" >> "$OUT"; echo "\`\`\`" >> "$OUT"
  cd "$dir" || return
  timeout $TM bash -c "$cmd" >> "$OUT" 2>&1 || echo "[exit=$?]" >> "$OUT"
  echo "\`\`\`" >> "$OUT"; echo "---" >> "$OUT"
}

echo "## 一、聊天类 AI API" >> "$OUT"
run "ChatGLM"       "$ROOT/chatglm"          "node run-skill.js chat --message '$MSG' --no-stream"
run "ChatGPT"       "$ROOT/chatgpt_api"     "node run-skill.js chat --message '$MSG' --no-stream"
run "Doubao"        "$ROOT/doubao_api"      "node run-skill.js chat '$MSG' --no-stream"
run "Kimi"          "$ROOT/kimi_api"        "node run-skill.js --message '$MSG' --no-stream"
run "Gemini"        "$ROOT/gemini_api"      "node run-skill.js chat --message '$MSG' --no-stream"
run "Baidu ERNIE"   "$ROOT/baidu_api"       "node run-skill.js chat --message '$MSG' --no-stream"
run "Zhipu"         "$ROOT/zhipu-api"       "node run-skill.js chat --message '$MSG' --no-stream"
run "DeepSeek"      "$ROOT/deepseek-js-api" "node run-skill.js chat '$MSG' --no-stream"
run "Volcengine"    "$ROOT/volcengine_api"  "node run-skill.js chat --message '$MSG' --no-stream"

echo "## 二、策略/回测类 API (帮助命令)" >> "$OUT"
run "BigQuant"      "$ROOT/bigquant_strategy"   "node run-skill.js --help"
run "JoinQuant NB"  "$ROOT/joinquant_notebook"   "node run-skill.js --help"
run "JoinQuant ST"  "$ROOT/joinquant_strategy"   "node run-skill.js --help"
run "Ricequant"     "$ROOT/ricequant-wizard"     "node run-skill.js --help"
run "Ricequant ST"  "$ROOT/ricequant_strategy"    "node run-skill.js --help"
run "Guorn"         "$ROOT/guorn_strategy"       "node run-skill.js --help"
run "THSQuant"      "$ROOT/thsquant_strategy"    "node run-skill.js --help"
run "10jqka"        "$ROOT/10jqka_backtest"      "node run-skill.js --help"
run "Lixinger"      "$ROOT/lixinger-screener"    "node run-skill.js --help"

echo "" >> "$OUT"
echo "> 测试完成: $(date +%Y-%m-%d_%H:%M:%S)" >> "$OUT"
echo "结果: $OUT"
