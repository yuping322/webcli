# Kimi API 参考文档

## KimiClient 类

### 初始化

```javascript
import { KimiClient } from './request/kimi-client.js';

const client = new KimiClient({
  model: 'moonshot-v1-8k' // 可选，默认 moonshot-v1-8k
});
```

## 消息相关

### sendMessage(options)

发送消息到 Kimi

**参数:**
```javascript
{
  message: string,              // 必需：消息内容
  model: string,                // 可选：模型名称
  conversationId: string,       // 可选：对话 ID，用于继续对话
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
  message: "你好，请介绍一下你自己",
  model: "moonshot-v1-8k"
});

console.log(response.content);
```

## 对话管理

### getConversations(options)

获取对话列表

**参数:**
```javascript
{
  offset: number,    // 可选：偏移量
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

### getConversation(conversationId)

获取特定对话的详细信息

**参数:**
- `conversationId` (string): 对话 ID

**返回:** Object - 对话详情

### deleteConversation(conversationId)

删除特定对话

**参数:**
- `conversationId` (string): 对话 ID

**返回:**
```javascript
{
  success: boolean,
  conversationId: string
}
```

### searchConversations(query, options)

搜索对话

**参数:**
- `query` (string): 搜索关键词
- `options` (object): 可选参数
  - `limit` (number): 结果数量限制

**返回:** Array - 匹配的对话列表

## 模型和账户

### getModels()

获取可用模型列表

**返回:**
```javascript
Array<{
  id: string,
  slug: string,
  title: string,
  name: string,
  description: string,
  max_tokens: number
}>
```

### getAccountInfo()

获取账户信息

**返回:** Object - 账户信息

## MessageSender 类

### 初始化

```javascript
import { MessageSender } from './request/message-sender.js';

const sender = new MessageSender({
  model: 'moonshot-v1-8k',
  saveHistory: true         // 可选，是否保存历史记录
});
```

### send(message, options)

发送单条消息

**参数:**
- `message` (string): 消息内容
- `options` (object): 可选参数

**返回:** 同 sendMessage

### sendBatch(messages, options)

批量发送消息

**参数:**
- `messages` (Array<string>): 消息列表
- `options` (object): 可选参数
  - `delay` (number): 消息间隔（毫秒），默认 2000

**返回:**
```javascript
Array<{
  success: boolean,
  message: string,
  response?: Object,
  error?: string
}>
```

## CLI 命令

### 登录
```bash
node run-skill.js --login
```

### 发送消息
```bash
# 单条消息
node run-skill.js --message "你好"

# 从文件
node run-skill.js --file prompt.txt

# 批量
node run-skill.js --batch questions.txt

# 指定模型
node run-skill.js --message "你好" --model moonshot-v1-32k
```

### 对话管理
```bash
# 列出对话
node run-skill.js --list
node run-skill.js --list-all

# 搜索
node run-skill.js --search "量子计算"

# 查看详情
node run-skill.js --show conv-abc123

# 删除
node run-skill.js --delete conv-abc123
```

### 其他
```bash
# 验证 session
node run-skill.js --validate

# 列出模型
node run-skill.js --models

# 账户信息
node run-skill.js --account
```

## 错误处理

所有 API 方法都可能抛出错误，建议使用 try-catch：

```javascript
try {
  const response = await client.sendMessage({
    message: "你好"
  });
  console.log(response.content);
} catch (error) {
  if (error.message.includes('Authentication failed')) {
    console.log('需要重新登录');
  } else {
    console.error('发生错误:', error.message);
  }
}
```

## 常见错误

| 错误 | 原因 | 解决方案 |
|------|------|---------|
| `Authentication failed` | Session 失效 | 运行 `--login` 重新登录 |
| `HTTP 401` | 未授权 | 检查 cookies 是否有效 |
| `HTTP 403` | 被禁止 | 可能需要重新登录 |
| `Request failed: 429` | 请求过多 | 增加请求间隔 |
