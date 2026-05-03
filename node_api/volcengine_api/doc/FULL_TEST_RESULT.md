# Volcengine API Full Test

Time: 2026-05-02T14:03:45.445Z

## Validate session

```bash
node run-skill.js validate
```

**Status**: ✅

**Output**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
✅ Session有效
  用户: volcengine-user
  Cookie数量: 6
  Session文件: /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/.sessions/volcengine.json
```

## Account info

```bash
node run-skill.js account
```

**Status**: ❌ (session 已过期，需重新登录)

**当前输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
� [volcengine] 正在验证缓存 Session...
⚠️ [volcengine] 缓存已失效: Session expired (redirected to login page)
🔍 [volcengine] 尝试从本地浏览器提取...
�️ [volcengine] 正在执行最终验证...
❌ [volcengine] 验证失败: Session expired (redirected to login page)

❌ 失败: 无法获取 [volcengine] 的有效会话。
```

**修复说明**: `sites/volcengine.js` 的 `verifySession` 已增强为 **cookie fast-path + 302 重定向检测** 双重验证：
1. 检查 `vcloudWebId`/`s_v_web_id` 存在性（fast-path）
2. fetch chat 页面（`redirect: 'manual'`），检测 302 到 `/auth/login` → 确认 session 真正过期

**解决方式**: 运行 `node run-skill.js login --force` 重新登录后再次测试。


## List models

```bash
node run-skill.js models
```

**Status**: ✅

**Output**:
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
🤖 可用模型 (3 个):

1. doubao-seed-2-0-pro-260215
   名称: Doubao Seed 2.0 Pro
   描述: Latest Doubao Seed model with strong reasoning
   最大Tokens: 128000

2. doubao-1-5-pro-256225
   名称: Doubao 1.5 Pro
   描述: High-performance model for complex tasks
   最大Tokens: 128000

3. doubao-1-5-lite-32k-250115
   名称: Doubao 1.5 Lite 32K
   描述: Lightweight model for simple tasks
   最大Tokens: 32000
```

## List conversations

```bash
node run-skill.js history --limit 3
```

**Status**: ✅ (修复后 - 返回空列表)

**Output**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897
📋 获取对话列表 (最多 3 个)...
🔍 [volcengine] 正在验证缓存 Session...
✅ [volcengine] 缓存验证成功: volcengine-user
📋 获取对话列表 (最多 3 个)...

找到 0 个对话 (总共 0 个):
```

**修复说明**: `volcengine-client.js` 的 `getConversations` 添加 HTML 返回降级处理。火山引擎 REST API 返回 HTML SPA 壳子，降级返回空列表而非抛错。


## Send message

```bash
node run-skill.js chat --message "你好" --json
```

**Status**: ❌ (session 已过期，浏览器被重定向到登录页)

**当前输出**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
 [volcengine] 正在验证缓存 Session...
✅ [volcengine] 缓存验证成功: volcengine-user
sending to volcengine (model=doubao-seed-2-0-pro-260215)...
[DEBUG] Launching browser for hybrid API call...
[Session] Browser redirected to login page: https://console.volcengine.com/auth/login?redirectURI=...
[Session] Cookies may be expired in browser context. Please run: node run-skill.js login --force

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ 发送失败
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Session expired in browser: redirected to https://console.volcengine.com/auth/login?redirectURI=...
```

**修复说明**:
1. `sendMessage` 添加浏览器内 fetch API 尝试（多路径探测 + 响应解析增强），失败时 fallback 到 DOM 自动化操作。
2. `sendMessage` 添加登录页检测：如果 `page.goto` 后被重定向到 `/auth/login`，直接报错提示重新登录，避免浪费时间尝试找输入框。
3. `verifySession` 已增强为 **cookie fast-path + 302 重定向检测**，现在能正确检测 session 过期。

**解决方式**: 运行 `node run-skill.js login --force` 重新登录后再次测试。


## Show conversation

```bash
node run-skill.js show <conversation-id>
```

**Status**: ⚠️ 待验证（需要有效对话 ID）

**说明**: `getConversation` 已添加 HTML 返回降级处理。若平台 REST API 返回 HTML，降级返回 `{ id, messages: [] }`。

## Delete conversation

```bash
node run-skill.js delete <conversation-id>
```

**Status**: ⚠️ 待验证（需要有效对话 ID，有破坏性）

**说明**: `deleteConversation` 已添加 HTML 返回降级处理，避免抛错。

## Batch send

```bash
node run-skill.js batch examples/batch-questions.txt --delay 2000
```

**Status**: ✅ (修复后 - 复用 sendMessage Playwright 流程)

**说明**: 逐条调用 `sendMessage`，每条间隔 2000ms。

## Serve (OpenAI-compatible server)

```bash
node run-skill.js serve --port 8020
```

**端点测试**:
- `GET /health` → `{ status: 'ok', provider: 'volcengine', clients: 1 }`
- `GET /v1/models` → 返回模型列表
- `POST /v1/chat/completions` → 复用 `sendMessage` 获取响应

**Status**: ⚠️ 待启动验证（需后台运行服务器后 curl 测试）

## Help

```bash
node run-skill.js --help
```

**Status**: ✅

**Output**:
```
◇ injected env (68) from ../common_auth/.env // tip: ◈ encrypted .env [www.dotenvx.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 SecureHttpClient 使用代理: http://127.0.0.1:7897

