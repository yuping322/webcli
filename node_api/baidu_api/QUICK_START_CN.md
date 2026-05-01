# 百度文心 API 快速开始指南

## 5 分钟快速上手

### 第 1 步：安装依赖（1 分钟）

```bash
cd node_api/baidu_api
npm install
```

### 第 2 步：首次登录（2 分钟）

```bash
node run-skill.js --login
```

浏览器会自动打开百度登录页面。完成登录后，脚本会自动捕获并保存 session。

### 第 3 步：发送第一条消息（1 分钟）

```bash
node run-skill.js --message "你好，请介绍一下自己"
```

## 常用场景

### 场景 1：批量提问

创建 `questions.txt`：
```
什么是量子计算？
什么是机器学习？
什么是区块链？
```

运行：
```bash
node run-skill.js --batch questions.txt
```

### 场景 2：从文件读取长提示词

```bash
node run-skill.js --file prompt.txt
```

### 场景 3：使用不同模型

```bash
# 使用文心一言 4.0（默认）
node run-skill.js --message "写一个快速排序算法"

# 使用 ERNIE Bot Turbo（更快）
node run-skill.js --message "快速排序" --model ernie-bot-turbo
```

### 场景 4：OpenAI 兼容服务器

```bash
node server/openai-compatible-server.js
```

然后使用 OpenAI SDK：

```javascript
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: "sk-baidu-proxy",
  baseURL: "http://localhost:8001/v1"
});

const completion = await openai.chat.completions.create({
  model: "ernie-4.0",
  messages: [{ role: "user", content: "你好" }]
});
```

## 常见问题

### Q: Session 失效了怎么办？

```bash
node run-skill.js --login --force
```

### Q: 如何查看 session 是否有效？

```bash
node run-skill.js --validate
```

### Q: 批量发送时如何设置延迟？

默认每条消息间隔 2 秒。

## 下一步

- 📖 阅读 [完整文档](./README.md)
- 🔧 查看 [使用指南](./USAGE_GUIDE.md)
- 📚 了解 [API 参考](./API_REFERENCE.md)
- 🌐 探索 [OpenAI 服务器](./OPENAI_SERVER.md)
