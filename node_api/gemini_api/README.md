# Google Gemini API Skill

通过程序化方式向 Google Gemini 提交问题，无需手动在网页上操作。支持 Google 账号登录，自动管理 session cookies。

## 功能概述

- 支持 Google 账号登录（弹出浏览器窗口）
- 自动保存和管理 session cookies
- 自动检测 cookie 失效并提示重新登录
- 支持发送消息到 Gemini
- 支持指定模型（gemini-pro, gemini-pro-vision 等）
- 获取对话历史和响应
- 搜索和管理对话
- 获取可用模型列表
- 查看账户信息
- 多账号管理和负载均衡
- OpenAI 兼容 API 服务器

## 目录结构

```
gemini_api/
├── run-skill.js              # CLI 主入口
├── package.json              # 项目配置
├── paths.js                  # 路径配置
├── load-env.js               # 环境变量加载
├── browser/
│   ├── capture-session.js    # 浏览器登录和 session 捕获
│   ├── session-manager.js    # Session 管理
│   └── multi-account-manager.js  # 多账号管理
├── request/
│   ├── gemini-client.js      # Gemini API 客户端
│   ├── message-sender.js     # 消息发送器
│   └── ensure-session.js     # Session 确保
├── server/
│   ├── openai-compatible-server.js  # OpenAI 兼容服务器
│   └── test-openai-client.js        # 服务器测试客户端
├── data/                     # Session 和数据存储目录
├── tests/                    # 测试文件
└── examples/                 # 示例文件
```

## 安装

```bash
cd /Users/fengzhi/Downloads/git/webcli/node_api/gemini_api
npm install
```

## 快速开始

### 1. 登录 Google 账号

```bash
# 弹出浏览器窗口完成登录（默认无头模式）
node run-skill.js --login

# 显示浏览器窗口
node run-skill.js --login --headed

# 强制重新登录（即使 session 有效）
node run-skill.js --login --force

# 使用现有 Chrome profile
node run-skill.js --login --use-profile "/Users/username/Library/Application Support/Google/Chrome/Default"
```

登录成功后，session 数据会保存到 `data/session.json`，下次使用时无需重新登录。

### 2. 发送消息

```bash
# 发送单条消息
node run-skill.js --message "解释一下量子计算"

# 指定模型（gemini-pro 或 gemini-pro-vision）
node run-skill.js --message "分析这张图片" --model "gemini-pro-vision"

# 从文件读取消息
node run-skill.js --file prompt.txt

# 批量发送消息（每行一条，# 开头的行被忽略）
node run-skill.js --batch questions.txt

# 继续已有对话
node run-skill.js --message "继续之前的话题" --conversation conv-abc123
```

### 3. 验证 Session

```bash
node run-skill.js --validate
```

## CLI 命令参考

### 认证命令

| 命令 | 说明 |
|------|------|
| `node run-skill.js --login` | 打开浏览器进行 Google 登录 |
| `node run-skill.js --force` | 强制重新登录（即使 session 有效） |
| `node run-skill.js --headed` | 使用有头模式（显示浏览器窗口） |
| `node run-skill.js --use-profile <path>` | 使用现有的 Chrome profile |

### 消息命令

| 命令 | 说明 |
|------|------|
| `node run-skill.js --message <text>` | 发送单条消息 |
| `node run-skill.js --file <path>` | 从文件读取消息内容 |
| `node run-skill.js --batch <path>` | 批量发送消息（每行一条） |
| `node run-skill.js --model <name>` | 指定模型 (gemini-pro, gemini-pro-vision) |
| `node run-skill.js --conversation <id>` | 继续已有对话 |

### Session 验证

| 命令 | 说明 |
|------|------|
| `node run-skill.js --validate` | 验证 session 是否有效 |

### 对话管理

| 命令 | 说明 |
|------|------|
| `node run-skill.js --list` | 列出最近的对话（最多 10 个） |
| `node run-skill.js --list-all` | 列出所有对话（分页，最多 100 个） |
| `node run-skill.js --search <query>` | 搜索对话 |
| `node run-skill.js --show <id>` | 显示特定对话的详细内容 |
| `node run-skill.js --delete <id>` | 删除特定对话 |

### 模型和账户

| 命令 | 说明 |
|------|------|
| `node run-skill.js --models` | 列出可用模型 |
| `node run-skill.js --account` | 显示账户信息 |

### 多账号管理

| 命令 | 说明 |
|------|------|
| `node run-skill.js --add-account [name]` | 添加新账号 |
| `node run-skill.js --list-accounts` | 列出所有账号 |
| `node run-skill.js --remove-account <id>` | 删除账号 |
| `node run-skill.js --enable-account <id>` | 启用账号 |
| `node run-skill.js --disable-account <id>` | 禁用账号 |
| `node run-skill.js --set-weight <id> <weight>` | 设置账号权重（需单独传权重值） |
| `node run-skill.js --set-strategy <strategy>` | 设置负载均衡策略 |
| `node run-skill.js --validate-accounts` | 验证所有账号 |
| `node run-skill.js --account-stats` | 显示账号统计 |

### 帮助

| 命令 | 说明 |
|------|------|
| `node run-skill.js --help` | 显示帮助信息 |

## NPM 脚本

| 脚本 | 说明 |
|------|------|
| `npm run login` | 执行登录 (`node run-skill.js --login`) |
| `npm run test` | 测试发送消息 (`node run-skill.js --message 'Hello, Gemini!'`) |
| `npm run test:unit` | 运行单元测试 (`node --test tests/*.test.js`) |
| `npm run server` | 启动 OpenAI 兼容服务器 |
| `npm run test-server` | 测试 OpenAI 服务器 |

## 可用模型

