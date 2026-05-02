#!/bin/bash
# 全量接口测试脚本
# 运行方式: bash scripts/run-all-interface-tests.sh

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

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
LOG_DIR="/Users/yuping/Downloads/git/newwebcli/webcli-final/docs"
LOG_FILE="$LOG_DIR/全量接口测试记录_${TIMESTAMP}.md"

echo "# 全量接口测试记录" > "$LOG_FILE"
echo "测试时间: $(date)" >> "$LOG_FILE"
echo "" >> "$LOG_FILE"

log_section() {
  echo "" >> "$LOG_FILE"
  echo "## $1" >> "$LOG_FILE"
  echo "" >> "$LOG_FILE"
  echo "\`\`\`bash" >> "$LOG_FILE"
  echo "$2" >> "$LOG_FILE"
  echo "\`\`\`" >> "$LOG_FILE"
  echo "" >> "$LOG_FILE"
  echo "\`\`\`" >> "$LOG_FILE"
}

log_footer() {
  echo "\`\`\`" >> "$LOG_FILE"
  echo "" >> "$LOG_FILE"
}

# 1. baidu_api
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api/run-skill.js" ]; then
  log_section "baidu_api" "cd node_api/baidu_api && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api"
  timeout 90 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 2. chatglm
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatglm/run-skill.js" ]; then
  log_section "chatglm" "cd node_api/chatglm && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatglm"
  timeout 120 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 3. chatgpt_api
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatgpt_api/run-skill.js" ]; then
  log_section "chatgpt_api" "cd node_api/chatgpt_api && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatgpt_api"
  timeout 120 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 4. deepseek-js-api
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/deepseek-js-api/run-skill.js" ]; then
  log_section "deepseek-js-api" "cd node_api/deepseek-js-api && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/deepseek-js-api"
  timeout 90 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 5. doubao_api
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api/run-skill.js" ]; then
  log_section "doubao_api" "cd node_api/doubao_api && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api"
  timeout 90 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 6. gemini_api
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/gemini_api/run-skill.js" ]; then
  log_section "gemini_api" "cd node_api/gemini_api && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/gemini_api"
  timeout 120 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 7. zhipu-api
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/zhipu-api/run-skill.js" ]; then
  log_section "zhipu-api" "cd node_api/zhipu-api && node run-skill.js chat --message \"test\""
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/zhipu-api"
  timeout 90 node run-skill.js chat --message "test" 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 8. kimi_api - 通过认证测试
log_section "kimi_api (认证测试)" "cd node_api/common_auth && node login.js kimi --test"
cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/common_auth"
timeout 60 node login.js kimi --test 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
log_footer

# 9. 10jqka_backtest
if [ -f "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/10jqka_backtest/run-skill.js" ]; then
  log_section "10jqka_backtest" "cd node_api/10jqka_backtest && node run-skill.js"
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/10jqka_backtest"
  timeout 60 node run-skill.js 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 10. joinquant_notebook
if [ -d "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/joinquant_notebook" ]; then
  log_section "joinquant_notebook (认证测试)" "cd node_api/common_auth && node login.js joinquant --test"
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/common_auth"
  timeout 60 node login.js joinquant --test 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

# 11. ricequant-wizard
if [ -d "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/ricequant-wizard" ]; then
  log_section "ricequant-wizard (认证测试)" "cd node_api/common_auth && node login.js ricequant --test"
  cd "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/common_auth"
  timeout 60 node login.js ricequant --test 2>&1 >> "$LOG_FILE" || echo "TIMEOUT/ERROR" >> "$LOG_FILE"
  log_footer
fi

echo "✅ 测试完成! 结果保存到: $LOG_FILE"
echo "$LOG_FILE"
