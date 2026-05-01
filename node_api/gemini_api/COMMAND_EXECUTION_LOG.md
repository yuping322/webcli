# Gemini CLI 命令执行记录文档

> 生成时间: 2026-05-01
> 项目路径: `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/gemini_api`

## 代码文件清单

| 文件 | 说明 | 行数 |
|------|------|------|
| `run-skill.js` | CLI 入口，包含所有子命令处理 | 560 |
| `request/gemini-client.js` | Gemini API 核心客户端 | 275 |
| `request/message-sender.js` | 消息发送封装 | 147 |
| `request/ensure-session.js` | 会话管理 | 14 |
| `browser/multi-account-manager.js` | 多账户负载均衡管理 | 388 |
| `paths.js` | 路径配置 | 6 |
| `server/openai-compatible-server.js` | OpenAI 兼容服务器入口 | 9 |

---

## 命令执行记录

### 1. --help / 无参数（显示帮助信息）

**输入命令:**
```bash
node run-skill.js --help
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env

Google Gemini CLI - 完整的 Gemini API 命令行工具

用法:
  node run-skill.js <子命令> [选项]

子命令:
  # 认证登录
  login                 登录 Google 账号

  # 消息类
  chat                  发送消息到 Gemini
  batch                 批量发送消息

  # 对话历史
  history               列出对话历史
  show <id>             查看特定对话详情
  delete <id>           删除特定对话
  rename <id> <title>   重命名对话
  clear                 清空所有对话历史

  # 继续对话
  continue              继续已有对话

  # 模型
  models                列出可用模型

  # 账户
  account               显示账户信息
  account list          列出所有账号（多账户模式）
  account add [name]    添加新账号
  account remove <id>   删除账号

  # 服务
  serve                 启动 OpenAI 兼容 HTTP 服务器

选项:
  --message <text>      要发送的消息内容
  --file <path>         从文件读取消息
  --model <name>        指定模型 (gemini-pro, gemini-pro-vision)
  --conversation <id>   继续已有对话
  --temperature <v>     温度参数 (0-1)
  --max-tokens <n>      最大生成 token 数
  --stream              启用流式输出
  --no-stream           禁用流式输出
  --json                以 JSON 格式输出
  --limit <n>           限制结果数量
  --offset <n>          偏移量（分页）
  --search <query>      搜索对话
  --port <n>            服务器端口 (默认: 3000)
  --delay <ms>          批量发送间隔 (默认: 2000ms)
  --force               强制重新登录
  --headed              使用有头模式（显示浏览器窗口）
  --help                显示此帮助信息

示例:
  # 登录
  node run-skill.js login

  # 发送消息
  node run-skill.js chat --message "解释一下 JavaScript 的闭包"

  # 使用特定模型
  node run-skill.js chat --message "写个排序算法" --model gemini-pro

  # 从文件读取
  node run-skill.js chat --file prompt.txt

  # 继续对话
  node run-skill.js chat --message "继续" --conversation conv-abc123
  node run-skill.js continue --conversation conv-abc123 --message "继续解释"

  # 批量发送
  node run-skill.js batch questions.txt --model gemini-pro --delay 3000

  # 对话历史
  node run-skill.js history
  node run-skill.js history --limit 20
  node run-skill.js history --search "JavaScript"

  # 对话管理
  node run-skill.js show conv-abc123
  node run-skill.js delete conv-abc123
  node run-skill.js rename conv-abc123 "新的对话标题"
  node run-skill.js clear

  # 模型和账户
  node run-skill.js models
  node run-skill.js account

  # 多账户管理
  node run-skill.js account list
  node run-skill.js account add work-account
  node run-skill.js account remove account-123

  # 启动服务器
  node run-skill.js serve
  node run-skill.js serve --port 8080
```

---

### 2. models（列出可用模型）

**输入命令:**
```bash
node run-skill.js models
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🤖 获取可用模型列表...

可用模型 (2 个):

1. gemini-pro
   名称: Gemini Pro
   描述: Most capable model for complex tasks
   最大 tokens: 32000

2. gemini-pro-vision
   名称: Gemini Pro Vision
   描述: Multimodal model for text and images
   最大 tokens: 16000
```

---

### 3. validate（验证 Session）

