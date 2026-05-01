# Doubao API 参考文档

## DoubaoClient 类

### 初始化

```javascript
import { DoubaoClient } from './request/doubao-client.js';

const client = new DoubaoClient({
  model: 'doubao-default' // 可选，默认 doubao-default
});
```

## 消息相关

### sendMessage(options)

发送消息到 Doubao

**参数:**
```javascript
{
  message: string,              // 必需：消息内容
  model: string,                // 可选：模型名称
  conversationId: string,       // 可选：对话 ID
  stream: boolean               // 可选：是否流式响应
}
```

**返回:**
```javascript
{
  conversationId: string,       // 对话 ID
  messageId: string,            // 消息 ID
  content: string,              // 响应内容
  model: string                 // 使用的模型
}
```

**示例:**
```javascript
const response = await client.sendMessage({
  message: "你好，请介绍一下你自己"
});

console.log(response.content);
```

## 对话管理

### getConversations(options)

获取对话列表

**参数:**
```javascript
{
  offset: number,    // 可选：偏移量，默认 0
  limit: number      // 可选：数量限制，默认 20
}
```

**返回:**
```javascript
{
  items: Array,      // 对话列表
  total: number,     // 总数
  limit: number,     // 限制数
  offset: number     // 偏移量
}
```

### deleteConversation(id)

删除对话

**参数:**
- `id`: string — 对话 ID

**返回:**
```javascript
{
  success: boolean,
  conversationId: string
}
```

## 模型

### getModels()

获取可用模型列表

**返回:**
```javascript
[
  { slug: 'doubao-default', title: 'Doubao Default' },
  { slug: 'doubao-pro', title: 'Doubao Pro' }
]
```

## 账户

### getAccountInfo()

获取账户信息

**返回:**
```javascript
{
  user: string,
  cookies: number
}
```

## MessageSender 类

### 初始化

```javascript
import { MessageSender } from './request/message-sender.js';

const sender = new MessageSender({
  model: 'doubao-default',
  saveHistory: true    // 可选：是否保存历史记录
});
```

### send(message, options)

发送消息并显示结果

### sendBatch(messages, options)

批量发送消息

**参数:**
- `messages`: string[] — 消息数组
- `options.delay`: number — 消息间隔（毫秒）

**返回:**
```javascript
[
  { success: true, message: string, response: object },
  { success: false, message: string, error: string }
]
```

## OpenAI 兼容 API

### POST /v1/chat/completions

```bash
curl http://localhost:8010/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-doubao" \
  -d '{"model":"doubao-default","messages":[{"role":"user","content":"你好"}]}'
```

### GET /v1/models

```bash
curl http://localhost:8010/v1/models \
  -H "Authorization: Bearer sk-doubao"
```
