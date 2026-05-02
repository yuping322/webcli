# Baidu API 修复提示词

## 任务
全量测试 `node_api/baidu_api` 所有 CLI 命令，记录真实返回，修复问题。

## 已知问题清单
1. `package.json` 中 `"login"` script 指向已移除的 `login` 子命令
2. `chat --message` 之前报 `page.evaluate: Target page... has been closed`，但 `batch` 成功 —— 需排查 BaiduClient 实例复用/关闭时机
3. `continue` 命令依赖历史对话 ID，若无历史需给出友好提示
4. `serve` 命令需后台运行验证

## 测试顺序
1. 无登录命令: `help`, `history`, `show`, `delete`, `rename`, `clear`
2. 需登录命令: `models`, `account`, `chat --message`, `chat --file`, `batch`, `continue`
3. 多账户命令: `list-accounts`, `add-account`, `remove-account`, `enable-account`, `disable-account`, `set-strategy`, `validate-accounts`
4. 服务命令: `serve --port 8001`

## 修复原则
- 优先最小改动修复 root cause
- 每个修复后重新运行对应命令验证
- 所有结果追加到 `FULL_TEST_RESULTS.md`
- 不删注释，不改无关代码

## 命令模板
```bash
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api
node run-skill.js <command> [args] 2>&1
```

## 记录格式
```markdown
### <命令>
**输入**: `node run-skill.js ...`
**输出**:
```
<真实终端输出>
```
**状态**: ✅/❌
**问题**: <如有>
```
</thinking>

让我先修复 `package.json` 中的脚本问题，然后尝试运行几个命令看看状态。

<function_calls>
<invoke name="edit">
<parameter name="file_path">/Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/baidu_api/package.json
