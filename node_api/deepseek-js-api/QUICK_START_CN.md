# 快速上手指南

5 分钟快速上手 DeepSeek JS API。

## 1. 安装依赖

```bash
cd node_api/deepseek-js-api
npm install
```

## 2. 登录 DeepSeek

```bash
node run-skill.js --login
```

这将打开浏览器让您登录 DeepSeek 账号。登录后，会话将自动保存以便后续使用。

## 3. 发送第一条消息

```bash
node run-skill.js --message "你好，DeepSeek！"
```

## 4. 尝试不同模型

```bash
# 默认模型
node run-skill.js --message "写一首诗" --model deepseek-default

# 推理模式（带思考过程）
node run-skill.js --message "解决这个数学问题" --model deepseek-reasoner

# 搜索模式
node run-skill.js --message "最新的 AI 新闻" --model deepseek-search
```

## 5. 使用 API 服务器

启动服务器：

```bash
node src/index.js
```

使用 curl 测试：

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-deepseek" \
  -d '{"model":"deepseek-default","messages":[{"role":"user","content":"你好！"}]}'
```

## 常见操作

### 从文件读取提示词
```bash
node run-skill.js --file examples/example-prompt.txt
```

### 批量提问
```bash
node run-skill.js --batch examples/batch-questions.txt
```

### 验证会话状态
```bash
node run-skill.js --validate
```
