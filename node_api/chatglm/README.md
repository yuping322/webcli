# ChatGLM CLI

ChatGLM Web API 命令行工具 - 支持 OpenAI 兼容接口

## 功能特性

- ✅ 浏览器自动化登录
- ✅ 发送消息支持
- ✅ 批量消息发送
- ✅ 多账号管理与负载均衡
- ✅ 对话历史管理
- ✅ OpenAI 兼容 HTTP 服务器
- ✅ 12+ 种模型支持

## 快速开始

```bash
# 登录
npm run login
# 或
node run-skill.js login

# 发送消息
chatglm chat --message "你好"

# 查看可用模型
chatglm models

# 启动 OpenAI 兼容服务器
chatglm serve --port 8002
```

## 安装

```bash
cd node_api/chatglm
npm install

# 可选：全局安装
npm link
```

## 命令参考

### 认证
- `chatglm login [--force]` - 登录账号

### 消息
- `chatglm chat --message "..." [--model ...]` - 发送消息
- `chatglm chat --file <path>` - 从文件读取消息
- `chatglm batch <file>` - 批量发送

### 历史
- `chatglm history [--limit n]` - 查看历史
- `chatglm clear` - 清除历史

### 模型
- `chatglm models` - 列出可用模型

### 账号
- `chatglm account` - 显示账户信息
- `chatglm account add [name]` - 添加账号
- `chatglm account list` - 列出所有账号

### 服务
- `chatglm serve [--port n]` - 启动服务器

## 支持的模型

- GLM-5.1 (最新旗舰)
- GLM-5 (高智能基座)
- GLM-4.7 (高智能)
- GLM-4.5-Air (高性价比)
- GLM-5V-Turbo (多模态)
- GLM-4.7-Flash (免费)
- 等 12+ 种模型

## 环境变量

```bash
DEFAULT_MODEL=glm-5.1
API_KEY=sk-chatglm
PORT=8002
USE_MULTI_ACCOUNT=false
```

## 测试

```bash
npm run test:unit
```

## 项目结构

```
chatglm/
├── run-skill.js              # CLI 入口
├── request/
│   ├── ensure-session.js     # Session 管理
│   └── message-sender.js     # 消息发送
├── browser/
│   ├── chatglm-browser-client.js  # 浏览器客户端
│   └── multi-account-manager.js   # 多账号管理
├── src/
│   ├── index.js              # HTTP 服务器
│   └── chatglm-client.js     # 客户端封装
├── tests/                    # 8 个测试文件
└── data/                     # 数据目录
```