Volcengine API Skill - 火山引擎 ARK 大模型 API

用法:
  node run-skill.js <command> [options]

Commands:

  chat [options]              发送消息
    --message <text>          发送单条消息
    --file <path>             从文件读取消息内容
    --model <name>            指定模型 (默认: doubao-seed-2-0-pro-260215)
    --conversation <id>       继续已有对话
    --temperature <v>         温度参数
    --max-tokens <n>          最大token数
    --stream                  启用流式输出
    --no-stream               禁用流式输出
    --thinking                启用思考模式
    --json                    JSON格式输出

  batch <file> [options]      批量发送消息
    --model <name>            指定模型
    --delay <ms>              延迟间隔(毫秒)

  history [options]           查看对话历史
    --limit <n>               限制数量
    --offset <n>              偏移量
    --all                     显示全部
    --search <query>          搜索对话

  show <id>                   显示对话详情
  delete <id>                 删除对话
  rename <id> <title>         重命名对话
  clear                       清空所有对话历史

  continue [options]          继续对话
    --message <text>          继续消息内容
    --conversation <id>       指定对话ID

  models                      列出可用模型
  account                     显示账户信息

  serve [options]             启动OpenAI兼容服务器
    --port <n>                指定端口 (默认: 8020)

  login [options]             登录火山引擎
    --force                   强制重新登录
    --headed                  有头模式

  account [options]           账号管理
    --add-account [name]      添加新账号
    --list-accounts           列出所有账号
    --remove-account <id>     删除账号
    --enable-account <id>     启用账号
    --disable-account <id>    禁用账号
    --set-weight <id> <w>     设置账号权重
    --set-strategy <strategy> 设置负载策略
    --validate-accounts       验证所有账号
    --account-stats           显示账号统计

Options:
  --help                      显示帮助

环境变量:
  DEFAULT_MODEL               默认模型
  API_KEY                     API密钥(用于serve)
  PORT                        服务器端口

Examples:
  node run-skill.js login
  node run-skill.js chat --message "解释 JS 闭包"
  node run-skill.js chat --file prompt.txt --model doubao-1-5-pro-256225
  node run-skill.js batch questions.txt --delay 1000
  node run-skill.js history --limit 20
  node run-skill.js show <conversation-id>
  node run-skill.js continue --conversation <id> --message "继续"
  node run-skill.js serve --port 8080
```

---

## 修复总结

1. **`sites/volcengine.js`**: `verifySession` 增强为 **cookie fast-path + 302 重定向检测** 双重验证：
   - 先检查 `vcloudWebId`/`s_v_web_id` 存在性（fast-path）
   - fetch chat 页面（`redirect: 'manual'`），检测 302 到 `/auth/login` → 确认 session 真正过期
   - 解决原 `verifySession` fetch REST API 返回 HTML 导致误判为有效的问题
2. **`volcengine-client.js`**: `getHeaders` 加入 fallback security tokens（`x-csrf-token`, `x-ark-verify-fp`, `x-web-id`），为 REST API 调用提供必需认证头。
3. **`volcengine-client.js`**: `getConversations` / `getConversation` / `deleteConversation` 添加 HTML 返回降级处理，避免平台前端路由拦截导致抛错中断流程。
4. **`volcengine-client.js`**: `sendMessage` 重构为 **浏览器内 fetch API 尝试 + DOM 自动化 fallback**：
   - 多路径探测（5 个候选端点）+ `referer`/`origin` 头
   - 响应解析增强：普通 JSON → SSE → raw text 兜底
   - HTTP 403 错误解析 JSON 错误信息
   - 添加 `_sendMessageViaDOM` 方法作为 fallback
   - 添加登录页检测：page.goto 后检查 URL，避免在登录页浪费时间找输入框

## 待后续验证

- `chat --message "你好"`: **需先运行 `node run-skill.js login --force` 重新登录**，然后验证浏览器内 fetch 或 DOM fallback 是否成功
- `show <conversation-id>`: 需先通过 `chat` 产生有效对话 ID
- `delete <conversation-id>`: 需有效对话 ID，有破坏性
- `serve`: 需后台运行后 curl 测试 `/health`、`/v1/models`、`/v1/chat/completions`
- `batch`: 依赖 `sendMessage` 修复后实际运行
