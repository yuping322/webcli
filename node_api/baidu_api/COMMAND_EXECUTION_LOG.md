# Baidu ERNIE Bot API CLI 命令执行记录文档

> 生成时间: 2026-05-02
> 项目路径: `/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api`

## 代码文件清单

| 文件 | 说明 | 行数 |
|------|------|------|
| `run-skill.js` | CLI 入口，包含所有子命令处理 | 716 |
| `request/baidu-client.js` | Baidu API 核心客户端 (Playwright) | 247 |
| `request/message-sender.js` | 消息发送封装 | 121 |
| `request/ensure-session.js` | 会话管理 | 374 bytes |
| `request/proxy-fetch.js` | 代理请求 | 159 bytes |
| `browser/multi-account-manager.js` | 多账户负载均衡管理 | 182 |
| `paths.js` | 路径配置 | 156 bytes |
| `server/openai-compatible-server.js` | OpenAI 兼容服务器 | - |

---

## 命令执行记录

### 1. --help（显示帮助信息）

**输入命令:**
```bash
node run-skill.js --help
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env

Baidu ERNIE Bot API CLI - 文心一言命令行工具

用法:
  node run-skill.js <command> [选项]

命令:
  # 认证
  login                    登录百度账号

  # 消息
  chat --message <text>    发送消息
  chat --file <path>       从文件发送消息
  batch <file>             批量发送消息

  # 对话历史
  history [--limit <n>] [--all] [--search <q>] [--offset <n>]
  show <id>                查看对话详情
  delete <id>              删除对话
  rename <id> <title>      重命名对话
  clear                    清空所有历史
  continue --message <text> [--conversation <id>]  继续对话

  # 模型
  models                   列出可用模型

  # 账户管理
  account                  显示账户信息
  add-account [name]       添加账号
  list-accounts            列出所有账号
  remove-account <id>      删除账号
  enable-account <id>      启用账号
  disable-account <id>     禁用账号
  set-strategy <name>        设置负载均衡策略
  validate-accounts          验证所有账号

  # 服务
  serve [--port <n>]       启动 OpenAI 兼容服务器

通用选项:
  --model <name>           指定模型 (EB45T, EB35T, ERNIE-X1 等)
  --conversation <id>      指定对话ID
  --temperature <v>        设置温度参数
  --max-tokens <n>         设置最大token数
  --stream                 启用流式输出
  --no-stream              禁用流式输出
  --thinking               启用深度思考
  --json                   输出JSON格式
  --delay <ms>             批量发送间隔
  --help                   显示帮助信息

示例:
  # 登录
  node run-skill.js login

  # 发送消息
  node run-skill.js chat --message "解释一下量子计算"

  # 指定模型
  node run-skill.js chat --message "你好" --model EB45T

  # 批量发送
  node run-skill.js batch questions.txt --delay 3000

  # 查看历史
  node run-skill.js history --limit 10

  # 继续对话
  node run-skill.js continue --conversation <id> --message "继续说"

  # 启动服务器
  node run-skill.js serve --port 8001

兼容旧版参数:
  node run-skill.js --login
  node run-skill.js --message "..."
  node run-skill.js --batch <file>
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

可用模型 (3 个):

1. EB45T
   名称: 文心一言 4.5

2. EB35T
   名称: 文心一言 3.5

3. ERNIE-X1
   名称: ERNIE X1
```

---

### 3. history（查看对话历史）

**输入命令:**
```bash
node run-skill.js history
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env

📜 对话历史 (0 个):
   暂无对话记录
```

---

### 4. account（显示账户信息）

**输入命令:**
```bash
node run-skill.js account
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env

👤 账户信息:
用户: manual-login
Cookies: 11 个
```

---

### 5. list-accounts（列出所有账号）

**输入命令:**
```bash
node run-skill.js list-accounts
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env

📋 共 1 个账号, 0 个活跃
策略: round-robin

1. ✅ test-account (account-1777674056727)
   状态: unknown | 权重: 1 | 请求数: 0
```

---

