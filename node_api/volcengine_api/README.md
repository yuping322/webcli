# Volcengine ARK API

火山引擎 ARK 大模型平台的非官方 Node.js 客户端，提供 CLI 工具和 OpenAI 兼容的 HTTP 服务器。

## 特性

- **CLI 工具** — 命令行发送消息、管理对话、验证 session
- **OpenAI 兼容服务器** — 提供 `/v1/chat/completions` 和 `/v1/models` 端点
- **多账号负载均衡** — 支持 `USE_MULTI_ACCOUNT=true` 轮询切换账号
- **会话管理** — 自动登录、session 持久化
- **批量处理** — 从文件批量提问
- **对话历史** — 自动保存到 JSONL 格式历史文件
- **代理支持** — 通过 `HTTPS_PROXY`/`HTTP_PROXY` 支持 HTTP 代理

## 快速开始

```bash
# 登录
node run-skill.js --login

# 发送消息
node run-skill.js --message "你好"

# 启动 OpenAI 兼容服务器
node server/openai-compatible-server.js
```

## 安装

无需单独安装，依赖由根目录 `package.json` 管理。确保已在项目根目录执行过 `npm install`。

## CLI 命令

| 命令 | 说明 |
|------|------|
| `--login` | 浏览器登录火山引擎 |
| `--force` | 强制重新登录 |
| `--message <text>` | 发送单条消息 |
| `--file <path>` | 从文件读取提示词 |
| `--batch <path>` | 批量发送 |
| `--list` | 列出对话 |
| `--show <id>` | 查看对话详情 |
| `--delete <id>` | 删除对话 |
| `--models` | 列出模型 |
| `--validate` | 验证 session |
| `--account` | 账户信息 |
| `--model <name>` | 指定模型 |
| `--help` | 帮助信息 |

## 模型列表

| Model ID | 说明 |
|----------|------|
| `doubao-seed-2-0-pro-260215` | Doubao Seed 2.0 Pro (默认) |
| `doubao-1-5-pro-256225` | Doubao 1.5 Pro |
| `doubao-1-5-lite-32k-250115` | Doubao 1.5 Lite 32K |

## 环境变量

参见 `.env.example`。

## 目录结构

```
volcengine_api/
  run-skill.js           CLI 入口
  paths.js               路径常量
  request/               核心请求层
    volcengine-client.js  Volcengine API 客户端
    message-sender.js     消息发送器
    ensure-session.js     Session 管理
    proxy-fetch.js        代理 HTTP 客户端
  server/
    openai-compatible-server.js  OpenAI 兼容服务器
  tests/                 单元测试
  examples/              示例文件
  data/                  数据存储（历史记录）
```

## 相关文档

- [QUICK_START_CN.md](./QUICK_START_CN.md) — 5 分钟快速上手
- [USAGE_GUIDE.md](./USAGE_GUIDE.md) — 详细使用指南
- [API_REFERENCE.md](./API_REFERENCE.md) — API 参考
- [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md) — 多账号管理
- [OPENAI_SERVER.md](./OPENAI_SERVER.md) — OpenAI 兼容服务器
