# ZhipuAI API 修复提示词

## 已发现并修复的 Bug

### 1. `run-skill.js` serve 命令导入路径错误
- **位置**: `run-skill.js:347`
- **问题**: `import('../openai_proxy/server.js')` 指向不存在的文件
- **修复**: 改为 `import('./src/index.js')`

### 2. `run-skill.js` serve 命令端口未传递
- **位置**: `run-skill.js:343-358`
- **问题**: `args.port` 被解析但从未传给 `startServer()`
- **修复**: 在 import 前设置 `process.env.PORT = port`

### 3. `run-skill.js` handleLogin 乱码字符
- **位置**: `run-skill.js:118`
- **问题**: ` 请使用统一的登录工具:` 乱码
- **修复**: 改为 `👉 请使用统一的登录工具:`

### 4. `message-sender.js` stream 硬编码为 false
- **位置**: `message-sender.js:18`
- **问题**: `stream: false` 硬编码，CLI 传入的 stream 选项被忽略
- **修复**: 改为 `stream: options.stream ?? false`

### 5. `run-skill.js` stream 选项解析错误
- **位置**: `run-skill.js:151`
- **问题**: `args.stream !== 'false'` 在默认情况下（undefined）返回 true，导致默认 stream=true
- **修复**: 改为 `args.stream === true || (args.stream !== undefined && args.stream !== 'false')`

### 6. `run-skill.js` account 子命令未实现
- **位置**: `run-skill.js:320`
- **问题**: `account --list-accounts`, `account --stats`, `account --validate-all` 等子命令被解析但无处理逻辑
- **修复**: 在 `handleAccount` 中增加对 `args.listAccounts`, `args.stats`, `args.validateAll`, `args.add`, `args.remove`, `args.enable`, `args.disable`, `args.setWeight`, `args.setStrategy` 的判断和响应

## 待进一步验证的问题

### A. 消息发送命令（chat/batch/continue）需要浏览器认证
- **原因**: `ensureAuth('zhipu', { method: 'local' })` 尝试从本地 Chrome 提取 cookies，在 CI/自动化环境会失败
- **建议**: 
  1. 在测试环境中设置有效的 session JSON 到 `node_api/.sessions/zhipu.json`
  2. 或实现 API Key 降级模式（当浏览器不可用时使用 ZHIPUAI_API_KEY 调用 HTTP API）

### B. 单元测试质量
- 当前大量测试仅为 `expect(true).toBe(true)` 或 `typeof` 检查，未测试实际业务逻辑
- 建议为关键路径（sendMessage, batch, error handling）添加真实 mock 测试

## 全量测试命令清单

```bash
# 无需认证命令
node run-skill.js help
node run-skill.js --help
node run-skill.js models

# 认证相关命令（需要有效 session）
node run-skill.js validate
node run-skill.js account
node run-skill.js account --list-accounts
node run-skill.js account --stats
node run-skill.js account --validate-all
node run-skill.js history --limit 10
node run-skill.js show conv-test-123
node run-skill.js delete conv-test-123
node run-skill.js rename conv-test-123 "测试标题"
node run-skill.js clear

# 消息发送命令（需要有效 session 或 API Key）
node run-skill.js chat --message "你好" --model glm-4.7-flash
node run-skill.js continue --message "继续测试" --model glm-4.7-flash

# 批量发送（需要准备测试文件）
echo "问题1: 你好" > /tmp/test_batch.txt
echo "问题2: 谢谢" >> /tmp/test_batch.txt
node run-skill.js batch /tmp/test_batch.txt --model glm-4.7-flash

# 服务器启动（会阻塞，单独测试）
node run-skill.js serve --port 18001

# 单元测试
cd node_api/zhipu-api && npx vitest run
```

## 修复后验证步骤

1. `node --check` 所有 JS 文件无语法错误
2. `npx vitest run` 所有单元测试通过
3. 逐个运行 CLI 命令，记录输出到 `CLI_EXECUTION_RECORDS.md`
4. 特别关注之前失败的 `batch` 和 `continue` 命令