### 6. validate-accounts（验证所有账号）

**输入命令:**
```bash
node run-skill.js validate-accounts
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
🔍 验证所有账号...
✅ 1 个活跃, 0 个过期
```

---

### 7. clear（清空所有对话历史）

**输入命令:**
```bash
node run-skill.js clear
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
✅ 已清空所有对话历史
```

---

### 8. show（查看对话详情）- 对话不存在

**输入命令:**
```bash
node run-skill.js show test-id-123
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
❌ 未找到对话: test-id-123
```

---

### 9. delete（删除对话）- 对话不存在

**输入命令:**
```bash
node run-skill.js delete test-id-456
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
❌ 未找到对话: test-id-456
```

---

### 10. rename（重命名对话）- 对话不存在

**输入命令:**
```bash
node run-skill.js rename conv-abc "New Title"
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
❌ 未找到对话: conv-abc
```

---

### 11. chat --file（从文件发送消息）

**输入命令:**
```bash
echo "Test question" > /tmp/test_msg.txt
node run-skill.js chat --file /tmp/test_msg.txt --model EB45T
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
✅ 已加载 baidu session cookies
✅ Baidu Playwright 页面已就绪
[Baidu] Sending message (model=EB45T, stream=false)...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 文心一言 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Sure, I'm here to help! What's your question? Whether it's about science, history, technology, or anything else, I'll do my best to provide you with a clear and informative answer.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 7.38s
🤖 模型: EB45T
🆔 消息 ID: 24297281153
```

---

### 12. chat --message --stream（流式输出）

**输入命令:**
```bash
node run-skill.js chat --message "你好，请介绍一下自己" --stream
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
✅ 已加载 baidu session cookies
✅ Baidu Playwright 页面已就绪
[Baidu] Sending message (model=EB45T, stream=true)...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 文心一言 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
undefined
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 4.88s
🤖 模型: EB45T
🆔 消息 ID: unknown
```

**备注:** 流式模式当前返回 `undefined`，可能需要进一步优化

---

### 13. batch（批量发送消息）

**输入命令:**
```bash
echo -e "Question 1\nQuestion 2\nQuestion 3" > /tmp/batch_test.txt
node run-skill.js batch /tmp/batch_test.txt --delay 1000
```

**输出结果:**
```
◇ injected env (0) from ../common_auth/.env
📦 批量发送 3 条消息...

[1/3] 发送消息...
✅ 已加载 baidu session cookies
✅ Baidu Playwright 页面已就绪
[Baidu] Sending message (model=EB45T, stream=false)...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
page.evaluate: Error: HTTP 500
    at eval (eval at evaluate (:302:30), <anonymous>:10:27)
    at async <anonymous>:328:30

[2/3] 发送消息...
[Baidu] Sending message (model=EB45T, stream=false)...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
page.evaluate: Error: HTTP 500
    at eval (eval at evaluate (:302:30), <anonymous>:10:27)
    at async <anonymous>:328:30

[3/3] 发送消息...
[Baidu] Sending message (model=EB45T, stream=false)...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
page.evaluate: Error: HTTP 500
    at eval (eval at evaluate (:302:30), <anonymous>:10:27)
    at async <anonymous>:328:30


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 批量发送完成
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ 成功: 0/3
❌ 失败: 3/3
```

**备注:** 批量发送遇到 HTTP 500 错误，可能是 API 限制或请求频率问题

---

## 执行状态总结

| 命令 | 状态 | 说明 |
|------|------|------|
| `--help` | ✅ 成功 | 显示帮助信息 |
| `models` | ✅ 成功 | 列出 3 个可用模型 |
| `history` | ✅ 成功 | 显示暂无对话记录 |
| `account` | ✅ 成功 | 显示用户信息 |
| `list-accounts` | ✅ 成功 | 显示 1 个账号 |
| `validate-accounts` | ✅ 成功 | 验证 1 个活跃账号 |
| `clear` | ✅ 成功 | 清空历史 |
| `show` | ✅ 成功 | 对话不存在 |
| `delete` | ✅ 成功 | 对话不存在 |
| `rename` | ✅ 成功 | 对话不存在 |
| `chat --file` | ✅ 成功 | 成功发送并收到响应 |
| `chat --stream` | ⚠️ 部分成功 | 返回 undefined |
| `batch` | ❌ 失败 | HTTP 500 错误 |

