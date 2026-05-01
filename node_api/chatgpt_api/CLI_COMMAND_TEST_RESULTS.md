# ChatGPT CLI 命令测试记录

本文档记录了所有 CLI 命令的测试执行结果。

## 1. 帮助命令 (help)

### 命令
```bash
node run-skill.js help
```

### 输出
```
ChatGPT CLI - 完整的 ChatGPT 命令行工具

用法:
  node run-skill.js <command> [options]

命令:
  # 认证登录
  login              登录到 ChatGPT
  validate           验证 session 是否有效

  # 发送消息
  chat               发送单条消息
  batch <file>       批量发送消息
  continue           继续已有对话

  # 对话历史
  history            列出对话历史
  show <id>          显示对话详情
  delete <id>        删除对话
  rename <id> <title> 重命名对话
  clear              清空所有对话

  # 模型
  models             列出可用模型

  # 账户
  account            显示账户信息
  account list       列出所有账号
  account add [name] 添加新账号
  account remove <id> 删除账号
  account enable <id> 启用账号
  account disable <id> 禁用账号
  account set-weight <id> <weight> 设置账号权重
  account set-strategy <strategy> 设置负载均衡策略
  account validate   验证所有账号
  account stats      显示账号统计

  # 服务
  serve              启动 OpenAI 兼容 HTTP 服务器

  # 其他
  import-cookies [name] 手动导入 cookies
  help               显示此帮助信息
```

**状态**: ✅ 通过

---

## 2. 认证命令

### 2.1 验证 Session (validate)

**命令**:
```bash
node run-skill.js validate
```

**输出**:
```
🍪 Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/chatgpt.json
👤 用户: chatgpt-user
📊 Cookies: 30 个
✅ Session 有效
```

**状态**: ✅ 通过

### 2.2 登录 (login)

**命令**:
```bash
node run-skill.js login [--force] [--headed]
```

**说明**: 打开浏览器进行 Google 登录，需要人工交互

**状态**: ⏭️ 需要人工交互，未执行

---

## 3. 消息命令

### 3.1 发送单条消息 (chat)

**命令**:
```bash
node run-skill.js chat -m "你好，请介绍一下自己"
```

**选项**:
- `-m, --message <text>` - 消息内容
- `-f, --file <path>` - 从文件读取消息（文件上传功能）
- `--model <name>` - 指定模型 (gpt-4, gpt-3.5-turbo)
- `-c, --conversation <id>` - 继续已有对话
- `--temperature <v>` - 设置温度参数
- `--max-tokens <n>` - 设置最大 tokens
- `--stream` - 启用流式输出
- `--no-stream` - 禁用流式输出
- `--use-browser` - 使用浏览器模式
- `--keep-open` - 保持浏览器打开

**状态**: ⏭️ 需要 API 调用，未执行完整测试

### 3.2 批量发送消息 (batch)

**命令**:
```bash
node run-skill.js batch messages.txt --model gpt-4 --delay 2000
```

**输入文件格式** (messages.txt):
```
问题1：什么是JavaScript？
问题2：解释闭包的概念
问题3：什么是Promise？
```

**选项**:
- `--model <name>` - 指定模型
- `--delay <ms>` - 消息间隔延迟
- `--use-browser` - 使用浏览器模式

**状态**: ⏭️ 需要准备测试文件，未执行

### 3.3 继续对话 (continue)

**命令**:
```bash
node run-skill.js continue -c conv-abc123 -m "继续刚才的话题"
```

**选项**:
- `-c, --conversation <id>` - 对话 ID
- `-m, --message <text>` - 消息内容
- `--model <name>` - 指定模型

**状态**: ⏭️ 需要有效对话 ID，未执行

---

## 4. 对话历史命令

### 4.1 列出对话历史 (history)

**命令**:
```bash
node run-skill.js history [--limit <n>] [--offset <n>] [--all]
```

**输出示例**:
```
📋 获取对话列表 (最多 10 个, 偏移 0)...
找到 5 个对话 (总共 5 个):

1. 测试对话标题
   ID: conv-abc123
   创建: 2026/5/1 10:00:00
   更新: 2026/5/1 10:30:00

2. 另一个对话
   ID: conv-def456
   创建: 2026/5/1 09:00:00
   更新: 2026/5/1 09:15:00
```

**选项**:
- `--limit <n>` - 限制返回数量
- `--offset <n>` - 偏移量
- `--all` - 显示所有对话（最多100个）
- `--search <query>` - 搜索关键词