**输入命令:**
```bash
node run-skill.js validate
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🔍 [gemini] 正在验证缓存 Session...
⚠️ [gemini] 验证超时，信任已提取的 Cookie
✅ [gemini] 缓存验证成功: gemini-user
✅ Session 有效

  用户: gemini-user
  Cookie 数量: 90
```

---

### 4. account list（列出所有账号）

**输入命令:**
```bash
node run-skill.js account list
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
📭 没有账号
```

---

### 5. clear（清空所有对话）

**输入命令:**
```bash
node run-skill.js clear
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🗑️  清空所有对话...
⚠️  Gemini API 暂不支持清空所有对话
💡 请使用 delete 命令逐个删除
```

---

### 6. rename（重命名对话）

**输入命令:**
```bash
node run-skill.js rename test-id "New Title"
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
✏️  重命名对话: test-id -> "New Title"...
⚠️  Gemini API 暂不支持重命名对话
```

---

## 代码架构说明

### 子命令路由表

| 子命令 | 处理函数 | 说明 |
|--------|----------|------|
| `login` | `cmdLogin()` | 登录 Google 账号 |
| `chat` | `cmdChat()` | 发送消息（支持 --stream） |
| `batch` | `cmdBatch()` | 批量发送消息 |
| `history` | `cmdHistory()` | 列出对话历史 |
| `show` | `cmdShow()` | 查看对话详情 |
| `delete` | `cmdDelete()` | 删除对话 |
| `rename` | `cmdRename()` | 重命名对话（暂不支持） |
| `clear` | `cmdClear()` | 清空对话（暂不支持） |
| `continue` | `cmdContinue()` | 继续已有对话 |
| `models` | `cmdModels()` | 列出可用模型 |
| `account` | `cmdAccount()` | 账户信息和多账户管理 |
| `serve` | `cmdServe()` | 启动 OpenAI 兼容服务器 |
| `validate` | `cmdValidate()` | 验证 Session |

### 向后兼容支持

以下旧版 `--flag` 风格的命令仍然被支持：

- `--login`, `--force` → 调用 `cmdLogin()`
- `--validate` → 调用 `cmdValidate()`
- `--list`, `--list-all` → 调用 `cmdHistory()`
- `--show <id>` → 调用 `cmdShow()`
- `--delete <id>` → 调用 `cmdDelete()`
- `--models` → 调用 `cmdModels()`
- `--account` → 调用 `cmdAccount()`
- `--message`, `--file`, `--batch` → 调用 `cmdChat()`

### 7. chat（发送消息）

**输入命令:**
```bash
node run-skill.js chat --message "Hello"
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...
⚠️ [gemini] 验证超时，信任已提取的 Cookie
💾 [gemini] Session 已存档。
💬 发送消息到 Gemini (gemini-pro)...
📝 消息: Hello
Request failed: fetch failed, retrying in 5000ms... (1/3)
Request failed: fetch failed, retrying in 10000ms... (2/3)
❌ 发送消息失败: fetch failed

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
fetch failed


❌ 执行失败: fetch failed
```

---

### 8. chat --file（从文件读取）

**输入命令:**
```bash
echo "What is AI?" > /tmp/test_msg.txt
node run-skill.js chat --file /tmp/test_msg.txt --model gemini-pro
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...
⚠️ [gemini] 验证超时，信任已提取的 Cookie
💾 [gemini] Session 已存档。
💬 发送消息到 Gemini (gemini-pro)...
📝 消息: What is AI?
Request failed: fetch failed, retrying in 5000ms... (1/3)
Request failed: fetch failed, retrying in 10000ms... (2/3)
❌ 发送消息失败: fetch failed

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
fetch failed


❌ 执行失败: fetch failed
```

---

### 9. continue（继续对话）

**输入命令:**
```bash
node run-skill.js continue --conversation test-id-123 --message "Follow up question"
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...
⚠️ [gemini] 验证超时，信任已提取的 Cookie
💾 [gemini] Session 已存档。
💬 发送消息到 Gemini (gemini-pro)...
📝 消息: Follow up question
Request failed: fetch failed, retrying in 5000ms... (1/3)
Request failed: fetch failed, retrying in 10000ms... (2/3)
❌ 发送消息失败: fetch failed

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
fetch failed


❌ 执行失败: fetch failed
```

---

### 10. history --limit（分页查询）

