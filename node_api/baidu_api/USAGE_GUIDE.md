# Baidu ERNIE Bot API 使用指南

## 安装

```bash
cd baidu_api
npm install
npx playwright install chromium
```

## 消息发送

```bash
# 单条消息
node run-skill.js --message "解释一下量子计算"

# 从文件读取
node run-skill.js --file examples/example-prompt.txt

# 批量发送
node run-skill.js --batch examples/batch-questions.txt

# 指定模型
node run-skill.js --message "写一段代码" --model ERNIE-X1
```

## 对话管理

```bash
node run-skill.js --list
node run-skill.js --delete conv-abc123
```

## Session 管理

```bash
node run-skill.js --validate
node run-skill.js --login --force
```

## 模型和账户

```bash
node run-skill.js --models
node run-skill.js --account
```

## 多账号管理

```bash
node run-skill.js --add-account "工作账号"
node run-skill.js --list-accounts
node run-skill.js --remove-account account-123
node run-skill.js --set-strategy weighted
node run-skill.js --validate-accounts
node run-skill.js --account-stats
```

## OpenAI 兼容服务器

```bash
# 启动（默认端口 8001）
node server/openai-compatible-server.js

# 指定端口
PORT=8001 node server/openai-compatible-server.js

# 多账号模式
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```