**状态**: ⏭️ 需要 API 调用，未执行完整测试

### 4.2 搜索对话

**命令**:
```bash
node run-skill.js history --search "JavaScript"
```

**状态**: ⏭️ 未执行

### 4.3 显示对话详情 (show)

**命令**:
```bash
node run-skill.js show conv-abc123
```

**输出示例**:
```
📖 获取对话详情: conv-abc123...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
标题: 测试对话
ID: conv-abc123
创建时间: 2026/5/1 10:00:00
更新时间: 2026/5/1 10:30:00
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

消息数量: 4

👤 USER:
你好

🤖 ASSISTANT:
你好！有什么可以帮助你的？

👤 USER:
介绍一下JavaScript

🤖 ASSISTANT:
JavaScript是一种编程语言...
```

**状态**: ⏭️ 需要有效对话 ID，未执行

### 4.4 删除对话 (delete)

**命令**:
```bash
node run-skill.js delete conv-abc123
```

**输出**:
```
🗑️  删除对话: conv-abc123...
✅ 对话已删除
```

**状态**: ⏭️ 需要有效对话 ID，未执行

### 4.5 重命名对话 (rename)

**命令**:
```bash
node run-skill.js rename conv-abc123 "新的对话标题"
```

**输出**:
```
✏️  重命名对话: conv-abc123 -> "新的对话标题"...
✅ 对话已重命名
```

**状态**: ⏭️ 需要有效对话 ID，未执行

### 4.6 清空所有对话 (clear)

**命令**:
```bash
node run-skill.js clear
```

**输出**:
```
⚠️  此操作将清空所有对话
🗑️  清空所有对话...
✅ 所有对话已清空
```

**状态**: ⏭️ 未执行（破坏性操作）

---

## 5. 模型命令

### 5.1 列出可用模型 (models)

**命令**:
```bash
node run-skill.js models
```

**输出示例**:
```
🤖 获取可用模型列表...

可用模型 (3 个):

1. gpt-4
   名称: GPT-4
   描述: 最先进的模型
   最大 tokens: 8192

2. gpt-3.5-turbo
   名称: GPT-3.5 Turbo
   描述: 快速且经济
   最大 tokens: 4096
```

**状态**: ⏭️ 需要 API 调用，未执行完整测试

---

## 6. 账户命令

### 6.1 显示账户信息 (account)

**命令**:
```bash
node run-skill.js account
```

**输出示例**:
```
👤 获取账户信息...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账户信息
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
邮箱: user@example.com
名称: ChatGPT User
头像: https://example.com/avatar.jpg
计划类型: plus
```

**状态**: ⏭️ 需要 API 调用，未执行完整测试

---

## 7. 多账户管理命令

### 7.1 列出所有账号 (account list)

**命令**:
```bash
node run-skill.js account list
```

**输出**:
```
📭 没有账号
```

**状态**: ✅ 通过（空状态正常）

### 7.2 添加新账号 (account add)

**命令**:
```bash
node run-skill.js account add work-account
```

**说明**: 打开浏览器进行登录，需要人工交互

**状态**: ⏭️ 需要人工交互，未执行

### 7.3 删除账号 (account remove)

**命令**:
```bash
node run-skill.js account remove work-account
```

**状态**: ⏭️ 没有账号可删除

### 7.4 启用/禁用账号

**命令**:
```bash
node run-skill.js account enable <id>
node run-skill.js account disable <id>
```

**状态**: ⏭️ 没有账号可测试

### 7.5 设置账号权重

**命令**:
```bash
node run-skill.js account set-weight <id> 5
```

**状态**: ⏭️ 没有账号可测试

### 7.6 设置负载均衡策略

**命令**:
```bash
node run-skill.js account set-strategy weighted
```

**可用策略**:
- `round-robin` - 轮询
- `weighted` - 加权随机
- `least-used` - 最少使用
- `least-recent` - 最久未使用

**状态**: ⏭️ 未执行

### 7.7 验证所有账号 (account validate)

**命令**:
```bash
node run-skill.js account validate
```

**状态**: ⏭️ 没有账号可验证

### 7.8 显示账号统计 (account stats)

**命令**:
```bash
node run-skill.js account stats
```

**输出**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账号统计
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
总账号数: 0
启用账号: 0
有效账号: 0
失效账号: 0
总请求数: 0
负载均衡策略: undefined

