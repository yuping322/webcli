# ZhipuAI API 参考文档

## ZhipuClient 类

### 初始化

```javascript
import { ZhipuClient } from './src/zhipu-client.js';

const client = new ZhipuClient({
  useBrowser: true,      // 是否使用浏览器模式（默认 true）
  headless: false,        // 是否无头模式（默认 false）
  sessionPath: null,      // 自定义 session 路径
});
```

### sendMessage(options)

发送消息到智谱AI

**参数:**
```javascript
{
  messages: Array,          // 必需：消息数组 [{ role, content }]
  model: string,            // 可选：模型名称，默认 glm-5.1
  stream: boolean,          // 可选：是否流式，默认 false
  temperature: number,      // 可选：温度 (0-2)，默认 1.0
  max_tokens: number,       // 可选：最大 tokens，默认 1024
  thinking: object|null     // 可选：思考过程配置
}
```

**返回:**
```javascript
{
  id: string,               // 响应 ID
  request_id: string,       // 请求 ID
  model: string,            // 使用的模型
  content: string,          // 响应内容
  reasoning_content: string,// 思考过程内容
  finish_reason: string,    // 结束原因
  usage: object,            // Token 使用统计
  raw: object               // 原始响应
}
```

**示例:**
```javascript
const response = await client.sendMessage({
  messages: [{ role: 'user', content: '你好' }],
  model: 'glm-5.1',
  temperature: 0.8
});

console.log(response.content);
```

### getModels()

获取可用模型列表

**返回:**
```javascript
Array<{
  slug: string,      // 模型标识
  title: string      // 模型名称
}>
```

**示例:**
```javascript
const models = await client.getModels();
models.forEach(model => {
  console.log(`${model.slug}: ${model.title}`);
});
```

### getAccountInfo()

获取账户信息

**返回:**
```javascript
{
  provider: string,    // 'zhipu'
  mode: string         // 'browser' | 'api'
}
```

### ensureAuthenticated()

确保客户端已认证

### close()

关闭浏览器连接

## MessageSender 类

### 初始化

```javascript
import { MessageSender } from './request/message-sender.js';

const sender = new MessageSender({
  model: 'glm-5.1',       // 可选，默认模型
  saveHistory: true        // 可选，是否保存历史
});
```

### send(message, options)

发送单条消息

**参数:**
- `message` (string): 消息内容
- `options` (object): `{ model, temperature, max_tokens, thinking }`

**返回:** 同 `sendMessage` 返回

**示例:**
```javascript
const response = await sender.send("你好");
console.log(response.content);
```

### sendBatch(messages, options)

批量发送消息

**参数:**
- `messages` (Array<string>): 消息列表
- `options` (object): `{ model, delay (ms), temperature, max_tokens }`

**返回:**
```javascript
Array<{
  success: boolean,
  message: string,
  response?: object,
  error?: string
}>
```

**示例:**
```javascript
const messages = ["问题1", "问题2", "问题3"];
const results = await sender.sendBatch(messages, { delay: 2000 });

results.forEach((result, i) => {
  if (result.success) {
    console.log(`✅ 消息 ${i + 1}: ${result.response.content}`);
  } else {
    console.log(`❌ 消息 ${i + 1}: ${result.error}`);
  }
});
```

## MultiAccountManager 类

### 初始化

```javascript
import { MultiAccountManager } from './browser/multi-account-manager.js';

const manager = new MultiAccountManager();
```

### addAccount(options)

添加新账号

**参数:**
```javascript
{
  name: string,    // 可选：账号名称
  id: string      // 可选：账号 ID
}
```

### getNextAccount()

根据策略获取下一个可用账号

**支持策略:**
- `round-robin` - 轮询
- `weighted` - 加权轮询
- `least-used` - 最少使用
- `least-recent` - 最久未使用

### listAccounts()

列出所有账号

### getStats()

获取账号统计信息

**返回:**
```javascript
{
  total: number,
  enabled: number,
  active: number,
  expired: number,
  totalRequests: number,
  strategy: string,
  accounts: Array
}
```

### setStrategy(strategy)

设置负载均衡策略

### removeAccount(accountId)

删除账号

### setAccountEnabled(accountId, enabled)

启用/禁用账号

### setAccountWeight(accountId, weight)

设置账号权重

## CLI 命令

### 消息发送
```bash
node run-skill.js --message "你好"
node run-skill.js --file prompt.txt
node run-skill.js --batch questions.txt
node run-skill.js --message "你好" --model glm-5.1 --temperature 0.7 --max-tokens 2048 --thinking
```

### 认证管理
```bash
node run-skill.js --login
node run-skill.js --login --force
node run-skill.js --validate
```

### 会话管理
```bash
node run-skill.js --models
node run-skill.js --account
node run-skill.js --list
node run-skill.js --search "keyword"
node run-skill.js --show conv-id
node run-skill.js --delete conv-id
```

### 多账号管理
```bash
node run-skill.js --add-account "name"
node run-skill.js --list-accounts
node run-skill.js --remove-account account-id
node run-skill.js --enable-account account-id
node run-skill.js --disable-account account-id
node run-skill.js --set-weight account-id 2
node run-skill.js --set-strategy weighted
node run-skill.js --validate-accounts
node run-skill.js --account-stats
```

## OpenAI 兼容 API

### POST /v1/chat/completions

**请求:**
```json
{
  "model": "glm-5.1",
  "messages": [{"role": "user", "content": "你好"}],
  "stream": false,
  "temperature": 1.0,
  "max_tokens": 1024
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

**响应:**
```json
{
  "object": "list",
  "data": [
    { "id": "glm-5.1", "object": "model", "created": ..., "owned_by": "zhipu" }
  ]
}
```

### GET /health

**响应（单账号）:**
```json
{ "status": "ok", "provider": "zhipu", "multiAccount": false, "accountCount": 1 }
```

**响应（多账号）:**
```json
{ "status": "ok", "provider": "zhipu", "multiAccount": true, "accountCount": 3 }
```

## 错误处理

```javascript
try {
  const response = await client.sendMessage({ messages });
  console.log(response.content);
} catch (error) {
  if (error.message.includes('API error')) {
    console.error('API 请求失败:', error.message);
  } else if (error.message.includes('Authentication')) {
    console.error('认证失败，请重新登录');
  } else {
    console.error('未知错误:', error.message);
  }
}
```

| 错误 | 原因 | 解决方案 |
|------|------|---------|
| `API error: 401` | API Key 无效 | 检查 ZHIPUAI_API_KEY |
| `API error: 429` | 请求过多 | 降低请求频率或使用多账号 |
| `API error: 5xx` | 服务端错误 | 稍后重试 |
| `Messages are required` | 消息为空 | 提供消息内容 |
| `Authentication failed` | Session 失效 | 运行 `--login` 重新登录 |
| `没有可用的账号` | 多账号时所有账号失效 | 添加或启用账号 |

## 最佳实践

1. **Session 管理**
   - 定期验证 session 有效性
   - Session 失效时自动刷新
   - 不要频繁刷新 session

2. **请求频率**
   - 批量请求时设置合理的延迟（建议 2-3 秒）
   - 避免短时间内大量请求
   - 遵守 API 速率限制

3. **错误处理**
   - 始终使用 try-catch
   - 对不同错误类型采取不同策略
   - 记录错误日志便于调试

4. **数据安全**
   - 不要提交 session.json 到版本控制
   - 定期清理历史记录
   - 使用环境变量存储敏感信息