# ZhipuAI CLI 全量执行记录文档

生成时间: 2026-05-03 06:55:29

## 修复说明

本次测试前已修复以下问题:
- serve 命令导入路径错误 (../openai_proxy/server.js -> ./src/index.js)
- serve 命令端口未传递 (设置 process.env.PORT)
- handleLogin 乱码字符修复
- message-sender stream 选项硬编码修复
- CLI stream 选项解析逻辑修复
- account 子命令未实现修复

## 语法检查


### run-skill.js 语法检查

**命令:**
```bash
node --check run-skill.js
```

**输出:**
```
```

### client.js 语法检查

**命令:**
```bash
node --check request/client.js
```

**输出:**
```
```

### message-sender.js 语法检查

**命令:**
```bash
node --check request/message-sender.js
```

**输出:**
```
```

### zhipu-client.js 语法检查

**命令:**
```bash
node --check src/zhipu-client.js
```

**输出:**
```
```

### index.js 语法检查

**命令:**
```bash
node --check src/index.js
```

**输出:**
```
```

## 单元测试


### Vitest 单元测试

**命令:**
```bash
npx vitest run 2>&1
```

**输出:**
```
 Vitest  "deps.inline" is deprecated. If you rely on vite-node directly, use "server.deps.inline" instead. Otherwise, consider using "deps.optimizer.ssr.include"

 RUN  v3.2.4 /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/zhipu-api

 ✓ tests/server.test.js (3 tests) 44ms
 ✓ tests/zhipu-client.test.js (5 tests) 2ms
 ✓ tests/ensure-session.test.js (2 tests) 1ms
 ✓ tests/paths.test.js (3 tests) 1ms
 ✓ tests/client.test.js (17 tests) 3ms
 ✓ tests/message-sender.test.js (3 tests) 3ms
stdout | tests/run-skill.test.js > run-skill CLI > should parse args correctly

ZhipuAI CLI - 智谱AI命令行工具

用法:
  node run-skill.js <子命令> [选项]

子命令:

  # 消息类
  chat --message "..." [--model <name>] [--conversation <id>] [--temperature <v>] [--max-tokens <n>] [--stream|--no-stream]
  chat --file <path> [--model ...]
  batch <file> [--model ...] [--delay <ms>]

  # 对话历史
  history [--limit <n>] [--all] [--search <query>] [--offset <n>]
  show <id>
  delete <id>
  rename <id> <title>
  clear

  # 继续对话（便捷）
  continue --message "..." | --conversation <id> --message "..."

  # 模型
  models

  # 账户
  account

  # 服务
  serve [--port <n>]

  # 通用
  login
  validate
  help

通用选项:
  --help                   显示此帮助信息
  --model <name>           指定模型 (glm-5.1, glm-5, glm-4.7, glm-4.5-air, glm-4.7-flash 等)
  --temperature <v>        设置温度参数 (0-2, 默认 1.0)
  --max-tokens <n>         设置最大 tokens (默认 1024)
  --thinking               启用思考过程
  --json                   以 JSON 格式输出

示例:
  # 登录
  node ../common_auth/login.js zhipu

  # 发送单条消息
  node run-skill.js chat --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js chat --file prompt.txt

  # 指定模型发送
  node run-skill.js chat --message "写一个快速排序算法" --model glm-5.1

  # 批量发送
  node run-skill.js batch questions.txt --model glm-5 --delay 3000

  # 查看历史
  node run-skill.js history --limit 10

  # 列出模型
  node run-skill.js models

  # 查看账户
  node run-skill.js account

  # 启动服务
  node run-skill.js serve --port 3000


 ✓ tests/run-skill.test.js (20 tests) 31ms

 Test Files  8 passed (8)
      Tests  66 passed (66)
   Start at  07:06:03
   Duration  573ms

```

## CLI 命令执行记录

### help 命令

