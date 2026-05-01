# ZhipuAI API 使用指南

## 快速开始（5 分钟）

### 1. 安装

```bash
cd node_api/zhipu-api
npm install
```

### 2. 首次登录

```bash
node run-skill.js --login
```

浏览器会自动打开智谱AI登录页面，登录后 session 会自动保存。

或设置 API Key：
```bash
export ZHIPUAI_API_KEY=your-api-key-here
```

### 3. 发送第一条消息

```bash
node run-skill.js --message "你好，请介绍一下自己"
```

## 常用命令

### 消息发送

```bash
# 单条消息
node run-skill.js --message "解释一下量子计算"

# 从文件读取
node run-skill.js --file examples/example-prompt.txt

# 批量发送（每行一条）
node run-skill.js --batch examples/batch-questions.txt

# 指定模型
node run-skill.js --message "写一个快速排序" --model glm-5.1

# 启用思考过程
node run-skill.js --message "1+1等于几" --thinking

# 自定义参数
node run-skill.js --message "你好" --temperature 0.7 --max-tokens 2048
```

### 会话管理

```bash
# 验证会话
node run-skill.js --validate

# 列出可用模型
node run-skill.js --models

# 查看账户信息
node run-skill.js --account

# 强制重新登录
node run-skill.js --login --force
```

### 对话管理

```bash
# 列出对话
node run-skill.js --list

# 搜索对话
node run-skill.js --search "量子计算"

# 查看对话详情
node run-skill.js --show conv-abc123

# 删除对话
node run-skill.js --delete conv-abc123
```

## 多账号管理

### 添加账号

```bash
# 添加账号（自动生成 ID）
node run-skill.js --add-account

# 添加账号并指定名称
node run-skill.js --add-account "工作账号"
```

### 管理账号

```bash
# 查看所有账号
node run-skill.js --list-accounts

# 验证所有账号
node run-skill.js --validate-accounts

# 查看账号统计
node run-skill.js --account-stats

# 启用账号
node run-skill.js --enable-account account-xxx

# 禁用账号
node run-skill.js --disable-account account-xxx

# 删除账号
node run-skill.js --remove-account account-xxx
```

### 负载均衡

```bash
# 设置负载均衡策略
node run-skill.js --set-strategy round-robin    # 轮询（默认）
node run-skill.js --set-strategy weighted       # 加权轮询
node run-skill.js --set-strategy least-used     # 最少使用
node run-skill.js --set-strategy least-recent   # 最久未使用

# 设置账号权重（仅在 weighted 策略下有效）
node run-skill.js --set-weight account-xxx 2
```

## OpenAI 兼容服务器

### 启动服务器

```bash
# 单账号模式
node server/openai-compatible-server.js

# 多账号模式（推荐）
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js

# 自定义端口和 API Key
PORT=8080 API_KEY=my-secret-key node server/openai-compatible-server.js
```

### API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `http://localhost:8001/v1/chat/completions` | POST | 聊天补全 |
| `http://localhost:8001/v1/models` | GET | 获取模型列表 |
| `http://localhost:8001/health` | GET | 健康检查 |

### 使用 curl 测试

```bash
curl http://localhost:8001/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-zhipu" \
  -d '{
    "model": "glm-5.1",
    "messages": [{"role": "user", "content": "你好"}]
  }'
```

### 使用 OpenAI SDK

```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-zhipu",
  baseURL: "http://localhost:8001/v1"
});

// 非流式
const completion = await openai.chat.completions.create({
  model: "glm-5.1",
  messages: [{ role: "user", content: "你好" }]
});

console.log(completion.choices[0].message.content);

// 流式
const stream = await openai.chat.completions.create({
  model: "glm-5.1",
  messages: [{ role: "user", content: "你好" }],
  stream: true
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content || "");
}
```

### Python OpenAI SDK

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

## 编程使用

### ZhipuClient

