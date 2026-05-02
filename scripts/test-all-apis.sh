#!/bin/bash
set -e
ROOT="/Users/yuping/Downloads/git/newwebcli/webcli-final"
DOC="$ROOT/docs/完整接口全量测试记录_$(date +%Y%m%d_%H%M%S).md"

mkdir -p "$ROOT/docs"

cat > "$DOC" << 'EOF'
# 接口全量测试记录

> 测试时间: EOF

date >> "$DOC"
echo "" >> "$DOC"

# 函数：运行并记录 (带 120 秒超时)
run_test() {
    local name="$1"
    local cmd="$2"
    local dir="$3"
    local tmpout="$ROOT/scripts/.tmp_${name// /_}.txt"
    echo "## $name" >> "$DOC"
    echo "" >> "$DOC"
    echo '```bash' >> "$DOC"
    echo "cd $dir && $cmd" >> "$DOC"
    echo '```' >> "$DOC"
    echo "" >> "$DOC"
    echo '**返回结果:**' >> "$DOC"
    echo "" >> "$DOC"
    echo '```' >> "$DOC"
    
    # 后台运行 + 超时控制
    cd "$dir" && eval "$cmd" > "$tmpout" 2>&1 &
    local pid=$!
    local count=0
    while kill -0 $pid 2>/dev/null && [ $count -lt 120 ]; do
        sleep 1
        count=$((count + 1))
    done
    if kill -0 $pid 2>/dev/null; then
        kill $pid 2>/dev/null
        wait $pid 2>/dev/null
        echo "[⏱️ 超时: 120秒]" >> "$DOC"
    fi
    
    # 最多取最后 80 行避免文档过长
    tail -80 "$tmpout" >> "$DOC" 2>/dev/null || echo "[无输出]" >> "$DOC"
    rm -f "$tmpout"
    
    echo '```' >> "$DOC"
    echo "" >> "$DOC"
    echo "---" >> "$DOC"
    echo "" >> "$DOC"
}

# AI 聊天类接口
echo "# AI 聊天接口" >> "$DOC"
echo "" >> "$DOC"

run_test "Baidu API (文心一言)" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/baidu_api"
run_test "ChatGLM API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/chatglm"
run_test "Zhipu API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/zhipu-api"
run_test "Kimi API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/kimi_api"
run_test "DeepSeek API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/deepseek-js-api"
run_test "Doubao API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/doubao_api"
run_test "ChatGPT API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/chatgpt_api"
run_test "Gemini API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/gemini_api"
run_test "Volcengine API" "node run-skill.js chat --message 'hello'" "$ROOT/node_api/volcengine_api"

# 数据接口
echo "# 数据接口" >> "$DOC"
echo "" >> "$DOC"

run_test "BigQuant Data" "node run-skill.js" "$ROOT/data_source/bigquant"
run_test "JoinQuant Data" "node run-skill.js" "$ROOT/data_source/joinquant"

# 策略/回测接口
echo "# 策略/回测接口" >> "$DOC"
echo "" >> "$DOC"

run_test "BigQuant Strategy" "node run-skill.js" "$ROOT/node_api/bigquant_strategy"
run_test "10jqka Backtest" "node run-skill.js" "$ROOT/node_api/10jqka_backtest"
run_test "Guorn Strategy" "node run-skill.js" "$ROOT/node_api/guorn_strategy"
run_test "JoinQuant Strategy" "node run-skill.js" "$ROOT/node_api/joinquant_strategy"
run_test "RiceQuant Strategy" "node run-skill.js" "$ROOT/node_api/ricequant_strategy"
run_test "THSQuant Strategy" "node run-skill.js" "$ROOT/node_api/thsquant_strategy"
run_test "Lixinger Screener" "node run-skill.js" "$ROOT/node_api/lixinger-screener"
run_test "RiceQuant Wizard" "node run-skill.js" "$ROOT/node_api/ricequant-wizard"

echo ""
echo "✅ 测试完成，结果已保存到: $DOC"
