#!/bin/bash
# ChatGLM CLI 全量测试脚本
# 运行所有命令并记录结果到 FULL_TEST_RESULTS.md

RESULTS_FILE="FULL_TEST_RESULTS.md"
PROJECT_DIR="/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/chatglm"

cd "$PROJECT_DIR" || exit 1

echo "# ChatGLM CLI 全量测试结果" > "$RESULTS_FILE"
echo "" >> "$RESULTS_FILE"
echo "生成时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$RESULTS_FILE"
echo "" >> "$RESULTS_FILE"

run_cmd() {
    local cmd="$1"
    local desc="$2"
    echo "" >> "$RESULTS_FILE"
    echo "## $desc" >> "$RESULTS_FILE"
    echo "" >> "$RESULTS_FILE"
    echo '```bash' >> "$RESULTS_FILE"
    echo "$cmd" >> "$RESULTS_FILE"
    echo '```' >> "$RESULTS_FILE"
    echo "" >> "$RESULTS_FILE"
    echo '```' >> "$RESULTS_FILE"
    eval "$cmd" >> "$RESULTS_FILE" 2>&1
    echo "EXIT_CODE=$?" >> "$RESULTS_FILE"
    echo '```' >> "$RESULTS_FILE"
}

echo "开始全量测试..."

# 1. 基础命令（无需登录）
run_cmd "node run-skill.js --help" "帮助命令"
run_cmd "node run-skill.js --version" "版本命令"
run_cmd "node run-skill.js history --limit 3" "历史命令"
run_cmd "node run-skill.js clear" "清空历史"
run_cmd "node run-skill.js show nonexistent-id" "查看不存在的对话"
run_cmd "node run-skill.js delete nonexistent-id" "删除不存在的对话"
run_cmd "node run-skill.js rename nonexistent-id test-title" "重命名不存在的对话"

# 2. 需要登录的命令
run_cmd "node run-skill.js models" "列出模型"
run_cmd "node run-skill.js account" "账户信息"
run_cmd "node run-skill.js account list" "账号列表"
run_cmd "node run-skill.js account add test-account" "添加账号"
run_cmd "node run-skill.js account set-strategy round-robin" "设置策略"
run_cmd "node run-skill.js chat --message '你好，这是一个全量测试' --model glm-4-flash" "发送消息"
run_cmd "node run-skill.js continue --message '继续'" "继续对话"

# 3. 批量测试（需要 test-batch.txt）
if [ ! -f "test-batch.txt" ]; then
    echo "测试1" > test-batch.txt
    echo "测试2" >> test-batch.txt
fi
run_cmd "node run-skill.js batch test-batch.txt --model glm-4-flash" "批量发送"

# 4. 错误场景
run_cmd "node run-skill.js invalid-command" "无效命令"

echo "" >> "$RESULTS_FILE"
echo "---" >> "$RESULTS_FILE"
echo "测试完成。" >> "$RESULTS_FILE"

echo "测试完成，结果已保存到 $RESULTS_FILE"
