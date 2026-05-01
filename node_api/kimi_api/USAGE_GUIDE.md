# Kimi API 使用指南

## 快速开始（5 分钟）

### 1. 安装

```bash
cd node_api/kimi_api
npm install
```

### 2. 首次登录

```bash
node run-skill.js --login
```

浏览器会自动打开 Kimi 登录页面，使用你的 Kimi 账号登录。脚本会等待 5 分钟让你完成登录。

### 3. 发送第一条消息

```bash
node run-skill.js --message "你好，Kimi！"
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
node run-skill.js --message "写一个快速排序" --model moonshot-v1-32k

# 继续已有对话
node run-skill.js --message "继续上面的话题" --conversation conv-abc123
```

### 对话管理

```bash
# 列出最近 10 个对话
node run-skill.js --list

# 列出所有对话
node run-skill.js --list-all

# 搜索对话
node run-skill.js --search "量子计算"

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

# 使用有头模式
node run-skill.js --login --headed
```

### 模型和账户

```bash
# 列出可用模型
node run-skill.js --models

# 查看账户信息
node run-skill.js --account
```

## 多账号管理

### 添加账号

```bash
# 添加第一个账号
node run-skill.js --add-account "主账号"

# 添加第二个账号
node run-skill.js --add-account "备用账号"
```

### 管理账号

```bash
# 查看所有账号
node run-skill.js --list-accounts

# 验证所有账号
node run-skill.js --validate-accounts

# 启用/禁用账号
node run-skill.js --enable-account account-xxx
node run-skill.js --disable-account account-xxx

# 删除账号
node run-skill.js --remove-account account-xxx
```

## OpenAI 兼容服务器

### 启动服务器

```bash
node server/openai-compatible-server.js
```

### 使用 curl 测试

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-kimi-proxy" \
  -d '{"model":"moonshot-v1-8k","messages":[{"role":"user","content":"你好"}]}'
```

### 使用 OpenAI SDK

```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-kimi-proxy",
  baseURL: "http://localhost:3000/v1"
});

const completion = await openai.chat.completions.create({
  model: "moonshot-v1-8k",
  messages: [{ role: "user", content: "你好" }]
});

console.log(completion.choices[0].message.content);
```

## 环境变量配置

创建 `.env` 文件：

```env
# 默认模型
DEFAULT_MODEL=moonshot-v1-8k

# Chrome Profile 路径（可选）
CHROME_PROFILE_PATH=/Users/username/Library/Application Support/Google/Chrome/Default

# 是否使用无头模式
HEADLESS=true

# OpenAI 服务器配置
PORT=3000
API_KEY=sk-kimi-proxy
USE_MULTI_ACCOUNT=false
```

## 可用模型

| 模型 | 说明 | 适用场景 |
|------|------|----------|
| moonshot-v1-8k | 8K 上下文 | 日常对话、短文本 |
| moonshot-v1-32k | 32K 上下文 | 中等长度文档 |
| moonshot-v1-128k | 128K 上下文 | 超长文档分析 |

## 编程方式使用

```javascript
import { KimiClient } from './request/kimi-client.js';

const client = new KimiClient();

const response = await client.sendMessage({
  message: "解释一下量子计算",
  model: "moonshot-v1-8k"
});

console.log(response.content);
console.log(response.conversationId);
```

## 注意事项

1. **Session 有效期**: Kimi session 通常有效期为 14-30 天
2. **请求频率**: 避免过于频繁的请求，建议间隔 1-2 秒
3. **数据安全**: 不要将 session 数据提交到 git

## 更多资源

- [README.md](./README.md) - 项目概述
- [API_REFERENCE.md](./API_REFERENCE.md) - API 详细文档
- [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md) - 多账号管理详解
- [OPENAI_SERVER.md](./OPENAI_SERVER.md) - OpenAI 服务器详解
