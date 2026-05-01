# 5 分钟快速上手

## 1. 登录

```bash
node run-skill.js --login
```

浏览器会自动打开火山引擎登录页面。登录成功后 session 会自动保存。

## 2. 发送第一条消息

```bash
node run-skill.js --message "解释一下 JavaScript 的闭包"
```

## 3. 常用场景

### 指定模型

```bash
node run-skill.js --message "写一个快排" --model doubao-1-5-pro-256225
```

### 从文件读取提示词

```bash
echo "用 Python 写一个 Web 服务器" > prompt.txt
node run-skill.js --file prompt.txt
```

### 批量提问

```bash
node run-skill.js --batch examples/batch-questions.txt
```

### 启动 OpenAI 兼容服务器

```bash
node server/openai-compatible-server.js
```

然后用 curl 测试：

```bash
curl http://localhost:8020/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-volcengine" \
  -d '{"model":"doubao-seed-2-0-pro-260215","messages":[{"role":"user","content":"你好"}]}'
```

### 验证登录状态

```bash
node run-skill.js --validate
```

### 查看可用模型

```bash
node run-skill.js --models
```

## 常见问题

**Q: 登录后 session 有效期多久？**
A: 通常 7-30 天，具体取决于火山引擎的策略。失效后重新 `--login` 即可。

**Q: 如何强制重新登录？**
A: 使用 `node run-skill.js --force`。

**Q: 支持哪些模型？**
A: 使用 `--models` 查看完整列表，支持 doubao-seed-2-0-pro、doubao-1-5-pro、doubao-1-5-lite 等。
