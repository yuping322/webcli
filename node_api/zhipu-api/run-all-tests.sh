#!/bin/bash
# ZhipuAI API 全量测试脚本
# 用法: bash run-all-tests.sh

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

ZHIPU_DIR="$(cd "$(dirname "$0")" && pwd)"
OUTPUT_FILE="$ZHIPU_DIR/CLI_EXECUTION_RECORDS_FULL.md"
TMP_OUT="/tmp/zhipu_cmd_output.txt"

echo "# ZhipuAI CLI 全量执行记录文档" > "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "生成时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "## 修复说明" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "本次测试前已修复以下问题:" >> "$OUTPUT_FILE"
echo "- serve 命令导入路径错误 (../openai_proxy/server.js -> ./src/index.js)" >> "$OUTPUT_FILE"
echo "- serve 命令端口未传递 (设置 process.env.PORT)" >> "$OUTPUT_FILE"
echo "- handleLogin 乱码字符修复" >> "$OUTPUT_FILE"
echo "- message-sender stream 选项硬编码修复" >> "$OUTPUT_FILE"
echo "- CLI stream 选项解析逻辑修复" >> "$OUTPUT_FILE"
echo "- account 子命令未实现修复" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

run_cmd() {
    local cmd="$1"
    local name="$2"
    echo "" >> "$OUTPUT_FILE"
    echo "### $name" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "**命令:**" >> "$OUTPUT_FILE"
    echo '```bash' >> "$OUTPUT_FILE"
    echo "$cmd" >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"
    echo "**输出:**" >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
    cd "$ZHIPU_DIR"
    timeout 20 bash -c "$cmd" > "$TMP_OUT" 2>&1 || true
    cat "$TMP_OUT" >> "$OUTPUT_FILE"
    echo '```' >> "$OUTPUT_FILE"
}

echo "## 语法检查" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
run_cmd "node --check run-skill.js" "run-skill.js 语法检查"
run_cmd "node --check request/client.js" "client.js 语法检查"
run_cmd "node --check request/message-sender.js" "message-sender.js 语法检查"
run_cmd "node --check src/zhipu-client.js" "zhipu-client.js 语法检查"
run_cmd "node --check src/index.js" "index.js 语法检查"

echo "" >> "$OUTPUT_FILE"
echo "## 单元测试" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
run_cmd "npx vitest run 2>&1" "Vitest 单元测试"

echo "" >> "$OUTPUT_FILE"
echo "## CLI 命令执行记录" >> "$OUTPUT_FILE"

run_cmd "node run-skill.js help" "help 命令"
run_cmd "node run-skill.js --help" "--help 选项"
run_cmd "node run-skill.js validate" "validate 命令"
run_cmd "node run-skill.js models" "models 命令"
run_cmd "node run-skill.js account" "account 命令"
run_cmd "node run-skill.js account --list-accounts" "account --list-accounts 命令"
run_cmd "node run-skill.js account --stats" "account --stats 命令"
run_cmd "node run-skill.js account --validate-all" "account --validate-all 命令"
run_cmd "node run-skill.js history --limit 10" "history 命令"
run_cmd "node run-skill.js show conv-test-123" "show 命令"
run_cmd "node run-skill.js delete conv-test-123" "delete 命令"
run_cmd "node run-skill.js rename conv-test-123 \"测试标题\"" "rename 命令"
run_cmd "node run-skill.js clear" "clear 命令"

# 消息发送命令（需要有效 session 或 API Key）
run_cmd "node run-skill.js chat --message \"你好\" --model glm-4.7-flash" "chat 命令"
run_cmd "node run-skill.js continue --message \"继续测试\" --model glm-4.7-flash" "continue 命令"

# 批量发送（需要准备测试文件）
{
  echo "问题1: 你好" > /tmp/test_batch.txt
  echo "问题2: 谢谢" >> /tmp/test_batch.txt
}
run_cmd "node run-skill.js batch /tmp/test_batch.txt --model glm-4.7-flash" "batch 命令"

echo "" >> "$OUTPUT_FILE"
echo "## 测试完成" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "全部命令输出已记录到 $OUTPUT_FILE" >> "$OUTPUT_FILE"

echo "✅ 全量测试完成，结果保存在: $OUTPUT_FILE"