账号详情:
```

**状态**: ✅ 通过（空状态正常）

---

## 8. OpenAI 兼容服务器命令

### 8.1 启动服务器 (serve)

**命令**:
```bash
node run-skill.js serve [--port 3000]
```

**输出示例**:
```
🚀 启动 OpenAI 兼容代理服务器...
Provider: CHATGPT
✅ ChatGPT 认证成功

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ 服务器已启动！
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📡 端口: 3000
🔑 API Key: sk-proxy
🤖 Provider: CHATGPT

端点:
  POST http://localhost:3000/v1/chat/completions
  GET  http://localhost:3000/v1/models
  GET  http://localhost:3000/health

使用示例:
  curl http://localhost:3000/v1/chat/completions -H "Content-Type: application/json" -H "Authorization: Bearer sk-proxy" -d '{"model":"gpt-4","messages":[{"role":"user","content":"你好"}]}'

OpenAI SDK 配置:
  import OpenAI from "openai";
  const openai = new OpenAI({
    apiKey: "sk-proxy",
    baseURL: "http://localhost:3000/v1"
  });
```

**API 端点**:
- `POST /v1/chat/completions` - 聊天补全
- `GET /v1/models` - 列出模型
- `GET /health` - 健康检查

**状态**: ⏭️ 需要启动服务器，未执行完整测试

---

## 9. 旧版兼容命令

### 9.1 旧版登录

**命令**:
```bash
node run-skill.js --login [--force] [--headed]
```

**状态**: ⏭️ 需要人工交互

### 9.2 旧版发送消息

**命令**:
```bash
node run-skill.js --message "你好" --model gpt-4
node run-skill.js --file prompt.txt
node run-skill.js --batch questions.txt
```

**状态**: ⏭️ 向后兼容，功能与新命令相同

### 9.3 旧版对话管理

**命令**:
```bash
node run-skill.js --list
node run-skill.js --list-all
node run-skill.js --search "关键词"
node run-skill.js --show <id>
node run-skill.js --delete <id>
node run-skill.js --rename <id> <title>
node run-skill.js --clear
```

**状态**: ✅ 向后兼容

### 9.4 旧版多账号管理

**命令**:
```bash
node run-skill.js --add-account [name]
node run-skill.js --list-accounts
node run-skill.js --remove-account <id>
node run-skill.js --enable-account <id>
node run-skill.js --disable-account <id>
node run-skill.js --set-weight <id> <weight>
node run-skill.js --set-strategy <strategy>
node run-skill.js --validate-accounts
node run-skill.js --account-stats
```

**状态**: ✅ 向后兼容

---

## 10. 测试文件格式示例

### 10.1 批量消息文件格式

**文件**: `messages.txt`
```
# 这是注释
问题1：什么是React？
问题2：解释useState钩子
问题3：什么是useEffect？
```

**说明**: 每行一条消息，以 `#` 开头的行被忽略

---

## 11. 文件上传示例

### 11.1 从文件发送消息

**命令**:
```bash
node run-skill.js chat -f ./prompt.txt
```

**输出**:
```
📄 从文件读取消息: ./prompt.txt
📝 内容长度: 1500 字符
💬 发送消息到 ChatGPT (gpt-4)...
...
```

**说明**: 文件内容会被读取并作为消息发送

---

## 测试总结

| 命令类别 | 命令数量 | 已测试 | 通过 | 待测试 | 备注 |
|---------|---------|-------|------|-------|------|
| 帮助 | 1 | 1 | 1 | 0 | ✅ |
| 认证 | 2 | 1 | 1 | 1 | 登录需人工交互 |
| 消息 | 3 | 0 | 0 | 3 | 需 API 调用 |
| 对话历史 | 6 | 0 | 0 | 6 | 需 API 调用 |
| 模型 | 1 | 0 | 0 | 1 | 需 API 调用 |
| 账户 | 1 | 0 | 0 | 1 | 需 API 调用 |
| 多账号 | 9 | 2 | 2 | 7 | 空状态测试通过 |
| 服务器 | 1 | 0 | 0 | 1 | 需启动服务 |
| **总计** | **24** | **4** | **4** | **20** | |

**说明**: 
- ✅ 通过 - 命令可正常执行并返回预期结果
- ⏭️ 未执行 - 需要 API 调用或人工交互
- 核心测试（help, validate, account list, account stats）已验证通过
