#!/bin/bash
ROOT="/Users/yuping/Downloads/git/newwebcli/webcli-final"
DOC="$ROOT/docs/API_FULL_TEST_RESULT_$(date +%Y%m%d_%H%M%S).md"
mkdir -p "$ROOT/docs"

echo "# 全量 API 接口实机测试记录" > "$DOC"
echo "> 测试时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$DOC"
echo "> 状态: 🔄 运行中..." >> "$DOC"
echo "" >> "$DOC"

log() { echo "[$(date +%H:%M:%S)] $*" >> /tmp/api_test_progress.txt; }

test_one() {
  local name="$1" dir="$2" args="$3" max="${4:-120}"
  local tmp="/tmp/api_${name// /_}.log"
  log "开始: $name"
  echo "" >> "$DOC"
  echo "## $name" >> "$DOC"
  echo "命令: \`$args\`" >> "$DOC"
  echo "目录: \`$dir\`" >> "$DOC"
  echo "" >> "$DOC"
  echo "**返回结果:**" >> "$DOC"
  echo "\`\`\`" >> "$DOC"
  
  (
    cd "$dir" || exit 1
    sh -c "$args" > "$tmp" 2>&1 &
    local pid=$! waited=0
    while kill -0 $pid 2>/dev/null && [ $waited -lt $max ]; do
      sleep 1
      waited=$((waited + 1))
    done
    if kill -0 $pid 2>/dev/null; then
      kill -9 $pid 2>/dev/null
      wait $pid 2>/dev/null
      echo "[⏱️ 超时: ${max}秒]" >> "$tmp"
    fi
  )
  
  [ -f "$tmp" ] && tail -60 "$tmp" >> "$DOC" || echo "[无输出]" >> "$DOC"
  rm -f "$tmp"
  echo "" >> "$DOC"
  echo "\`\`\`" >> "$DOC"
  echo "---" >> "$DOC"
  log "完成: $name"
}

echo "## 一、纯 API 接口" >> "$DOC"
test_one "DeepSeek" "$ROOT/node_api/deepseek-js-api" "node run-skill.js chat test 2>&1" 60
test_one "Doubao" "$ROOT/node_api/doubao_api" "node run-skill.js chat 'hello' 2>&1" 60

echo "## 二、浏览器类 AI 接口" >> "$DOC"
test_one "ChatGLM" "$ROOT/node_api/chatglm" "node run-skill.js chat --message 'hello' 2>&1" 180
test_one "Baidu ERNIE" "$ROOT/node_api/baidu_api" "node run-skill.js chat --message 'hello' 2>&1" 180
test_one "Zhipu" "$ROOT/node_api/zhipu-api" "node run-skill.js chat --message 'hello' 2>&1" 180
test_one "ChatGPT" "$ROOT/node_api/chatgpt_api" "node run-skill.js chat --message 'hello' 2>&1" 180
test_one "Kimi" "$ROOT/node_api/kimi_api" "node run-skill.js chat --message 'hello' 2>&1" 180
test_one "Gemini" "$ROOT/node_api/gemini_api" "node run-skill.js chat --message 'hello' 2>&1" 180
test_one "Volcengine" "$ROOT/node_api/volcengine_api" "node run-skill.js chat --message 'hello' 2>&1" 180

echo "## 三、数据/策略接口" >> "$DOC"
test_one "BigQuant Data" "$ROOT/data_source/bigquant" "node run-skill.js 2>&1" 60
test_one "JoinQuant Data" "$ROOT/data_source/joinquant" "node run-skill.js 2>&1" 60
test_one "BigQuant Strategy" "$ROOT/node_api/bigquant_strategy" "node run-skill.js 2>&1" 60
test_one "JoinQuant Strategy" "$ROOT/node_api/joinquant_strategy" "node run-skill.js 2>&1" 60
test_one "JoinQuant Notebook" "$ROOT/node_api/joinquant_notebook" "node run-skill.js 2>&1" 60
test_one "RiceQuant Strategy" "$ROOT/node_api/ricequant_strategy" "node run-skill.js 2>&1" 60
test_one "RiceQuant Wizard" "$ROOT/node_api/ricequant-wizard" "node run-skill.js 2>&1" 60
test_one "Guorn Strategy" "$ROOT/node_api/guorn_strategy" "node run-skill.js 2>&1" 60
test_one "THSQuant Strategy" "$ROOT/node_api/thsquant_strategy" "node run-skill.js 2>&1" 60
test_one "10jqka Backtest" "$ROOT/node_api/10jqka_backtest" "node run-skill.js 2>&1" 60
test_one "Lixinger Screener" "$ROOT/node_api/lixinger-screener" "node run-skill.js 2>&1" 60

echo "" >> "$DOC"
echo "> 测试完成时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$DOC"
log "全部完成！"