**命令:**
```bash
node run-skill.js help
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

ZhipuAI CLI - 智谱AI命令行工具

用法:
  node run-skill.js <子命令> [选项]

子命令:

  # 消息类
  chat --message "..." [--model <name>] [--conversation <id>] [--temperature <v>] [--max-tokens <n>] [--stream|--no-stream]
  chat --file <path> [--model ...]
  batch <file> [--model ...] [--delay <ms>]

  # 对话历史
  history [--limit <n>] [--all] [--search <query>] [--offset <n>]
  show <id>
  delete <id>
  rename <id> <title>
  clear

  # 继续对话（便捷）
  continue --message "..." | --conversation <id> --message "..."

  # 模型
  models

  # 账户
  account

  # 服务
  serve [--port <n>]

  # 通用
  login
  validate
  help

通用选项:
  --help                   显示此帮助信息
  --model <name>           指定模型 (glm-5.1, glm-5, glm-4.7, glm-4.5-air, glm-4.7-flash 等)
  --temperature <v>        设置温度参数 (0-2, 默认 1.0)
  --max-tokens <n>         设置最大 tokens (默认 1024)
  --thinking               启用思考过程
  --json                   以 JSON 格式输出

示例:
  # 登录
  node ../common_auth/login.js zhipu

  # 发送单条消息
  node run-skill.js chat --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js chat --file prompt.txt

  # 指定模型发送
  node run-skill.js chat --message "写一个快速排序算法" --model glm-5.1

  # 批量发送
  node run-skill.js batch questions.txt --model glm-5 --delay 3000

  # 查看历史
  node run-skill.js history --limit 10

  # 列出模型
  node run-skill.js models

  # 查看账户
  node run-skill.js account

  # 启动服务
  node run-skill.js serve --port 3000

```

### --help 选项

**命令:**
```bash
node run-skill.js --help
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

ZhipuAI CLI - 智谱AI命令行工具

用法:
  node run-skill.js <子命令> [选项]

子命令:

  # 消息类
  chat --message "..." [--model <name>] [--conversation <id>] [--temperature <v>] [--max-tokens <n>] [--stream|--no-stream]
  chat --file <path> [--model ...]
  batch <file> [--model ...] [--delay <ms>]

  # 对话历史
  history [--limit <n>] [--all] [--search <query>] [--offset <n>]
  show <id>
  delete <id>
  rename <id> <title>
  clear

  # 继续对话（便捷）
  continue --message "..." | --conversation <id> --message "..."

  # 模型
  models

  # 账户
  account

  # 服务
  serve [--port <n>]

  # 通用
  login
  validate
  help

通用选项:
  --help                   显示此帮助信息
  --model <name>           指定模型 (glm-5.1, glm-5, glm-4.7, glm-4.5-air, glm-4.7-flash 等)
  --temperature <v>        设置温度参数 (0-2, 默认 1.0)
  --max-tokens <n>         设置最大 tokens (默认 1024)
  --thinking               启用思考过程
  --json                   以 JSON 格式输出

示例:
  # 登录
  node ../common_auth/login.js zhipu

  # 发送单条消息
  node run-skill.js chat --message "解释一下 JavaScript 的闭包"

  # 从文件读取消息
  node run-skill.js chat --file prompt.txt

  # 指定模型发送
  node run-skill.js chat --message "写一个快速排序算法" --model glm-5.1

  # 批量发送
  node run-skill.js batch questions.txt --model glm-5 --delay 3000

  # 查看历史
  node run-skill.js history --limit 10

  # 列出模型
  node run-skill.js models

  # 查看账户
  node run-skill.js account

  # 启动服务
  node run-skill.js serve --port 3000

```

### validate 命令

**命令:**
```bash
node run-skill.js validate
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
✅ Session 有效

  用户: chatglm-user
  Cookie 数量: 14
```

### models 命令

