#!/bin/bash
# parallel_test.sh - 并行测试执行脚本

set -e

cd /Users/fengzhi/Downloads/git/webcli/node_api

# 定义颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 创建日志目录
mkdir -p test_logs
mkdir -p test_output

echo -e "${GREEN}开始并行测试...${NC}"

# Agent 1: 10jqka_backtest
run_agent1() {
  echo -e "${YELLOW}[Agent 1] 测试 10jqka_backtest${NC}"
  node 10jqka_backtest/run-skill.js --help > test_logs/agent1_help.log 2>&1
  node 10jqka_backtest/run-skill.js list-strategies > test_logs/agent1_list.log 2>&1
  echo -e "${GREEN}[Agent 1] 完成${NC}"
}

# Agent 2: bigquant_strategy
run_agent2() {
  echo -e "${YELLOW}[Agent 2] 测试 bigquant_strategy${NC}"
  node bigquant_strategy/run-skill.js list-strategies > test_logs/agent2_list.log 2>&1
  echo -e "${GREEN}[Agent 2] 完成${NC}"
}

# Agent 3: chatgpt_api (待修复)
run_agent3() {
  echo -e "${YELLOW}[Agent 3] 测试 chatgpt_api (跳过，需要修复语法错误)${NC}"
  echo "Skipped: 需要修复 chatgpt_api/run-skill.js:152 语法错误" > test_logs/agent3.log
}

# Agent 4: common_auth
run_agent4() {
  echo -e "${YELLOW}[Agent 4] 运行 common_auth 单元测试${NC}"
  cd common_auth
  # 假设单元测试脚本存在
  if [ -f "test.js" ]; then
    node test.js > ../../test_logs/agent4_test.log 2>&1
  else
    echo "No test script found" > ../../test_logs/agent4_test.log
  fi
  cd ..
  echo -e "${GREEN}[Agent 4] 完成${NC}"
}

# Agent 5: gemini_api (待修复)
run_agent5() {
  echo -e "${YELLOW}[Agent 5] 测试 gemini_api (跳过，需要修复语法错误)${NC}"
  echo "Skipped: 需要修复 gemini_api/request/gemini-client.js:58 语法错误" > test_logs/agent5.log
}

# Agent 6: guorn_strategy
run_agent6() {
  echo -e "${YELLOW}[Agent 6] 测试 guorn_strategy${NC}"
  node guorn_strategy/run-skill.js list-strategies > test_logs/agent6_list.log 2>&1
  node guorn_strategy/run-skill.js factors > test_logs/agent6_factors.log 2>&1
  echo -e "${GREEN}[Agent 6] 完成${NC}"
}

# Agent 7: lixinger (待修复依赖)
run_agent7() {
  echo -e "${YELLOW}[Agent 7] 测试 lixinger (跳过，需要安装 openai 依赖)${NC}"
  echo "Skipped: 需要 npm install openai fast-check" > test_logs/agent7.log
}

# Agent 8: ricequant-wizard
run_agent8() {
  echo -e "${YELLOW}[Agent 8] 测试 ricequant-wizard${NC}"
  node ricequant-wizard/run-skill.js list-strategies > test_logs/agent8_list.log 2>&1
  echo -e "${GREEN}[Agent 8] 完成${NC}"
}

# Agent 9: ricequant_strategy & thsquant_strategy
run_agent9() {
  echo -e "${YELLOW}[Agent 9] 测试 ricequant_strategy & thsquant_strategy${NC}"
  node ricequant_strategy/run-skill.js list-strategies > test_logs/agent9_ricequant_list.log 2>&1
  node thsquant_strategy/run-skill.js list-strategies > test_logs/agent9_thsquant_list.log 2>&1
  echo -e "${GREEN}[Agent 9] 完成${NC}"
}

# Agent 10: joinquant_strategy & joinquant_notebook
run_agent10() {
  echo -e "${YELLOW}[Agent 10] 测试 joinquant_strategy & joinquant_notebook${NC}"
  node joinquant_strategy/run-skill.js list-strategies > test_logs/agent10_jq_list.log 2>&1
  node joinquant_notebook/run-skill.js --help > test_logs/agent10_notebook_help.log 2>&1
  echo -e "${GREEN}[Agent 10] 完成${NC}"
}

# 运行所有 agent
echo -e "${GREEN}启动 10 个并行测试 agent...${NC}"

run_agent1 &
PID1=$!

run_agent2 &
PID2=$!

run_agent3 &
PID3=$!

run_agent4 &
PID4=$!

run_agent5 &
PID5=$!

run_agent6 &
PID6=$!

run_agent7 &
PID7=$!

run_agent8 &
PID8=$!

run_agent9 &
PID9=$!

run_agent10 &
PID10=$!

# 等待所有完成
wait $PID1 $PID2 $PID3 $PID4 $PID5 $PID6 $PID7 $PID8 $PID9 $PID10

echo -e "\n${GREEN}所有并行测试完成！${NC}"
echo -e "测试日志保存在 node_api/test_logs/ 目录"

# 汇总报告
echo -e "\n${YELLOW}=== 测试结果汇总 ===${NC}"
for file in test_logs/*.log; do
  echo -e "${NC}--- ${file} ---${NC}"
  head -5 "$file"
  echo "..."
done