```javascript
import { ZhipuClient } from './src/zhipu-client.js';

const client = new ZhipuClient();

// 发送消息
const response = await client.sendMessage({
  messages: [{ role: 'user', content: '你好' }],
  model: 'glm-5.1'
});

console.log(response.content);
console.log(`请求 ID: ${response.request_id}`);
```

### MessageSender

```javascript
import { sendMessage, sendBatchMessages } from './request/message-sender.js';

// 单条消息
await sendMessage("你好", { model: "glm-5.1" });

// 批量消息
const messages = ["问题1", "问题2", "问题3"];
await sendBatchMessages(messages, {
  model: "glm-5.1",
  delay: 2000
});
```

### MultiAccountManager

```javascript
import { MultiAccountManager } from './browser/multi-account-manager.js';

const manager = new MultiAccountManager();

// 获取下一个可用账号
const account = manager.getNextAccount();

// 查看统计
const stats = manager.getStats();
console.log(`总账号数: ${stats.total}`);
console.log(`有效账号: ${stats.active}`);
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `ZHIPUAI_API_KEY` | - | 智谱AI API Key |
| `PORT` | 8001 | 服务器端口 |
| `API_KEY` | sk-zhipu | API 访问密钥 |
| `DEFAULT_MODEL` | glm-5.1 | 默认模型 |
| `USE_MULTI_ACCOUNT` | false | 是否启用多账号 |
| `LOAD_BALANCE_STRATEGY` | round-robin | 负载均衡策略 |
| `HTTPS_PROXY` | - | HTTPS 代理 |
| `HTTP_PROXY` | - | HTTP 代理 |

## 数据文件

所有数据存储在 `data/` 目录：

```
data/
├── session.json                # 单账号 session
├── accounts/                   # 多账号数据
│   ├── session-account-xxx.json
│   └── ...
├── accounts-config.json        # 账号配置
└── history-YYYY-MM-DD.jsonl   # 历史记录
```

⚠️ **注意**: 不要将 `data/` 目录提交到 git，已在 `.gitignore` 中排除。

## 可用模型

| 模型 | 说明 | 适用场景 |
|------|------|----------|
| glm-5.1 | 最新旗舰 | 复杂推理、长文本 |
| glm-5 | 高智能基座 | 通用对话 |
| glm-5-turbo | 快速推理 | 实时应用 |
| glm-4.7 | 高智能 | 复杂任务 |
| glm-4.6 | 超强性能 | 性能优先 |
| glm-4.5-air | 高性价比 | 日常使用 |
| glm-4.5-airx | 极速版 | 低延迟要求 |
| glm-5v-turbo | 多模态 | 图文理解 |
| glm-4.6v | 视觉推理 | 图像分析 |
| glm-4.7-flash | 免费 | 测试/学习 |
| glm-4-flash-250414 | 免费 | 测试/学习 |
| glm-4v-flash | 免费多模态 | 图像+免费 |

## 常见问题

### API Key 无效

```bash
# 检查 API Key
echo $ZHIPUAI_API_KEY

# 重新设置
export ZHIPUAI_API_KEY=your-correct-key
```

### Session 失效

```bash
# 重新登录
node run-skill.js --login --force
```

### 服务器端口被占用

```bash
PORT=8002 node server/openai-compatible-server.js
```

### 代理配置

```bash
export HTTPS_PROXY=http://127.0.0.1:7890
node run-skill.js --message "你好"
```

## 安全建议

1. **保护 API Key**: 不要提交到版本控制
2. **保护 Session**: `data/session.json` 包含敏感信息，不要分享
3. **访问控制**: 服务器仅在本地或内网使用
4. **定期更新**: 定期重新登录以刷新 session

## 相关文档

- [README.md](./README.md) - 项目概述
- [QUICK_START_CN.md](./QUICK_START_CN.md) - 5 分钟快速上手
- [API_REFERENCE.md](./API_REFERENCE.md) - API 详细文档
- [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md) - 多账号管理详解
- [OPENAI_SERVER.md](./OPENAI_SERVER.md) - OpenAI 服务器详解

---

**最后更新**: 2026-05-01