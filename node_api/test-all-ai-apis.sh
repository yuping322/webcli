#!/bin/bash
# AI Chat API 全量测试脚本
# 运行所有 AI chat 接口并记录结果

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

OUTPUT_DIR="/Users/yuping/Downloads/git/newwebcli/webcli-final/docs"
OUTPUT_FILE="$OUTPUT_DIR/AI_CHAT_API_TEST_RESULT_$(date +%Y-%m-%d).md"

mkdir -p "$OUTPUT_DIR"

echo "# AI Chat API 全量测试结果" > "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "> 运行日期: $(date +%Y-%m-%d)" >> "$OUTPUT_FILE"
echo "> 运行时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "---" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# 测试消息
TEST_MSG="你好，请用一句话介绍自己"

test_api() {
    local name=$1
    local dir=$2
    local cmd=$3
    
    echo "## $name" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "**命令**:" >> "$OUTPUT_FILE"
    echo "\`\`\`bash" >> "$OUTPUT_FILE"
    echo "cd $dir && $cmd" >> "$OUTPUT_FILE"
    echo "\`\`\`" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "**返回**:" >> "$OUTPUT_FILE"
    echo "\`\`\`" >> "$OUTPUT_FILE"
    
    cd "$dir" || return 1
    timeout 120 bash -c "$cmd" 2>&1 >> "$OUTPUT_FILE" || {
        echo "[超时或失败，退出码: $?]" >> "$OUTPUT_FILE"
    }
    
    echo "\`\`\`" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "---" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
}

# 1. Baidu
test_api "1. Baidu (文心一言)" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api" \
    "node run-skill.js chat --message '$TEST_MSG' --no-stream"

# 2. Volcengine (火山引擎)
test_api "2. Volcengine (豆包)" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/volcengine_api" \
    "node run-skill.js chat --message '$TEST_MSG' --no-stream"

# 3. Kimi
test_api "3. Kimi" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/kimi_api" \
    "node run-skill.js --message '$TEST_MSG' --no-stream"

# 4. ChatGPT
test_api "4. ChatGPT" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatgpt_api" \
    "node run-skill.js chat '$TEST_MSG' --no-stream"

# 5. DeepSeek
test_api "5. DeepSeek" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/deepseek-js-api" \
    "node run-skill.js chat '$TEST_MSG' --no-stream"

# 6. Doubao
test_api "6. Doubao" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api" \
    "node run-skill.js chat '$TEST_MSG' --no-stream"

# 7. Gemini
test_api "7. Gemini" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/gemini_api" \
    "node run-skill.js chat --message '$TEST_MSG' --no-stream"

# 8. ChatGLM
test_api "8. ChatGLM" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatglm" \
    "node run-skill.js chat --message '$TEST_MSG' --no-stream"

# 9. Zhipu
test_api "9. Zhipu" \
    "/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/zhipu-api" \
    "node run-skill.js chat --message '$TEST_MSG' --no-stream"

echo "测试完成，结果保存至: $OUTPUT_FILE"
