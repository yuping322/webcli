# Baidu ERNIE Bot API Skill

通过程序化方式向百度文心一言（ERNIE Bot）提交问题，无需手动在网页上操作。

## 功能概述

- 支持百度账号登录（浏览器自动化 Playwright）
- 自动保存和管理 session cookies
- 支持发送消息到文心一言
- 支持指定模型（EB45T, EB35T, ERNIE-X1 等）
- 获取可用模型列表
- 多账号管理和负载均衡
- OpenAI 兼容 API 服务器

## 目录结构

```
baidu_api/
├── run-skill.js                  # CLI 主入口
├── package.json                  # 项目配置
├── paths.js                      # 路径配置
├── request/
│   ├── baidu-client.js           # Baidu API 客户端 (Playwright)
│   ├── message-sender.js         # 消息发送器
│   ├── ensure-session.js         # Session 确保
│   └── proxy-fetch.js            # 代理请求
├── server/
│   └── openai-compatible-server.js  # OpenAI 兼容服务器
├── browser/
│   └── multi-account-manager.js  # 多账号管理
├── tests/                        # 测试文件
├── examples/                     # 示例文件
├── .env.example                  # 环境变量模板
├── vitest.config.js              # 测试配置
├── QUICK_START.md                # 快速开始
├── USAGE_GUIDE.md                # 使用指南
├── API_REFERENCE.md              # API 参考
├── MULTI_ACCOUNT.md              # 多账号管理
└── OPENAI_SERVER.md              # OpenAI 服务器说明
```

## 安装

```bash
cd baidu_api
npm install
```

## 快速开始

### 1. 登录

```bash
node run-skill.js --login
```

### 2. 发送消息

```bash
node run-skill.js --message "你好，文心一言"
```

### 3. 启动 API 服务器

```bash
node server/openai-compatible-server.js
```

更多用法请查看 [QUICK_START.md](QUICK_START.md) 和 [USAGE_GUIDE.md](USAGE_GUIDE.md)。
