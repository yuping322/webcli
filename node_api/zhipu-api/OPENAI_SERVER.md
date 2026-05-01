# OpenAI 兼容 API 服务器

## 概述

将智谱AI API 转换为标准的 OpenAI API 接口，让任何支持 OpenAI API 的应用都可以使用。

## 特性

- ✅ 完全兼容 OpenAI API 格式
- ✅ 支持流式和非流式响应
- ✅ 支持所有 GLM 模型
- ✅ 支持思考过程 (reasoning_content)
- ✅ 简单的 API Key 认证
- ✅ CORS 支持
- ✅ 健康检查端点
- ✅ 多账号负载均衡

## 快速开始

### 1. 确保已登录

```bash
node run-skill.js --login
```

或设置 API Key：
```bash
export ZHIPUAI_API_KEY=your-api-key-here
```

### 2. 启动服务器

```bash
# 单账号模式
node server/openai-compatible-server.js

# 多账号模式（负载均衡）
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js

# 自定义端口和 API Key
PORT=8001 API_KEY=my-secret-key node server/openai-compatible-server.js
```

服务器将在 `http://localhost:8001` 启动。

## API 端点

### POST /v1/chat/completions

发送聊天消息。支持所有 OpenAI chat.completions 参数。

**请求:**
```json
{
  "model": "glm-5.1",
  "messages": [{"role": "user", "content": "你好"}],
  "stream": false,
  "temperature": 1.0,
  "max_tokens": 1024,
  "thinking": null
}
```

**响应:**
```json
{
  "id": "chatcmpl-xxx",
  "object": "chat.completion",
  "created": 1234567890,
  "model": "glm-5.1",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "你好！我是智谱AI..."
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

获取可用模型列表。

### GET /health

健康检查。多账号模式下包含账号信息：

```json
{
  "status": "ok",
  "provider": "zhipu",
  "multiAccount": true,
  "accountCount": 3
}
```

## 使用方式

### cURL

```bash
# 非流式
curl http://localhost:8001/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-zhipu" \
  -d '{"model":"glm-5.1","messages":[{"role":"user","content":"你好"}]}'

# 流式
curl http://localhost:8001/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-zhipu" \
  -d '{"model":"glm-5.1","messages":[{"role":"user","content":"你好"}],"stream":true}'
```

### OpenAI SDK (Node.js)

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-zhipu',
  baseURL: 'http://localhost:8001/v1'
});

// 非流式
const completion = await openai.chat.completions.create({
  model: 'glm-5.1',
  messages: [{ role: 'user', content: '你好' }]
});

console.log(completion.choices[0].message.content);

// 流式
const stream = await openai.chat.completions.create({
  model: 'glm-5.1',
  messages: [{ role: 'user', content: '你好' }],
  stream: true
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || '');
}
```

### OpenAI SDK (Python)

```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-zhipu",
    base_url="http://localhost:8001/v1"
)

response = client.chat.completions.create(
    model="glm-5.1",
    messages=[{"role": "user", "content": "你好"}]
)

print(response.choices[0].message.content)
```

### LangChain

```javascript
import { ChatOpenAI } from "@langchain/openai";

const model = new ChatOpenAI({
  openAIApiKey: "sk-zhipu",
  configuration: { baseURL: "http://localhost:8001/v1" },
  modelName: "glm-5.1"
});

const response = await model.invoke("你好");
console.log(response.content);
```

## 多账号负载均衡

启用多账号模式后，服务器会在多个账号之间自动分配请求：

```bash
# 添加多个账号
node run-skill.js --add-account "账号1"
node run-skill.js --add-account "账号2"

# 设置负载均衡策略
node run-skill.js --set-strategy weighted

# 启动多账号服务器
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js
```

详细文档见 [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md)

## 配置

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | 8001 | 服务器端口 |
| `API_KEY` | sk-zhipu | API 访问密钥 |
| `ZHIPUAI_API_KEY` | - | 智谱AI API Key |
| `DEFAULT_MODEL` | glm-5.1 | 默认模型 |
| `USE_MULTI_ACCOUNT` | false | 是否启用多账号模式 |

## 集成示例

### ChatGPT-Next-Web

```
API Key: sk-zhipu
API 地址: http://localhost:8001
```

### AutoGPT

```env
OPENAI_API_KEY=sk-zhipu
OPENAI_API_BASE=http://localhost:8001/v1
```

## 支持的应用

- ✅ OpenAI SDK (官方)
- ✅ LangChain
- ✅ LlamaIndex
- ✅ AutoGPT
- ✅ ChatGPT-Next-Web
- ✅ ChatBox
- ✅ Bob (翻译工具)
- ✅ Continue (VS Code 插件)
- ✅ Cursor (AI 编辑器)

## 限制

1. **功能支持**: 不支持 function calling、embeddings
2. **并发**: 受限于智谱AI API 速率限制
3. **思考过程**: 支持 reasoning_content 字段

## 故障排查

### 401 Unauthorized

检查 API Key：
```bash
Authorization: Bearer sk-zhipu
```

### 端口被占用

```bash
PORT=8080 node server/openai-compatible-server.js
```

### 响应超时

```javascript
const openai = new OpenAI({
  apiKey: 'sk-zhipu',
  baseURL: 'http://localhost:8001/v1',
  timeout: 60000
});
```

## 部署

### PM2

```bash
pm2 start server/openai-compatible-server.js --name zhipu-proxy
pm2 save
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 8001
CMD ["node", "server/openai-compatible-server.js"]
```

### Nginx 反向代理

```nginx
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://localhost:8001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```