**命令:**
```bash
node run-skill.js models
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ override existing { override: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

🤖 可用模型 (12 个):

1. glm-5.1
   名称: GLM-5.1 最新旗舰

2. glm-5
   名称: GLM-5 高智能基座

3. glm-5-turbo
   名称: GLM-5-Turbo

4. glm-4.7
   名称: GLM-4.7 高智能

5. glm-4.6
   名称: GLM-4.6 超强性能

6. glm-4.5-air
   名称: GLM-4.5-Air 高性价比

7. glm-4.5-airx
   名称: GLM-4.5-AirX 高性价比极速

8. glm-5v-turbo
   名称: GLM-5V-Turbo 多模态

9. glm-4.6v
   名称: GLM-4.6V 视觉推理

10. glm-4.7-flash
   名称: GLM-4.7-Flash 免费

11. glm-4-flash-250414
   名称: GLM-4-Flash-250414 免费

12. glm-4v-flash
   名称: GLM-4V-Flash 免费

```

### account 命令

**命令:**
```bash
node run-skill.js account
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账户信息
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
提供商: zhipu
用户:   chatglm-user
Cookie 数量: 14

```

### account --list-accounts 命令

**命令:**
```bash
node run-skill.js account --list-accounts
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
📭 没有配置多账号（多账号功能暂未实现）
```

### account --stats 命令

**命令:**
```bash
node run-skill.js account --stats
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
账号统计
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
总账号数: 0
启用账号: 0
有效账号: 0
失效账号: 0
总请求数: 0
负载均衡策略: round-robin

账号详情:

```

### account --validate-all 命令

**命令:**
```bash
node run-skill.js account --validate-all
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
✅ 主账号验证通过
```

### history 命令

**命令:**
```bash
node run-skill.js history --limit 10
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌁ auth for agents [www.vestauth.com]
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
📋 智谱AI对话历史请前往 https://bigmodel.cn/ 查看

查询参数:
  limit: 10
  offset: 0
```

### show 命令

**命令:**
```bash
node run-skill.js show conv-test-123
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
⚠️  智谱AI暂不支持远程查看对话详情
💡 请访问 https://bigmodel.cn/ 查看对话 conv-test-123
```

### delete 命令

**命令:**
```bash
node run-skill.js delete conv-test-123
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ suppress logs { quiet: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
⚠️  智谱AI暂不支持远程删除对话
💡 请访问 https://bigmodel.cn/ 管理对话 conv-test-123
```

### rename 命令

**命令:**
```bash
node run-skill.js rename conv-test-123 "测试标题"
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
⚠️  智谱AI暂不支持远程重命名对话
💡 请访问 https://bigmodel.cn/ 重命名对话 conv-test-123
```

### clear 命令

**命令:**
```bash
node run-skill.js clear
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
⚠️  智谱AI暂不支持批量清除对话
💡 请访问 https://bigmodel.cn/ 管理对话
```

### chat 命令

**命令:**
```bash
node run-skill.js chat --message "你好" --model glm-4.7-flash
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [zhipu] 正在验证缓存 Session...
✅ [zhipu] 缓存验证成功: chatglm-user
🚀 启动浏览器...

⚠️  未检测到登录状态
请在浏览器中登录，然后按回车继续...
等待中...

```

### continue 命令

**命令:**
```bash
node run-skill.js continue --message "继续测试" --model glm-4.7-flash
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔍 [zhipu] 正在验证缓存 Session...
✅ [zhipu] 缓存验证成功: chatglm-user
🚀 启动浏览器...

⚠️  未检测到登录状态
请在浏览器中登录，然后按回车继续...
等待中...

```

### batch 命令

**命令:**
```bash
node run-skill.js batch /tmp/test_batch.txt --model glm-4.7-flash
```

**输出:**
```
◇ injected env (68) from ../common_auth/.env // tip: ⌘ enable debugging { debug: true }
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
🔌 使用代理: http://127.0.0.1:7897
📦 批量发送 2 条消息...

📦 批量发送 2 条消息...

[1/2] 发送消息...
🔍 [zhipu] 正在验证缓存 Session...
✅ [zhipu] 缓存验证成功: chatglm-user
🚀 启动浏览器...

⚠️  未检测到登录状态
请在浏览器中登录，然后按回车继续...
等待中...

```

## 测试完成

全部命令输出已记录到 /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/zhipu-api/CLI_EXECUTION_RECORDS_FULL.md
