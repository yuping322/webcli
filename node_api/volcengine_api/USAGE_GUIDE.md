# 详细使用指南

## 目录

1. [安装与配置](#安装与配置)
2. [CLI 命令详解](#cli-命令详解)
3. [消息发送](#消息发送)
4. [对话管理](#对话管理)
5. [多账号管理](#多账号管理)
6. [OpenAI 兼容服务器](#openai-兼容服务器)
7. [编程使用](#编程使用)
8. [环境变量](#环境变量)
9. [模型列表](#模型列表)

## 安装与配置

### 前置要求

- Node.js >= 18
- npm（用于安装依赖）
- Playwright（用于浏览器自动化登录）

### 安装依赖

```bash
# 在项目根目录执行
npm install
```

### 配置环境变量

复制 `.env.example` 为 `.env` 并按需修改：

```bash
cp .env.example .env
```

### 目录结构

```
volcengine_api/
  run-skill.js               CLI 主入口
  paths.js                   路径常量
  request/                   请求层
    volcengine-client.js      Volcengine API 客户端
    message-sender.js         消息发送封装
    ensure-session.js         Session 管理
    proxy-fetch.js            代理 HTTP 客户端
  server/
    openai-compatible-server.js  OpenAI 兼容服务器
  examples/                  示例文件
    example-prompt.txt
    batch-questions.txt
  tests/                     单元测试
  data/                      数据目录（自动创建）
```

## CLI 命令详解

### 登录管理

```bash
# 首次登录（打开浏览器）
node run-skill.js --login

# 强制重新登录
node run-skill.js --force

# 验证 session 是否有效
node run-skill.js --validate

# 查看账户信息
node run-skill.js --account
```

### 消息发送

```bash
# 直接传入消息
node run-skill.js --message "你好"

# 从文件读取
node run-skill.js --file prompt.txt

# 批量发送（每行一条，支持 # 注释）
node run-skill.js --batch questions.txt

# 指定模型
node run-skill.js --message "你好" --model doubao-1-5-pro-256225
```

### 对话管理

```bash
# 列出最近的对话
node run-skill.js --list

# 查看对话详情
node run-skill.js --show <conversation-id>

# 删除对话
node run-skill.js --delete <conversation-id>
```

## 消息发送

### 单条消息

```bash
node run-skill.js --message "你的问题"
```

### 从文件读取

```bash
node run-skill.js --file prompt.txt
```

### 批量发送

批量文件格式（每行一条，`#` 开头的行为注释）：

```
# 这是注释
第一条问题
第二条问题
第三条问题
```

```bash
node run-skill.js --batch batch-questions.txt
```

## 对话管理

Volcengine ARK 平台支持对话记录管理：

```bash
# 列出最近的对话
node run-skill.js --list

# 查看对话详情（显示所有消息）
node run-skill.js --show <conversation-id>

# 删除对话
node run-skill.js --delete <conversation-id>
```

## 多账号管理

设置环境变量启用多账号负载均衡：

```bash
export USE_MULTI_ACCOUNT=true
```

添加和管理账号：

```bash
# 添加新账号
node run-skill.js --add-account

# 列出所有账号
node run-skill.js --list-accounts
```

## OpenAI 兼容服务器

启动服务器：

```bash
node server/openai-compatible-server.js
```

默认监听 `http://localhost:8020`。

### 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/v1/chat/completions` | POST | 聊天补全 |
| `/v1/models` | GET | 模型列表 |
| `/health` | GET | 健康检查 |

### 使用示例

```bash
curl http://localhost:8020/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-volcengine" \
  -d '{
    "model": "doubao-seed-2-0-pro-260215",
    "messages": [{"role": "user", "content": "你好"}]
  }'
```

### OpenAI SDK 集成

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-volcengine',
  baseURL: 'http://localhost:8020/v1'
});

const response = await openai.chat.completions.create({
  model: 'doubao-seed-2-0-pro-260215',
  messages: [{ role: 'user', content: '你好' }]
});
```

## 编程使用

```javascript
import { VolcengineClient } from './request/volcengine-client.js';
import { sendMessage, sendBatchMessages } from './request/message-sender.js';

// 使用客户端
const client = new VolcengineClient({ model: 'doubao-1-5-pro-256225' });
await client.ensureAuthenticated();
const response = await client.sendMessage({ message: '你好' });
console.log(response.content);

// 使用快捷函数
const result = await sendMessage('你好', { model: 'doubao-1-5-pro-256225' });
```

## 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `VOLCENGINE_USERNAME` | 火山引擎用户名 | - |
| `VOLCENGINE_PASSWORD` | 火山引擎密码 | - |
| `DEFAULT_MODEL` | 默认模型 | `doubao-seed-2-0-pro-260215` |
| `HTTPS_PROXY` | HTTPS 代理 | - |
| `HTTP_PROXY` | HTTP 代理 | - |
| `PORT` | 服务器端口 | `8020` |
| `API_KEY` | API 密钥 | `sk-volcengine` |
| `USE_MULTI_ACCOUNT` | 启用多账号负载均衡 | `false` |

## 模型列表

| 模型 ID | 名称 | 说明 |
|---------|------|------|
| `doubao-seed-2-0-pro-260215` | Doubao Seed 2.0 Pro | 最新旗舰模型 |
| `doubao-1-5-pro-256225` | Doubao 1.5 Pro | 高性能复杂任务 |
| `doubao-1-5-lite-32k-250115` | Doubao 1.5 Lite 32K | 轻量快速模型 |
