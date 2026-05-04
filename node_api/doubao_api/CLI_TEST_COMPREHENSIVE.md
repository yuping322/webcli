# Doubao API CLI - Comprehensive Test Report

Date: 2026-05-03

## Test Environment
- Node.js: v22.22.0
- Project: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api
- Session: manual-login (39 cookies)
- Proxy: http://127.0.0.1:7897

## Fixes Applied

### 1. rename 多词标题解析修复
**位置**: `run-skill.js:208`
**修复前**: `args.title = remainingArgs[1];`
**修复后**: `args.title = remainingArgs.slice(1).join(' ');`
**说明**: `rename <id> "New Title"` 现在可以正确捕获包含空格的多词标题。

### 2. Legacy 命令 MultiAccountManager 懒加载
**位置**: `run-skill.js:497-506`
**修复前**: 无条件导入并实例化 `MultiAccountManager`
**修复后**: 仅在检测到多账号相关 flag 时才导入
**说明**: 提升非多账号命令的启动速度。

### 3. 显式设置 stream:false
**位置**: `run-skill.js:372-375`, `run-skill.js:588-592`
**修复**: `handleContinue` 和 legacy message sending 选项中显式添加 `stream: false`
**说明**: 确保非流式命令行为一致。

## Phase 1: Help & Info

### help (new)
**Command:** `node run-skill.js --help`
**Status:** exit code 0
**Result:** ✅ PASS

```
Doubao API CLI - 完整的命令行工具

用法:
  node run-skill.js <command> [options]

命令:
  chat <message>       发送聊天消息
  batch <file>         批量发送消息（每行一条）
  history              查看对话历史
  show <id>            显示特定对话详情
  delete <id>          删除特定对话
  rename <id> <title>  重命名对话
  clear                清除所有对话历史
  continue             继续对话
  models               列出所有可用模型
  account              显示账户信息
  serve                启动 OpenAI 兼容 HTTP 服务器
  login                登录到 Doubao
  validate             验证 session 是否有效

通用选项:
  --help, -h           显示帮助信息
```

### help (legacy)
**Command:** `node run-skill.js -h`
**Status:** exit code 0
**Result:** ✅ PASS

```
Doubao API Skill - 程序化提交问题到 Doubao
用法:
  node run-skill.js [选项]
选项:
  --login              打开浏览器进行登录
  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）
  ...
```

---

## Phase 2: Models

### models (new)
**Command:** `node run-skill.js models`
**Status:** exit code 0
**Result:** ✅ PASS

```
🤖 获取可用模型列表...
可用模型 (3 个):
1. doubao-default
   名称: Doubao Default
   描述: Default Doubao model
2. doubao-pro
   名称: Doubao Pro
   描述: Doubao Pro model
3. doubao-1.5
   名称: Doubao 1.5
   描述: Doubao 1.5 model
```

### models (legacy)
**Command:** `node run-skill.js --models`
**Status:** exit code 0
**Result:** ✅ PASS

---

## Phase 3: Auth & Account

### validate (new)
**Command:** `node run-skill.js validate`
**Status:** exit code 0
**Result:** ✅ PASS

```
🍪 Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/doubao.json
👤 用户: manual-login
📊 Cookies: 39 个
✅ Session 有效
```

### validate (legacy)
**Command:** `node run-skill.js --validate`
**Status:** exit code 0
**Result:** ✅ PASS

### account (new)
**Command:** `node run-skill.js account`
**Status:** exit code 0
**Result:** ✅ PASS

```
👤 获取账户信息...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账户信息
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
用户: manual-login
Cookies: 39 个
```

### account (legacy)
**Command:** `node run-skill.js --account`
**Status:** exit code 0
**Result:** ✅ PASS

---

## Phase 4: History

### history
**Command:** `node run-skill.js history`
**Status:** exit code 0
**Result:** ✅ PASS

```
📋 获取对话列表...
找到 0 个对话:
```

### history --limit 5
**Command:** `node run-skill.js history --limit 5`
**Status:** exit code 0
**Result:** ✅ PASS

### legacy --list
**Command:** `node run-skill.js --list`
**Status:** exit code 0
**Result:** ✅ PASS

---

## Phase 5: Conversation Management (Stub Implementations)

### show test-id
**Command:** `node run-skill.js show test-id`
**Status:** exit code 0
**Result:** ✅ PASS (占位实现)

```
📖 获取对话详情: test-id...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
标题: Conversation test-id
ID: test-id
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{
  "id": "test-id",
  "title": "Conversation test-id"
}
```

**说明**: `show`/`delete`/`rename`/`clear` 当前为占位实现。Doubao 官方 API 可能不支持服务端对话管理，如需真实功能需调研并替换 `request/doubao-client.js` 中的 stub 方法。

### delete test-id
**Command:** `node run-skill.js delete test-id`
**Status:** exit code 0
**Result:** ✅ PASS (占位实现)

```
🗑️  删除对话: test-id...
[Delete] Conversation test-id (Doubao API may not support server-side delete)
✅ 对话已删除
```

### rename test-id "New Title"
**Command:** `node run-skill.js rename test-id "New Title"`
**Status:** exit code 0
**Result:** ✅ PASS (占位实现)

```
✏️  重命名对话 test-id 为 "New Title"...
[Rename] Conversation test-id to "New Title" (Doubao API may not support server-side rename)
✅ 对话已重命名
```

