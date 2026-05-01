# OpenAI 兼容 API 服务器

## 概述

将 Kimi session 转换为标准的 OpenAI API 接口，让任何支持 OpenAI API 的应用都可以使用。

## 特性

- 完全兼容 OpenAI API 格式
- 支持流式和非流式响应
- 支持多种模型
- 简单的 API Key 认证
- CORS 支持
- 健康检查端点

## 快速开始

### 1. 确保已登录

```bash
node run-skill.js --login
```

### 2. 启动服务器

```bash
node server/openai-compatible-server.js
```

服务器将在 `http://localhost:3000` 启动。

## API 端点

### POST /v1/chat/completions

发送聊天消息

**请求:**
```json
{
  "model": "moonshot-v1-8k",
  "messages": [
    {"role": "user", "content": "你好"}
  ],
  "stream": false
}
```

### GET /v1/models

获取可用模型列表

### GET /health

健康检查

## 使用方式

### cURL

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-kimi-proxy" \
  -d '{"model":"moonshot-v1-8k","messages":[{"role":"user","content":"你好"}]}'
```

### OpenAI SDK (Node.js)

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-kimi-proxy',
  baseURL: 'http://localhost:3000/v1'
});

const completion = await openai.chat.completions.create({
  model: 'moonshot-v1-8k',
  messages: [{ role: 'user', content: '你好' }]
});

console.log(completion.choices[0].message.content);
```

## 配置

```bash
# 端口（默认 3000）
PORT=3000

# API Key（默认 sk-kimi-proxy）
API_KEY=your-custom-api-key

# 多账号模式
USE_MULTI_ACCOUNT=false
```

## 限制

1. **速率限制**: 继承 Kimi 的速率限制
2. **模型支持**: 仅支持你的 Kimi 账户可用的模型
3. **并发**: 单个 session 不支持并发请求
