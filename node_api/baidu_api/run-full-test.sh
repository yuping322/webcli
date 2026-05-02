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

cd "$(dirname "$0")"
LOG="FULL_TEST_RESULTS_$(date +%Y%m%d_%H%M%S).md"

echo "# Baidu API 全量测试结果" > "$LOG"
echo "生成时间: $(date)" >> "$LOG"
echo "" >> "$LOG"

run_cmd() {
  local desc="$1"
  shift
  echo "## $desc" >> "$LOG"
  echo "输入: \`$*\`" >> "$LOG"
  echo "输出:" >> "$LOG"
  echo '```' >> "$LOG"
  timeout 60 node run-skill.js "$@" 2>&1 >> "$LOG" || echo "(命令退出码: $?)" >> "$LOG"
  echo '```' >> "$LOG"
  echo "" >> "$LOG"
}

# 1. 基础命令
run_cmd "帮助" --help
run_cmd "历史(空)" history --limit 5
run_cmd "历史(搜索)" history --search "测试" --limit 3
run_cmd "清空历史" clear
run_cmd "模型列表" models
run_cmd "账户信息" account

# 2. 消息发送
run_cmd "发送消息" chat --message "你好，这是一个全量测试" --model EB35T

# 3. 多账户
run_cmd "列出账户" list-accounts
run_cmd "验证账户" validate-accounts
run_cmd "设置策略" set-strategy round-robin

# 4. 错误输入
run_cmd "无效命令" invalid-command
run_cmd "无效策略" set-strategy random

echo "测试完成，日志: $LOG"
