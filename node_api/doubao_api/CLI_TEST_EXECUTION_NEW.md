# Doubao API CLI - Full Test Execution Report

Date: 2026-05-03

## help

**Command:**
```bash
node run-skill.js --help
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

Doubao API Skill - 程序化提交问题到 Doubao

用法:
  node run-skill.js [选项]

选项:
  --login              打开浏览器进行登录
  --force              强制重新登录（即使 session 有效）
  --headed             使用有头模式（显示浏览器窗口）

  --message <text>     发送单条消息
  --file <path>        从文件读取消息内容
  --batch <path>       批量发送消息（每行一条）

  --model <name>       指定模型 (doubao-default, doubao-pro 等)
  --conversation <id>  继续已有对话

  --validate           验证 session 是否有效
  --list               列出最近的对话
  --list-all           列出所有对话
  --show <id>          显示特定对话的详细内容
  --delete <id>        删除特定对话
  --models             列出可用模型
  --account            显示账户信息

  --add-account [name]     添加多账号
  --list-accounts          列出所有账号
  --remove-account <id>    删除账号
  --enable-account <id>    启用账号
  --disable-account <id>   禁用账号
  --set-weight <id> <val>  设置账号权重
  --set-strategy <name>    设置负载均衡策略
  --validate-accounts      验证所有账号
  --account-stats          查看账号统计

  --help               显示此帮助信息

示例:
  # 首次登录
  node run-skill.js --login

  # 发送单条消息
  node run-skill.js --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js --file prompt.txt

  # 批量发送
  node run-skill.js --batch questions.txt

  # 验证 session
  node run-skill.js --validate

  # 列出对话
  node run-skill.js --list

  # 列出可用模型
  node run-skill.js --models

  # 多账号管理
  node run-skill.js --add-account "账号2"
  node run-skill.js --list-accounts


```

---

## models

**Command:**
```bash
node run-skill.js models
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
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

---

## validate

**Command:**
```bash
node run-skill.js validate
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ secrets for agents [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🍪 Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/doubao.json
👤 用户: manual-login
📊 Cookies: 39 个
✅ Session 有效

```

---

## account

**Command:**
```bash
node run-skill.js account
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
👤 获取账户信息...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账户信息
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
用户: manual-login
Cookies: 39 个


```

---

## history

**Command:**
```bash
node run-skill.js history
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
📋 获取对话列表...

找到 0 个对话:


```

---

## show test-id

**Command:**
```bash
node run-skill.js show test-id
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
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

---

## delete test-id

**Command:**
```bash
node run-skill.js delete test-id
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🗑️  删除对话: test-id...
[Delete] Conversation test-id (Doubao API may not support server-side delete)
✅ 对话已删除

```

---

## rename test-id "New Title"

**Command:**
```bash
node run-skill.js rename test-id New Title
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
✏️  重命名对话 test-id 为 "New Title"...
[Rename] Conversation test-id to "New Title" (Doubao API may not support server-side rename)
✅ 对话已重命名

```

---

## clear

**Command:**
```bash
node run-skill.js clear
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🧹 清除所有对话历史...
[Clear] All conversations (Doubao API may not support bulk delete)
✅ 所有对话历史已清除

```

---

## chat hello --no-stream

**Command:**
```bash
node run-skill.js chat hello --no-stream
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ secrets for agents [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📨 Doubao 响应:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
! It's nice to connect with you. Whether you want to chat about a specific topic, ask a question, share an idea, or need help with something (like finding information, writing, or organizing thoughts), feel free to let me know—I’m here to assist!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏱️  耗时: 8.36s
🤖 模型: doubao-default
🆔 消息 ID: msg-1777813904944


```

---

## legacy --validate

**Command:**
```bash
node run-skill.js --validate
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🍪 Session 文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/doubao.json
👤 用户: manual-login
📊 Cookies: 39 个
✅ Session 有效

```

---

## legacy --list

**Command:**
```bash
node run-skill.js --list
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
📋 获取对话列表...

找到 0 个对话:


```

---

## legacy --models

**Command:**
```bash
node run-skill.js --models
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ secrets for agents [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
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

---

## legacy --account

**Command:**
```bash
node run-skill.js --account
```

**Status:** (exit code 0)

**Output:**
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
👤 获取账户信息...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账户信息
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
用户: manual-login
Cookies: 39 个


```

---

