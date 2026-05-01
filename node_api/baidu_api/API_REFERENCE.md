# Baidu ERNIE Bot API 参考文档

## BaiduClient 类

```javascript
import { BaiduClient } from './request/baidu-client.js';

const client = new BaiduClient({ model: 'EB45T' });
```

### sendMessage(options)

发送消息到文心一言

**参数:**
- `message`: string — 消息内容（必需）
- `model`: string — 模型名称（可选）
- `stream`: boolean — 是否流式（可选）

**返回:**
```javascript
{ content: string, model: string, messageId: string }
```

### getModels()

获取可用模型列表

```javascript
[
  { slug: 'EB45T', title: '文心一言 4.5' },
  { slug: 'EB35T', title: '文心一言 3.5' },
  { slug: 'ERNIE-X1', title: 'ERNIE X1' }
]
```

### getAccountInfo()

获取账户信息

## MessageSender 类

```javascript
import { MessageSender } from './request/message-sender.js';

const sender = new MessageSender({ model: 'EB45T' });
await sender.send("你好");
await sender.sendBatch(["Q1", "Q2"], { delay: 2000 });
```

## OpenAI 兼容 API

### POST /v1/chat/completions

```bash
curl http://localhost:8001/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-baidu" \
  -d '{"model":"EB45T","messages":[{"role":"user","content":"你好"}]}'
```

### GET /v1/models

```bash
curl http://localhost:8001/v1/models -H "Authorization: Bearer sk-baidu"
```
