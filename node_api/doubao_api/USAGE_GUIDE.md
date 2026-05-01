# Doubao API 使用指南

## 快速开始（5 分钟）

### 1. 安装

```bash
cd doubao_api
npm install
```

### 2. 首次登录

```bash
node run-skill.js --login
```

浏览器会自动打开 Doubao 登录页面，使用你的账号登录。

### 3. 发送第一条消息

```bash
node run-skill.js --message "你好，Doubao！"
```

## 常用命令

### 消息发送

```bash
# 单条消息
node run-skill.js --message "解释一下量子计算"

# 从文件读取
node run-skill.js --file examples/example-prompt.txt

# 批量发送（每行一条）
node run-skill.js --batch examples/batch-questions.txt

# 指定模型
node run-skill.js --message "写一段代码" --model doubao-pro

# 继续已有对话
node run-skill.js --message "继续上面的话题" --conversation conv-abc123
```

### 对话管理

```bash
# 列出最近 10 个对话
node run-skill.js --list

# 列出所有对话
node run-skill.js --list-all

# 查看对话详情
node run-skill.js --show conv-abc123

# 删除对话
node run-skill.js --delete conv-abc123
```

### Session 管理

```bash
# 验证 session 是否有效
node run-skill.js --validate

# 强制重新登录
node run-skill.js --login --force

# 使用有头模式（显示浏览器窗口）
node run-skill.js --login --headed
```

### 模型和账户

```bash
# 列出可用模型
node run-skill.js --models

# 查看账户信息
node run-skill.js --account
```

### 多账号管理

```bash
# 添加新账号
node run-skill.js --add-account "工作账号"

# 列出所有账号
node run-skill.js --list-accounts

# 删除账号
node run-skill.js --remove-account account-123

# 启用/禁用账号
node run-skill.js --enable-account account-123
node run-skill.js --disable-account account-123

# 设置账号权重
node run-skill.js --set-weight account-123 3

# 设置负载均衡策略
node run-skill.js --set-strategy weighted

# 验证所有账号
node run-skill.js --validate-accounts

# 查看账号统计
node run-skill.js --account-stats
```

### OpenAI 兼容服务器

```bash
# 启动服务器（默认端口 8010）
node server/openai-compatible-server.js

# 指定端口
PORT=8010 node server/openai-compatible-server.js

# 多账号模式
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```
