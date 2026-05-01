# OpenAI 兼容 API 服务器

## 概述

将百度文心一言转换为标准的 OpenAI API 接口。

## 启动

```bash
node server/openai-compatible-server.js
```

服务器将在 `http://localhost:8001` 启动。

## API 端点

### POST /v1/chat/completions

```json
{
  "model": "EB45T",
  "messages": [{"role": "user", "content": "你好"}],
  "stream": false
}
```

### GET /v1/models

### GET /health

## 环境变量

| 变量 | 说明 | 默认值 |
|---|---|---|
| PORT | 端口 | 8001 |
| API_KEY | API 密钥 | sk-baidu |
| USE_MULTI_ACCOUNT | 多账号 | false |

## OpenAI SDK 集成

```javascript
import OpenAI from 'openai';
const openai = new OpenAI({
  apiKey: 'sk-baidu',
  baseURL: 'http://localhost:8001/v1'
});
```
