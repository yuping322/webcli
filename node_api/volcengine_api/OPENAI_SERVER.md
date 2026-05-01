# OpenAI 兼容服务器

## 概述

提供与 OpenAI API 兼容的 HTTP 接口，允许任何 OpenAI SDK 或工具直接使用火山引擎 ARK 模型。

## 启动服务器

```bash
node server/openai-compatible-server.js
```

默认监听 `http://localhost:8020`。

## 配置

| 环境变量 | 说明 | 默认值 |
|---------|------|--------|
| `PORT` | 服务器端口 | `8020` |
| `API_KEY` | API 密钥 | `sk-volcengine` |
| `USE_MULTI_ACCOUNT` | 多账号负载均衡 | `false` |

## API 端点

### POST /v1/chat/completions

OpenAI 兼容的聊天补全接口。

**请求体：**
```json
{
  "model": "doubao-seed-2-0-pro-260215",
  "messages": [
    {"role": "user", "content": "你好"}
  ],
  "stream": false
}
```

**响应（非流式）：**
```json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1712345678,
  "model": "doubao-seed-2-0-pro-260215",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "你好！有什么可以帮助你的吗？"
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

健康检查。

## 使用示例

### cURL

```bash
curl http://localhost:8020/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-volcengine" \
  -d '{"model":"doubao-seed-2-0-pro-260215","messages":[{"role":"user","content":"你好"}]}'
```

### OpenAI SDK (Node.js)

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-volcengine',
  baseURL: 'http://localhost:8020/v1'
});

async function main() {
  const response = await openai.chat.completions.create({
    model: 'doubao-seed-2-0-pro-260215',
    messages: [{ role: 'user', content: '你好' }]
  });
  console.log(response.choices[0].message.content);
}
main();
```

### Python

```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-volcengine",
    base_url="http://localhost:8020/v1"
)

response = client.chat.completions.create(
    model="doubao-seed-2-0-pro-260215",
    messages=[{"role": "user", "content": "你好"}]
)
print(response.choices[0].message.content)
```

### 流式输出

```javascript
const stream = await openai.chat.completions.create({
  model: 'doubao-seed-2-0-pro-260215',
  messages: [{ role: 'user', content: '写一首诗' }],
  stream: true
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || '');
}
```

## 集成

### LangChain

```javascript
import { ChatOpenAI } from '@langchain/openai';

const chat = new ChatOpenAI({
  apiKey: 'sk-volcengine',
  configuration: {
    baseURL: 'http://localhost:8020/v1'
  }
});

const response = await chat.invoke('你好');
```

### Open WebUI / ChatBox

配置自定义 OpenAI API 地址为 `http://localhost:8020/v1`，API Key 为 `sk-volcengine`。

## 部署

### PM2

```bash
pm2 start node server/openai-compatible-server.js --name volcengine-api
```

### Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY . .
EXPOSE 8020
CMD ["node", "server/openai-compatible-server.js"]
```
