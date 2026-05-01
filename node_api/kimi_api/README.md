# Kimi API Skill

通过程序化方式向 Kimi 提交问题，无需手动在网页上操作。支持 Kimi 账号登录，自动管理 session cookies。

## 功能概述

- 支持 Kimi 账号登录（弹出浏览器窗口）
- 自动保存和管理 session cookies
- 自动检测 cookie 失效并提示重新登录
- 支持发送消息到 Kimi
- 支持指定模型（moonshot-v1-8k, moonshot-v1-32k, moonshot-v1-128k）
- 获取对话历史和响应
- 搜索和管理对话
- 获取可用模型列表
- 查看账户信息
- 多账号管理和负载均衡
- OpenAI 兼容 API 服务器

## 目录结构

```
kimi_api/
├── run-skill.js              # CLI 主入口
├── package.json              # 项目配置
├── paths.js                  # 路径配置
├── request/
│   ├── kimi-client.js        # Kimi API 客户端（gRPC）
│   ├── message-sender.js     # 消息发送器
│   └── ensure-session.js     # Session 确保
├── server/
│   └── openai-compatible-server.js  # OpenAI 兼容服务器
├── data/                     # Session 和数据存储目录
├── tests/                    # 测试文件
└── examples/                 # 示例文件
```

## 安装

```bash
cd node_api/kimi_api
npm install
```

## 快速开始

### 1. 登录 Kimi 账号

```bash
# 弹出浏览器窗口完成登录
node run-skill.js --login

# 显示浏览器窗口
node run-skill.js --login --headed

# 强制重新登录
node run-skill.js --login --force
```

### 2. 发送消息

```bash
# 发送单条消息
node run-skill.js --message "解释一下量子计算"

# 指定模型
node run-skill.js --message "写一个快速排序算法" --model moonshot-v1-32k

# 从文件读取消息
node run-skill.js --file prompt.txt

# 批量发送消息
node run-skill.js --batch questions.txt
```

### 3. 验证 Session

```bash
node run-skill.js --validate
```

## CLI 命令参考

### 认证命令
| 命令 | 说明 |
|------|------|
| `--login` | 打开浏览器进行登录 |
| `--force` | 强制重新登录 |
| `--headed` | 使用有头模式 |
| `--use-profile <path>` | 使用现有的 Chrome profile |

### 消息命令
| 命令 | 说明 |
|------|------|
| `--message <text>` | 发送单条消息 |
| `--file <path>` | 从文件读取消息内容 |
| `--batch <path>` | 批量发送消息 |
| `--model <name>` | 指定模型 |
| `--conversation <id>` | 继续已有对话 |

### 对话管理
| 命令 | 说明 |
|------|------|
| `--list` | 列出最近的对话 |
| `--list-all` | 列出所有对话 |
| `--search <query>` | 搜索对话 |
| `--show <id>` | 查看对话详情 |
| `--delete <id>` | 删除对话 |

### 其他
| 命令 | 说明 |
|------|------|
| `--validate` | 验证 session |
| `--models` | 列出可用模型 |
| `--account` | 显示账户信息 |
| `--help` | 显示帮助信息 |

## 可用模型

| 模型 | 说明 | 最大 Tokens |
|------|------|-------------|
| `moonshot-v1-8k` | Moonshot V1 8K | 8000 |
| `moonshot-v1-32k` | Moonshot V1 32K | 32000 |
| `moonshot-v1-128k` | Moonshot V1 128K | 128000 |

## OpenAI 兼容服务器

```bash
# 启动服务器
node server/openai-compatible-server.js

# 使用 curl 测试
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-kimi-proxy" \
  -d '{"model":"moonshot-v1-8k","messages":[{"role":"user","content":"你好"}]}'
```

## 相关文档

- [QUICK_START_CN.md](./QUICK_START_CN.md) - 5分钟快速上手
- [USAGE_GUIDE.md](./USAGE_GUIDE.md) - 详细使用指南
- [API_REFERENCE.md](./API_REFERENCE.md) - API 参考
- [MULTI_ACCOUNT.md](./MULTI_ACCOUNT.md) - 多账号管理
- [OPENAI_SERVER.md](./OPENAI_SERVER.md) - OpenAI 服务器

## 许可证

MIT
