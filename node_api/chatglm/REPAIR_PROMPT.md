# ChatGLM CLI 修复与测试计划

## 已完成的修复项

1. **message-sender.js 资源泄漏** ✅: `sendMessage` / `sendBatchMessages` 导出函数已添加 `try...finally` 确保 `client.close()`。
2. **run-skill.js 命令补全** ✅: 已补全 `show`、`delete`、`rename` 的本地历史操作实现；`account` 子命令已补全 `list`, `add`, `remove`, `enable`, `disable`, `set-weight`, `set-strategy`。
3. **help/version 顺序** ✅: `--version` 优先于 `--help` 处理。
4. **package.json 脚本清理** ✅: 移除了已失效的 `login` script，替换为 `help` script。
5. **validate 命令移除** ✅: 从 `run-skill.js` main switch 中移除了 `validate` case。

## 全量测试命令清单

### 1. 基础命令（无需登录）
- `node run-skill.js --help`
- `node run-skill.js --version`
- `node run-skill.js history --limit 3`
- `node run-skill.js show <id>`
- `node run-skill.js delete <id>`
- `node run-skill.js rename <id> <title>`
- `node run-skill.js clear`

### 2. 需要登录的命令
- `node run-skill.js models`
- `node run-skill.js account`
- `node run-skill.js account list`
- `node run-skill.js account add test`
- `node run-skill.js account remove <id>`
- `node run-skill.js account enable <id>`
- `node run-skill.js account disable <id>`
- `node run-skill.js account set-weight <id> 2`
- `node run-skill.js account set-strategy round-robin`
- `node run-skill.js chat --message "你好" --model glm-4-flash`
- `node run-skill.js batch test-batch.txt --model glm-4-flash`
- `node run-skill.js continue --message "继续"`

### 3. 服务命令
- `node run-skill.js serve --port 8002`

## 测试要求
- 每个命令运行后记录真实输出
- 发现新错误立即记录并修复
- 最终输出写入 FULL_TEST_RESULTS.md
- 确保所有命令 exit code 为 0（除非测试错误场景）
