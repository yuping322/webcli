# Doubao CLI 手动测试指南

## 第一步：确认环境
```bash
cd /Users/yuping/Downloads/git/newwebcli/webcli-final/node_api/doubao_api
node --version   # 应显示 v22.x
```

## 第二步：登录获取 Session
如果尚未登录或 session 过期：
```bash
node run-skill.js login
```
如果登录失败，尝试强制刷新：
```bash
node run-skill.js login --force
```

## 第三步：运行测试脚本
已准备自动化测试脚本，执行后会生成 `CLI_TEST_EXECUTION_NEW.md`：
```bash
bash run_all_tests.sh
```

## 第四步：逐个手动验证
如果脚本有问题，请逐个运行以下命令并复制输出：

### 无需认证
```bash
node run-skill.js --help
node run-skill.js models
```

### 需要认证
```bash
node run-skill.js validate
node run-skill.js account
node run-skill.js history
node run-skill.js history --limit 5
```

### 对话管理（当前为占位实现）
```bash
node run-skill.js show test-id
node run-skill.js delete test-id
node run-skill.js rename test-id "New Title"
node run-skill.js clear
```

### 消息发送
```bash
# 非流式避免超时
node run-skill.js chat "hello" --no-stream
node run-skill.js continue --message "Continue" --conversation test-id
```

### 批量发送
```bash
echo -e "Q1\nQ2" > /tmp/batch.txt
node run-skill.js batch /tmp/batch.txt --delay 1000 --no-stream
```

### 兼容旧命令
```bash
node run-skill.js --validate
node run-skill.js --list
node run-skill.js --models
node run-skill.js --account
```

## 第五步：粘贴输出
将每个命令的输出复制到聊天中，我会分析失败原因并修复代码。

## 已修复的 Bug
- `rename` 命令现在可以正确处理包含空格的多词标题
- 修复位置：`run-skill.js` 第 208 行
