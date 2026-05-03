#!/bin/bash
# 全量 API 接口测试脚本 - 后台执行版本
# 用法: bash scripts/test-all-apis-fixed.sh &
# 进度查看: tail -f docs/API_FULL_TEST_RESULT_*.md

ROOT="/Users/yuping/Downloads/git/newwebcli/webcli-final"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DOC="$ROOT/docs/API_FULL_TEST_RESULT_${TIMESTAMP}.md"

mkdir -p "$ROOT/docs"

echo "# 全量 API 接口实机测试记录" > "$DOC"
echo "> 测试时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$DOC"
echo "> 状态: 🔄 运行中..." >> "$DOC"
echo "" >> "$DOC"

TMPDIR="$ROOT/scripts/.test_tmp"
mkdir -p "$TMPDIR"

# 运行单个测试并记录结果
# 参数: name dir cmd timeout_seconds
test_one() {
    local name="$1"
    local dir="$2"
    local cmd="$3"
    local max_wait="${4:-120}"
    local tmpfile="$TMPDIR/${name// /_}.txt"
    local start_time=$(date +%s)

    echo "" >> "$DOC"
    echo "## $name" >> "$DOC"
    echo "" >> "$DOC"
    echo "命令: \`$cmd\`" >> "$DOC"
    echo "" >> "$DOC"
    echo "目录: \`$dir\`" >> "$DOC"
    echo "" >> "$DOC"
    echo "**返回结果:**" >> "$DOC"
    echo "" >> "$DOC"
    echo "\`\`\`" >> "$DOC"

    # 在子 shell 中运行命令并限制输出
    (
        cd "$dir" || echo "[目录不存在: $dir]"
        eval "$cmd" 2>&1 | tail -100
    ) > "$tmpfile" &
    local pid=$!

    # 等待超时
    local waited=0
    while kill -0 $pid 2>/dev/null && [ $waited -lt $max_wait ]; do
        sleep 1
        waited=$((waited + 1))
    done

    # 如果还在运行则强制终止
    if kill -0 $pid 2>/dev/null; then
        kill -9 $pid 2>/dev/null
        wait $pid 2>/dev/null
        echo "[⏱️ 超时: ${max_wait}秒]" >> "$tmpfile"
    fi

    # 写入结果
    cat "$tmpfile" >> "$DOC"
    rm -f "$tmpfile"

    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    echo "" >> "$DOC"
    echo "\`\`\`" >> "$DOC"
    echo "" >> "$DOC"
    echo "耗时: ${duration}秒" >> "$DOC"
    echo "---" >> "$DOC"

    echo "✅ 完成: $name (${duration}s)"
}

# ========== AI 聊天类接口 (串行，避免浏览器冲突) ==========

echo "" >> "$DOC"
echo "## 一、AI 聊天类接口" >> "$DOC"
echo "" >> "$DOC"

echo "🔄 开始测试 AI 聊天接口..."

# ChatGLM (浏览器 + cookies)
test_one "ChatGLM" "$ROOT/node_api/chatglm" "node run-skill.js chat --message \"hello\"" 180

# Baidu (浏览器)
test_one "Baidu ERNIE" "$ROOT/node_api/baidu_api" "node run-skill.js chat --message \"hello\"" 180

# Zhipu (浏览器 + cookies)
test_one "Zhipu" "$ROOT/node_api/zhipu-api" "node run-skill.js chat --message \"hello\"" 180

# ChatGPT (浏览器)
test_one "ChatGPT" "$ROOT/node_api/chatgpt_api" "node run-skill.js chat --message \"hello\"" 180

# Doubao (API)
test_one "Doubao" "$ROOT/node_api/doubao_api" "node run-skill.js chat \"hello\"" 120

# Kimi (浏览器)
test_one "Kimi" "$ROOT/node_api/kimi_api" "node run-skill.js chat --message \"hello\"" 180

# DeepSeek (API)
test_one "DeepSeek" "$ROOT/node_api/deepseek-js-api" "node run-skill.js chat \"hello\"" 120

# Gemini (浏览器)
test_one "Gemini" "$ROOT/node_api/gemini_api" "node run-skill.js chat --message \"hello\"" 180

# Volcengine (浏览器 + cookies)
test_one "Volcengine" "$ROOT/node_api/volcengine_api" "node run-skill.js chat --message \"hello\"" 180

# ========== 数据接口 ==========

echo "" >> "$DOC"
echo "## 二、数据接口" >> "$DOC"
echo "" >> "$DOC"

# BigQuant Data
test_one "BigQuant Data" "$ROOT/data_source/bigquant" "node run-skill.js" 60

# JoinQuant Data
test_one "JoinQuant Data" "$ROOT/data_source/joinquant" "node run-skill.js" 60

# ========== 策略/回测接口 ==========

echo "" >> "$DOC"
echo "## 三、策略/回测接口" >> "$DOC"
echo "" >> "$DOC"

# BigQuant Strategy
test_one "BigQuant Strategy" "$ROOT/node_api/bigquant_strategy" "node run-skill.js" 60

# 10jqka Backtest
test_one "10jqka Backtest" "$ROOT/node_api/10jqka_backtest" "node run-skill.js" 60

# Guorn Strategy
test_one "Guorn Strategy" "$ROOT/node_api/guorn_strategy" "node run-skill.js" 60

# JoinQuant Notebook
test_one "JoinQuant Notebook" "$ROOT/node_api/joinquant_notebook" "node run-skill.js" 60

# JoinQuant Strategy
test_one "JoinQuant Strategy" "$ROOT/node_api/joinquant_strategy" "node run-skill.js" 60

# RiceQuant Strategy
test_one "RiceQuant Strategy" "$ROOT/node_api/ricequant_strategy" "node run-skill.js" 60

# RiceQuant Wizard
test_one "RiceQuant Wizard" "$ROOT/node_api/ricequant-wizard" "node run-skill.js" 60

# THSQuant Strategy
test_one "THSQuant Strategy" "$ROOT/node_api/thsquant_strategy" "node run-skill.js" 60

# Lixinger Screener
test_one "Lixinger Screener" "$ROOT/node_api/lixinger-screener" "node run-skill.js" 60

# ========== 完成 ==========
echo "" >> "$DOC"
echo "> 测试完成时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$DOC"
echo "> 结果文件: $DOC" >> "$DOC"
echo "✅ 全部测试完成！结果已保存到: $DOC"
