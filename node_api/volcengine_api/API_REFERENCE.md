# API 参考

## VolcengineClient

### 构造函数

```javascript
const client = new VolcengineClient(options);
```

**options:**
| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `sessionId` | string | `null` | 会话 ID |
| `model` | string | `process.env.DEFAULT_MODEL \|\| 'doubao-seed-2-0-pro-260215'` | 默认模型 |

### 方法

#### `ensureAuthenticated()`

确保已登录。自动加载或刷新 session。

```javascript
await client.ensureAuthenticated();
```

#### `sendMessage(options)`

发送消息到 Volcengine ARK。

```javascript
const response = await client.sendMessage({
  message: '你好',
  model: 'doubao-seed-2-0-pro-260215',
  stream: false,
  conversationId: null
});
```

**options:**
| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `message` | string | (必填) | 消息内容 |
| `model` | string | `client.model` | 模型 ID |
| `stream` | boolean | `false` | 是否流式输出 |
| `conversationId` | string | `null` | 对话 ID |

**返回:**
```javascript
{
  content: 'response text',
  messageId: 'msg-123',
  model: 'doubao-seed-2-0-pro-260215',
  conversationId: 'session-xxx'
}
```

#### `getConversations(options)`

获取对话列表。

```javascript
const result = await client.getConversations({ offset: 0, limit: 20 });
```

**返回:**
```javascript
{
  items: [{ id, title, create_time, ... }],
  total: 50,
  limit: 20,
  offset: 0
}
```

#### `getConversation(conversationId)`

获取特定对话详情。

```javascript
const conv = await client.getConversation('session-xxx');
```

#### `deleteConversation(conversationId)`

删除对话。

```javascript
await client.deleteConversation('session-xxx');
```

#### `getModels()`

获取可用模型列表。

```javascript
const models = await client.getModels();
// [{ slug, title, description, max_tokens }]
```

#### `getAccountInfo()`

获取账户信息。

```javascript
const info = await client.getAccountInfo();
// { user: 'xxx', cookieCount: 5 }
```

#### `generateId()`

生成 UUID v4。

```javascript
const id = client.generateId();
```

## MessageSender

### 构造函数

```javascript
const sender = new MessageSender(options);
```

**options:**
| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `saveHistory` | boolean | `true` | 是否保存历史记录 |
| 其他 | - | - | 透传给 `VolcengineClient` |

### 方法

#### `send(message, options)`

发送单条消息并格式化输出。

```javascript
const response = await sender.send('你好', { model: 'doubao-seed-2-0-pro-260215' });
```

#### `sendBatch(messages, options)`

批量发送消息。

```javascript
const results = await sender.sendBatch(['q1', 'q2'], { delay: 2000 });
```

#### `saveToHistory(record)`

保存记录到 JSONL 历史文件。

```javascript
sender.saveToHistory({
  timestamp: new Date().toISOString(),
  message: '你好',
  response: '你好！',
  model: 'doubao-seed-2-0-pro-260215',
  duration: 3200
});
```

### 快捷函数

```javascript
import { sendMessage, sendBatchMessages } from './request/message-sender.js';

await sendMessage('你好');
await sendBatchMessages(['q1', 'q2']);
```

## ensure-session

```javascript
import { ensureVolcengineSession, loadVolcengineSession } from './request/ensure-session.js';

// 确保 session 有效（如失效则自动登录）
const auth = await ensureVolcengineSession({ forceRefresh: false });

// 仅加载已有 session
const auth = loadVolcengineSession();
```

## proxy-fetch

```javascript
import { createProxyFetch, proxyFetch } from './request/proxy-fetch.js';

const fetch = createProxyFetch();
const response = await fetch('https://api.example.com', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ key: 'value' })
});
```
