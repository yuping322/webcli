# Doubao API Skill

通过程序化方式向 Doubao（豆包）提交问题，无需手动在网页上操作。支持自动管理 session cookies。

## 功能概述

- 支持 Doubao 账号登录（浏览器自动化）
- 自动保存和管理 session cookies
- 自动检测 cookie 失效并提示重新登录
- 支持发送消息到 Doubao
- 支持指定模型（doubao-default, doubao-pro 等）
- 获取对话历史和响应
- 管理对话（列表、查看、删除）
- 获取可用模型列表
- 多账号管理和负载均衡
- OpenAI 兼容 API 服务器

## 目录结构

```
doubao_api/
├── run-skill.js                  # CLI 主入口
├── package.json                  # 项目配置
├── paths.js                      # 路径配置
├── request/
│   ├── doubao-client.js          # Doubao API 客户端
│   ├── message-sender.js         # 消息发送器
│   ├── ensure-session.js         # Session 确保
│   └── proxy-fetch.js            # 代理请求
├── server/
│   └── openai-compatible-server.js  # OpenAI 兼容服务器
├── browser/
│   └── multi-account-manager.js  # 多账号管理
├── data/                         # 数据存储目录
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
cd doubao_api
npm install
```

## 快速开始

### 1. 登录

```bash
node run-skill.js --login
```

### 2. 发送消息

```bash
node run-skill.js --message "解释一下量子计算"
```

### 3. 启动 API 服务器

```bash
node server/openai-compatible-server.js
```

更多用法请查看 [QUICK_START.md](QUICK_START.md) 和 [USAGE_GUIDE.md](USAGE_GUIDE.md)。
