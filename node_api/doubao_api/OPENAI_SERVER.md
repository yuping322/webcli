# OpenAI 兼容 API 服务器

## 概述

将 Doubao session 转换为标准的 OpenAI API 接口，让任何支持 OpenAI API 的应用都可以使用。

## 特性

- ✅ 完全兼容 OpenAI API 格式
- ✅ 支持流式和非流式响应
- ✅ 支持多种模型
- ✅ 简单的 API Key 认证
- ✅ CORS 支持
- ✅ 健康检查端点

## 快速开始

### 1. 确保已登录

```bash
node run-skill.js --login
```

### 2. 启动服务器

```bash
node server/openai-compatible-server.js
```

服务器将在 `http://localhost:8010` 启动。

### 3. 测试服务器

```bash
curl http://localhost:8010/health
```

## API 端点

### POST /v1/chat/completions

发送聊天消息

**请求:**
```json
{
  "model": "doubao-default",
  "messages": [
    {"role": "user", "content": "你好"}
  ],
  "stream": false
}
```

**响应:**
```json
{
  "id": "chatcmpl-xxx",
  "object": "chat.completion",
  "created": 1234567890,
  "model": "doubao-default",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "你好！我是 Doubao..."
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 20,
    "total_tokens": 30
  }
}
```

### GET /v1/models

获取可用模型列表

### GET /health

健康检查

## 环境变量

| 变量 | 说明 | 默认值 |
|---|---|---|
| PORT | 服务器端口 | 8010 |
| API_KEY | API 密钥 | sk-doubao |
| USE_MULTI_ACCOUNT | 是否使用多账号 | false |

## OpenAI SDK 集成

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-doubao',
  baseURL: 'http://localhost:8010/v1'
});

const response = await openai.chat.completions.create({
  model: 'doubao-default',
  messages: [{ role: 'user', content: '你好' }]
});

console.log(response.choices[0].message.content);
```