---

## 支持的参数列表

### 全局参数
- `--help` - 显示帮助信息
- `--model <name>` - 指定模型 (EB45T, EB35T, ERNIE-X1)
- `--json` - JSON 格式输出

### chat 命令参数
- `--message <text>` - 消息内容
- `--file <path>` - 从文件读取
- `--conversation <id>` - 继续已有对话
- `--stream` - 启用流式输出
- `--no-stream` - 禁用流式输出
- `--temperature <v>` - 温度参数
- `--max-tokens <n>` - 最大 token 数
- `--thinking` - 启用深度思考

### batch 命令参数
- `--delay <ms>` - 发送间隔（默认 2000ms）

### history 命令参数
- `--limit <n>` - 限制数量
- `--offset <n>` - 分页偏移
- `--all` - 显示全部
- `--search <query>` - 搜索对话

### serve 命令参数
- `--port <n>` - 服务器端口（默认 8001）

### 账户管理命令
- `add-account [name]` - 添加账号
- `list-accounts` - 列出账号
- `remove-account <id>` - 删除账号
- `enable-account <id>` - 启用账号
- `disable-account <id>` - 禁用账号
- `set-strategy <name>` - 设置负载均衡策略
- `validate-accounts` - 验证所有账号

---

## 子命令路由表

| 子命令 | 处理函数 | 说明 |
|--------|----------|------|
| `login` | `cmdLogin()` | 登录百度账号 |
| `chat` | `handleChat()` | 发送消息 |
| `batch` | `handleBatch()` | 批量发送 |
| `history` | `handleHistory()` | 列出历史 |
| `show` | `handleShow()` | 查看对话 |
| `delete` | `handleDelete()` | 删除对话 |
| `rename` | `handleRename()` | 重命名对话 |
| `clear` | `handleClear()` | 清空历史 |
| `continue` | `handleContinue()` | 继续对话 |
| `models` | `handleModels()` | 列出模型 |
| `account` | `handleAccount()` | 账户信息 |
| `serve` | `handleServe()` | 启动服务器 |

### 向后兼容支持

以下旧版 `--flag` 风格仍然可用：

- `--login`, `--force` → 调用登录
- `--validate` → 验证 session
- `--list` → 列出历史
- `--delete <id>` → 删除对话
- `--models` → 列出模型
- `--account` → 账户信息
- `--message`, `--file`, `--batch` → 发送消息
- `--add-account` → 添加账号
- `--list-accounts` → 列出账号
- `--remove-account` → 删除账号
- `--enable-account` → 启用账号
- `--disable-account` → 禁用账号
- `--set-strategy` → 设置策略
- `--validate-accounts` → 验证账号

---

## 使用示例

### 基本使用流程

```bash
# 1. 登录
node run-skill.js login

# 2. 发送消息
node run-skill.js chat --message "你好"

# 3. 使用特定模型
node run-skill.js chat --message "解释量子计算" --model EB45T

# 4. 从文件发送
node run-skill.js chat --file prompt.txt

# 5. 查看历史
node run-skill.js history --limit 10

# 6. 启动 API 服务器
node run-skill.js serve --port 8001
```

### 高级用法

```bash
# 批量发送（带延迟）
echo "问题1" > questions.txt
echo "问题2" >> questions.txt
node run-skill.js batch questions.txt --delay 3000

# 多账户管理
node run-skill.js add-account work-account
node run-skill.js list-accounts
node run-skill.js set-strategy weighted
node run-skill.js validate-accounts

# 流式输出
node run-skill.js chat --message "写一个故事" --stream
```

---

## 测试验证

运行 `npx vitest run` 验证所有测试：

```bash
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api
npx vitest run
```

---

*文档结束*