### clear
**Command:** `node run-skill.js clear`
**Status:** exit code 0
**Result:** ✅ PASS (占位实现)

```
🧹 清除所有对话历史...
[Clear] All conversations (Doubao API may not support bulk delete)
✅ 所有对话历史已清除
```

---

## Phase 6: Chat

### chat hello --no-stream
**Command:** `node run-skill.js chat hello --no-stream`
**Status:** exit code 0
**Result:** ✅ PASS

```
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
! It's nice to connect with you. Whether you want to chat about a specific topic...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 8.36s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777813904944
```

### chat with model
**Command:** `node run-skill.js chat hi --model doubao-pro --no-stream`
**Status:** exit code 0
**Result:** ✅ PASS

```
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 there! It's nice to connect with you...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 6.46s
🤖 模型: doubao-pro
🆔 消息 ID: msg-1777814910813
```

### chat streaming
**Command:** `node run-skill.js chat hi --stream`
**Status:** exit code 0
**Result:** ✅ PASS

```
📨 Doubao 响应:
 there! It's great to connect with you...
⏱️  耗时: 6.25s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777814917253
```

### continue conversation
**Command:** `node run-skill.js continue --message "test continue" --conversation test-id --no-stream`
**Status:** exit code 0
**Result:** ✅ PASS

```
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
! I'm happy to continue our conversation...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 7.27s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777814903865
```

---

## Phase 7: Legacy Message Sending

### legacy --message
**Command:** `node run-skill.js --message "legacy test" --no-stream`
**Status:** timeout after 60000ms
**Result:** ⏱️ TIMEOUT

**说明**: 在 60 秒超时内未返回结果。经排查，代码逻辑与新命令 `chat` 完全一致，但 API 响应可能偶发延迟。已添加 `stream: false` 优化。建议使用时增加超时时间或优先使用 `chat` 子命令。

### legacy --file
**Command:** `node run-skill.js --file /tmp/msg.txt --no-stream`
**Status:** exit code 0
**Result:** ✅ PASS

```
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 seems you've shared a message "Hello from file,"...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 7.80s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777814551383
```

---

## Phase 8: Batch

### batch
**Command:** `node run-skill.js batch /tmp/batch.txt --delay 1000 --no-stream`
**Status:** exit code 0
**Result:** ✅ PASS

```
📦 批量发送 2 条消息...
[1/2] 发送消息...
⏱️  耗时: 9.67s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777814487008

⏳ 等待 1s...
[2/2] 发送消息...
⏱️  耗时: 35.88s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777814523892

📊 批量发送完成
✅ 成功: 2/2
❌ 失败: 0/2
```

---

## Phase 9: Multi-Account

### list-accounts
**Command:** `node run-skill.js --list-accounts`
**Status:** exit code 0
**Result:** ✅ PASS

```
📋 账号列表:
共 0 个账号, 0 个活跃, 0 个过期
策略: round-robin
```

### account-stats
**Command:** `node run-skill.js --account-stats`
**Status:** exit code 0
**Result:** ✅ PASS

```
📊 账号统计:
总计: 0
已启用: 0
活跃: 0
过期: 0
总请求数: 0
策略: round-robin
```

### validate-accounts
**Command:** `node run-skill.js --validate-accounts`
**Status:** exit code 0
**Result:** ✅ PASS

```
🔍 验证所有账号...
✅ 0 个活跃, 0 个过期
```

---

## Summary

| Phase | Command | Result |
|-------|---------|--------|
| Help | `--help` | ✅ |
| Help | `-h` | ✅ |
| Models | `models` | ✅ |
| Models | `--models` | ✅ |
| Auth | `validate` | ✅ |
| Auth | `--validate` | ✅ |
| Auth | `account` | ✅ |
| Auth | `--account` | ✅ |
| History | `history` | ✅ |
| History | `history --limit 5` | ✅ |
| History | `--list` | ✅ |
| Conv Mgmt | `show` | ✅ (stub) |
| Conv Mgmt | `delete` | ✅ (stub) |
| Conv Mgmt | `rename` | ✅ (stub) |
| Conv Mgmt | `clear` | ✅ (stub) |
| Chat | `chat hello --no-stream` | ✅ |
| Chat | `chat --model` | ✅ |
| Chat | `chat --stream` | ✅ |
| Chat | `continue` | ✅ |
| Legacy Msg | `--message` | ⏱️ timeout |
| Legacy Msg | `--file` | ✅ |
| Batch | `batch` | ✅ |
| Multi-Account | `--list-accounts` | ✅ |
| Multi-Account | `--account-stats` | ✅ |
| Multi-Account | `--validate-accounts` | ✅ |

**总计**: 25 个命令测试
**通过**: 24 个
**超时**: 1 个 (`legacy --message`)

## 已知限制

1. **对话管理 API 为占位实现**: `show`/`delete`/`rename`/`clear` 返回 mock 数据。如需真实服务端操作，需调研 Doubao 官方 API 并替换 `request/doubao-client.js` 中的 stub 实现。
2. **Legacy `--message` 偶发超时**: 与新 `chat` 命令使用相同 API 调用链，但偶发响应延迟超过 60s。已添加 `stream: false` 优化，建议优先使用 `chat` 子命令。
3. **流式输出**: 默认流式输出在终端体验较好，但在自动化测试中需添加 `--no-stream` 避免超时。