| 模型 | 说明 | 最大 Tokens |
|------|------|-------------|
| `gemini-pro` | 最强大的文本模型 | 32000 |
| `gemini-pro-vision` | 支持图像和文本的多模态模型 | 16000 |

## 负载均衡策略

| 策略 | 说明 |
|------|------|
| `round-robin` | 轮询（默认） |
| `weighted` | 加权轮询 |
| `least-used` | 最少使用 |
| `least-recent` | 最久未使用 |

## 多账号管理

### 添加多个账号

```bash
# 添加账号（自动生成 ID）
node run-skill.js --add-account

# 添加账号并指定名称
node run-skill.js --add-account "工作账号"

# 查看账号列表
node run-skill.js --list-accounts

# 设置负载均衡策略
node run-skill.js --set-strategy weighted

# 设置账号权重（权重值作为下一个参数）
node run-skill.js --set-weight account-xxx 2

# 验证所有账号
node run-skill.js --validate-accounts

# 查看账号统计
node run-skill.js --account-stats
```

## OpenAI 兼容服务器

本工具提供了一个 OpenAI 兼容的 API 服务器，可以让任何支持 OpenAI API 的应用使用你的 Gemini session。

### 启动服务器

```bash
# 单账号模式
npm run server
# 或
node server/openai-compatible-server.js

# 多账号模式（负载均衡）
USE_MULTI_ACCOUNT=true npm run server
```

### 服务器端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `http://localhost:3000/v1/chat/completions` | POST | 聊天补全 |
| `http://localhost:3000/v1/models` | GET | 获取模型列表 |
| `http://localhost:3000/health` | GET | 健康检查 |

### 使用示例

#### cURL

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-gemini-proxy" \
  -d '{"model":"gemini-pro","messages":[{"role":"user","content":"你好"}]}'
```

#### OpenAI SDK

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-gemini-proxy',
  baseURL: 'http://localhost:3000/v1'
});

const completion = await openai.chat.completions.create({
  model: 'gemini-pro',
  messages: [{ role: 'user', content: '你好' }]
});

console.log(completion.choices[0].message.content);
```

#### 流式响应

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-gemini-proxy" \
  -d '{"model":"gemini-pro","messages":[{"role":"user","content":"解释量子计算"}],"stream":true}'
```

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | 3000 | 服务器端口 |
| `API_KEY` | sk-gemini-proxy | API 密钥 |
| `USE_MULTI_ACCOUNT` | false | 是否使用多账号模式 |

## 编程方式使用

### GeminiClient

```javascript
import { GeminiClient } from './request/gemini-client.js';

const client = new GeminiClient();

// 发送消息
const response = await client.sendMessage({
  message: "解释一下量子计算",
  model: "gemini-pro",
  conversationId: null  // 可选，继续已有对话
});

console.log(response.content);
console.log(`对话 ID: ${response.conversationId}`);
```

### MessageSender

```javascript
import { MessageSender, sendMessage, sendBatchMessages } from './request/message-sender.js';

const sender = new MessageSender({
  model: 'gemini-pro',
  saveHistory: true
});

// 发送单条消息
const response = await sender.send("你好 Gemini");

// 批量发送消息
const messages = [
  "什么是 RESTful API？",
  "解释 Promise 和 async/await",
  "如何优化 React 性能？"
];
const results = await sender.sendBatch(messages, { delay: 2000 });
```

### SessionManager

```javascript
import { SessionManager } from './browser/session-manager.js';

const sessionManager = new SessionManager();

// 加载 session
const session = sessionManager.loadSession();

// 获取 cookies
const cookies = sessionManager.getCookies();

// 验证 session
const isValid = await sessionManager.validateSession();

// 确保有效 session（自动刷新）
await sessionManager.ensureValidSession();
```

### MultiAccountManager

```javascript
import { MultiAccountManager } from './browser/multi-account-manager.js';

const manager = new MultiAccountManager();

// 添加账号
await manager.addAccount({ name: "工作账号" });

// 列出账号
manager.listAccounts();

// 设置策略
manager.setStrategy('weighted');

// 获取下一个可用账号
const account = manager.getNextAccount();
manager.useAccount(account);

// 获取统计
const stats = manager.getStats();
```

## 批量消息示例

创建 `questions.txt` 文件：

```
# 批量问题示例
# # 开头的行会被忽略

什么是 RESTful API？
解释一下 Promise 和 async/await 的区别
如何优化 React 应用的性能？
什么是 Docker 容器？
解释一下 Git 的 rebase 和 merge 的区别
```

执行批量发送：

```bash
node run-skill.js --batch questions.txt
```

## 注意事项

1. **Session 有效期**: Gemini session 通常有效期为 14-30 天
2. **请求频率**: 避免过于频繁的请求，建议间隔 1-2 秒
3. **数据安全**: `data/session.json` 包含敏感信息，不要提交到 git
4. **模型权限**: 某些模型可能需要特定权限

## 环境变量配置

创建 `.env` 文件（参考 `.env.example`）：

```bash
# Google 账号邮箱
GOOGLE_EMAIL=your-email@gmail.com

# 可选：Chrome profile 路径
CHROME_PROFILE_PATH=/Users/username/Library/Application Support/Google/Chrome/Default

# 可选：是否无头模式（true/false）
HEADLESS=true

# 可选：默认模型
DEFAULT_MODEL=gemini-pro
```

## 相关文档

- [API_REFERENCE.md](./API_REFERENCE.md) - API 参考（基于 ChatGPT API）
- [OPENAI_SERVER.md](./OPENAI_SERVER.md) - OpenAI 服务器文档
- [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md) - 多账号管理文档
- [TECHNICAL_DETAILS.md](./TECHNICAL_DETAILS.md) - 技术细节

## 许可证

MIT
