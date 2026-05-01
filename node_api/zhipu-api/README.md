# ZhipuAI API Skill

智谱AI（GLM 大模型）的 OpenAI 兼容 API 代理。支持浏览器登录认证和 API Key 认证，提供 CLI、HTTP 服务器、编程接口三种使用方式。

## 功能概述

- **CLI 命令行** — 单条/批量消息、从文件读取、模型选择、思考过程
- **OpenAI 兼容服务器** — 兼容 OpenAI SDK，支持流式响应和多账号负载均衡
- **认证方式** — 支持浏览器登录（common_auth）和 API Key 认证
- **多账号管理** — 添加/删除/启用/禁用账号，4 种负载均衡策略
- **消息历史** — 自动保存消息记录到 `data/` 目录
- **多模型** — 支持 GLM-5.x / GLM-4.x 全系列模型

## 目录结构

```
zhipu-api/
├── run-skill.js              # CLI 主入口
├── package.json              # 项目配置
├── paths.js                  # 路径配置
├── .env.example              # 环境变量模板
├── src/
│   ├── index.js              # OpenAI 兼容 HTTP 服务器
│   ├── zhipu-client.js       # ZhipuAI API 客户端
│   └── proxy-fetch.js        # 代理请求工具
├── request/
│   ├── ensure-session.js     # Session 管理
│   └── message-sender.js    # 消息发送器
├── browser/
│   ├── zhipu-browser-client.js     # 浏览器自动化客户端
│   └── multi-account-manager.js    # 多账号管理器
├── server/
│   └── openai-compatible-server.js # 服务器入口
├── data/                      # 数据存储目录
├── tests/                     # 单元测试
└── examples/                  # 示例代码
```

## 快速开始

### 1. 安装

```bash
cd node_api/zhipu-api
npm install
```

### 2. 登录（浏览器方式）

```bash
# 首次登录
node run-skill.js --login

# 强制重新登录
node run-skill.js --login --force
```

或配置 API Key：

```bash
export ZHIPUAI_API_KEY=your-api-key-here
```

### 3. 发送第一条消息

```bash
node run-skill.js --message "你好，请介绍一下自己"
```

## CLI 命令参考

### 认证命令

| 命令 | 说明 |
|------|------|
| `node run-skill.js --login` | 浏览器登录智谱AI |
| `node run-skill.js --login --force` | 强制重新登录 |
| `node run-skill.js --validate` | 验证认证状态 |

### 消息命令

| 命令 | 说明 |
|------|------|
| `node run-skill.js --message <text>` | 发送单条消息 |
| `node run-skill.js --file <path>` | 从文件读取消息 |
| `node run-skill.js --batch <path>` | 批量发送消息（每行一条） |
| `node run-skill.js --model <name>` | 指定模型 |
| `node run-skill.js --temperature <val>` | 设置温度 (0-2) |
| `node run-skill.js --max-tokens <num>` | 最大 tokens |
| `node run-skill.js --thinking` | 启用思考过程 |

### 会话管理

| 命令 | 说明 |
|------|------|
| `node run-skill.js --models` | 列出可用模型 |
| `node run-skill.js --account` | 显示账户信息 |
| `node run-skill.js --list` | 列出对话 |
| `node run-skill.js --search <query>` | 搜索对话 |
| `node run-skill.js --show <id>` | 查看对话详情 |
| `node run-skill.js --delete <id>` | 删除对话 |

### 多账号管理

| 命令 | 说明 |
|------|------|
| `node run-skill.js --add-account [name]` | 添加新账号 |
| `node run-skill.js --list-accounts` | 列出所有账号 |
| `node run-skill.js --remove-account <id>` | 删除账号 |
| `node run-skill.js --enable-account <id>` | 启用账号 |
| `node run-skill.js --disable-account <id>` | 禁用账号 |
| `node run-skill.js --set-weight <id> <w>` | 设置账号权重 |
| `node run-skill.js --set-strategy <s>` | 设置负载均衡策略 |
| `node run-skill.js --validate-accounts` | 验证所有账号 |
| `node run-skill.js --account-stats` | 显示账号统计 |

### 帮助

| 命令 | 说明 |
|------|------|
| `node run-skill.js --help` | 显示帮助信息 |

## OpenAI 兼容服务器

```bash
# 单账号模式
node server/openai-compatible-server.js

# 多账号模式（负载均衡）
USE_MULTI_ACCOUNT=true node server/openai-compatible-server.js

# 自定义端口和 API Key
PORT=8001 API_KEY=my-secret-key node server/openai-compatible-server.js
```

使用 OpenAI SDK 调用：

```javascript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: 'sk-zhipu',
  baseURL: 'http://localhost:8001/v1'
});

const completion = await openai.chat.completions.create({
  model: 'glm-5.1',
  messages: [{ role: 'user', content: '你好' }]
});
```

## 可用模型

| 模型 | 说明 |
|------|------|
| `glm-5.1` | 最新旗舰模型 |
| `glm-5` | 高智能基座模型 |
| `glm-5-turbo` | 快速推理模型 |
| `glm-4.7` | 高智能模型 |
| `glm-4.6` | 超强性能 |
| `glm-4.5-air` | 高性价比 |
| `glm-4.5-airx` | 高性价比极速 |
| `glm-5v-turbo` | 多模态模型 |
| `glm-4.6v` | 视觉推理 |
| `glm-4.7-flash` | 免费模型 |
| `glm-4-flash-250414` | 免费模型 |
| `glm-4v-flash` | 免费多模态 |

## 负载均衡策略

| 策略 | 说明 |
|------|------|
| `round-robin` | 轮询（默认） |
| `weighted` | 加权轮询 |
| `least-used` | 最少使用 |
| `least-recent` | 最久未使用 |

## NPM 脚本

| 脚本 | 说明 |
|------|------|
| `npm start` | 启动服务器 |
| `npm run dev` | 开发模式（文件变更自动重启） |
| `npm run server` | 启动 OpenAI 兼容服务器 |
| `npm run cli` | 运行 CLI |
| `npm run login` | 登录 |
| `npm run test:unit` | 运行单元测试 |

## 相关文档

- [QUICK_START_CN.md](./QUICK_START_CN.md) — 5 分钟快速上手
- [QUICK_START.md](./QUICK_START.md) — 5-Minute Quick Start
- [USAGE_GUIDE.md](./USAGE_GUIDE.md) — 详细使用指南
- [API_REFERENCE.md](./API_REFERENCE.md) — API 参考
- [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md) — 多账号管理
- [OPENAI_SERVER.md](./OPENAI_SERVER.md) — OpenAI 服务器说明

## 许可证

MIT