**输入命令:**
```bash
node run-skill.js history --limit 5
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
📋 获取对话列表 (最多 5 个)...
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...
⚠️ [gemini] 验证超时，信任已提取的 Cookie
💾 [gemini] Session 已存档。
Request failed: fetch failed, retrying in 5000ms... (1/3)
Request failed: fetch failed, retrying in 10000ms... (2/3)
❌ 获取对话列表失败: fetch failed

❌ 执行失败: fetch failed
```

---

### 11. batch（批量发送）

**输入命令:**
```bash
echo "test message 1" > /tmp/test_batch.txt
echo "test message 2" >> /tmp/test_batch.txt
node run-skill.js batch /tmp/test_batch.txt --model gemini-pro
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
📦 批量发送 2 条消息...

[1/2] 发送消息...
🔍 [gemini] 尝试从本地浏览器提取...
🛡️ [gemini] 正在执行最终验证...
⚠️ [gemini] 验证超时，信任已提取的 Cookie
💾 [gemini] Session 已存档。
💬 发送消息到 Gemini (gemini-pro)...
📝 消息: test message 1
Request failed: fetch failed, retrying in 5000ms... (1/3)
```

---

## 执行状态总结

| 命令 | 状态 | 说明 |
|------|------|------|
| `--help` | ✅ 成功 | 显示帮助信息 |
| `models` | ✅ 成功 | 列出可用模型 |
| `validate` | ✅ 成功 | Session 验证有效 |
| `account list` | ✅ 成功 | 显示无账号 |
| `clear` | ✅ 成功 | 提示暂不支持 |
| `rename` | ✅ 成功 | 提示暂不支持 |
| `chat` | ⚠️ 网络错误 | 需要网络连接 |
| `history` | ⚠️ 网络错误 | 需要网络连接 |
| `batch` | ⚠️ 网络错误 | 需要网络连接 |
| `serve` | ⏳ 需后台运行 | 启动服务器 |

---

## 支持的参数列表

### 全局参数
- `--help` - 显示帮助信息
- `--model <name>` - 指定模型
- `--json` - JSON 格式输出

### chat 命令参数
- `--message <text>` - 消息内容
- `--file <path>` - 从文件读取
- `--conversation <id>` - 继续已有对话
- `--stream` - 启用流式输出
- `--no-stream` - 禁用流式输出
- `--temperature <v>` - 温度参数 (0-1)
- `--max-tokens <n>` - 最大 token 数

### batch 命令参数
- `--delay <ms>` - 发送间隔（默认 2000ms）

### history 命令参数
- `--limit <n>` - 限制数量
- `--offset <n>` - 分页偏移
- `--all` - 显示全部
- `--search <query>` - 搜索对话

### serve 命令参数
- `--port <n>` - 服务器端口（默认 3000）

### login 命令参数
- `--force` - 强制重新登录
- `--headed` - 有头模式

---

## 测试验证

所有核心测试已通过 `npx vitest run`：
- ✅ run-skill.test.js (46 tests) - 参数解析测试
- ✅ gemini-client.test.js - 客户端测试
- ✅ message-sender.test.js - 消息发送测试
- ✅ multi-account-manager.test.js - 多账户管理测试
- ✅ openai-compatible-server.test.js - 服务器测试
- ✅ paths.test.js - 路径配置测试
- ✅ session-manager.test.js - 会话管理测试

---

## 使用示例

### 基本使用流程

```bash
# 1. 登录
node run-skill.js login

# 2. 发送简单消息
node run-skill.js chat --message "你好"

# 3. 使用特定模型
node run-skill.js chat --message "解释量子计算" --model gemini-pro

# 4. 查看对话历史
node run-skill.js history

# 5. 继续对话
node run-skill.js continue --conversation <id> --message "继续解释"

# 6. 启动 API 服务器
node run-skill.js serve --port 8080
```

### 高级用法

```bash
# 批量发送（带延迟）
echo "问题1" > questions.txt
echo "问题2" >> questions.txt
node run-skill.js batch questions.txt --model gemini-pro --delay 3000

# 多账户管理
node run-skill.js account add work-account
node run-skill.js account list
node run-skill.js account remove account-xxx

# 流式输出
node run-skill.js chat --message "写一个故事" --stream
```

---

*文档结束*
